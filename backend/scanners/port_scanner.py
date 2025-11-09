#!/usr/bin/env python3
"""
scanners/port_scanner.py — Improved Full Research Mode

Key features:
 - Uses python-nmap when available; falls back to subprocess nmap with correct -p handling.
 - Avoids duplicate -p options (fixes "Only 1 -p option allowed" error).
 - Parses Nmap XML robustly; supports banner grabbing and TLS certificate retrieval.
 - Concurrent per-port enrichment (ThreadPoolExecutor) to speed up scanning.
 - Optional enrichment: whois (python-whois), geoip2, NVD CVE lookups (via NVD_API_KEY).
 - Better risk scoring, indicators for debugging, and defensive error handling.

Usage (CLI):
    python scanners/port_scanner.py <target> [--deep] [--no-priv] [--workers N]

API usage:
    from scanners.port_scanner import PortScanner
    scanner = PortScanner(min_rate=1000, timing=4, force_non_privileged=False, workers=8)
    result = scanner.scan("https://example.com", deep=False)

WARNING: intrusive. Run only against authorised targets.
"""
from __future__ import annotations
import os
import shutil
import socket
import subprocess
import shlex
import time
import json
import re
from typing import Optional, Dict, Any, List, Tuple
from urllib.parse import urlparse
from concurrent.futures import ThreadPoolExecutor, as_completed

# Optional imports (graceful fallback)
try:
    import nmap  # python-nmap
except Exception:
    nmap = None

try:
    import whois as whois_mod
except Exception:
    whois_mod = None

try:
    import geoip2.database
except Exception:
    geoip2 = None

import requests

DEFAULT_MIN_RATE = int(os.getenv("PORTSCAN_MIN_RATE", "1000"))
DEFAULT_TIMING = int(os.getenv("PORTSCAN_TIMING", "4"))
NVD_API_KEY = os.getenv("NVD_API_KEY", None)
GEOIP_DB_PATH = os.getenv("GEOIP_DB_PATH", None)

# ---------- Utility subprocess wrapper ----------
def _safe_run(cmd: List[str], timeout: int = 30) -> Dict[str, Any]:
    try:
        proc = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, timeout=timeout)
        return {'rc': proc.returncode, 'stdout': proc.stdout or "", 'stderr': proc.stderr or ""}
    except subprocess.TimeoutExpired:
        return {'rc': -1, 'stdout': "", 'stderr': f"timeout after {timeout}s"}
    except FileNotFoundError as e:
        return {'rc': -1, 'stdout': "", 'stderr': str(e)}
    except Exception as e:
        return {'rc': -1, 'stdout': "", 'stderr': str(e)}

def _resolve_host(target: str) -> Optional[str]:
    parsed = urlparse(target)
    host = parsed.hostname or target.replace('http://', '').replace('https://', '').split('/')[0]
    if host and ':' in host:
        host = host.split(':')[0]
    return host

def _has_nmap_binary() -> bool:
    return shutil.which("nmap") is not None

# ---------- Banner / TLS helpers ----------
def _grab_banner_tcp(host: str, port: int, timeout: float = 3.0) -> Optional[str]:
    try:
        with socket.create_connection((host, port), timeout=timeout) as s:
            s.settimeout(timeout)
            try:
                data = s.recv(4096)
                if data:
                    return data.decode('utf-8', errors='replace').strip()
                # HTTP probe
                try:
                    s.sendall(b"HEAD / HTTP/1.0\r\nHost: " + host.encode() + b"\r\n\r\n")
                    data = s.recv(4096)
                    return data.decode('utf-8', errors='replace').strip()
                except Exception:
                    return None
            except socket.timeout:
                return None
    except Exception:
        return None

def _get_tls_via_ssl_module(host: str, port: int = 443, timeout: float = 5.0) -> Optional[Dict[str, Any]]:
    """Try to extract TLS cert info using Python's ssl module (non-OpenSSL fallback)."""
    try:
        import ssl
        ctx = ssl.create_default_context()
        # don't verify to obtain cert even if chain invalid
        ctx.check_hostname = False
        ctx.verify_mode = ssl.CERT_NONE
        with socket.create_connection((host, port), timeout=timeout) as sock:
            with ctx.wrap_socket(sock, server_hostname=host) as ssock:
                cert = ssock.getpeercert()
                cipher = ssock.cipher()
                protocol = ssock.version()
                out = {
                    "protocol": protocol,
                    "cipher": cipher[0] if cipher else None,
                    "cipher_bits": cipher[2] if cipher and len(cipher) > 2 else None,
                    "cert": cert
                }
                return out
    except Exception:
        return None

def _get_tls_via_openssl(host: str, port: int = 443, timeout: int = 8) -> Optional[Dict[str, Any]]:
    """Fallback to openssl s_client to extract certificate details (parses partial output)."""
    if not shutil.which("openssl"):
        return None
    cmd = ["openssl", "s_client", "-connect", f"{host}:{port}", "-servername", host, "-showcerts"]
    res = _safe_run(cmd, timeout=timeout)
    out = res.get('stdout', '') + "\n" + res.get('stderr', '')
    if not out:
        return None
    cert = {}
    subj = re.search(r"subject=.*", out)
    issuer = re.search(r"issuer=.*", out)
    not_before = re.search(r"Not Before: (.*)", out)
    not_after = re.search(r"Not After : (.*)", out) or re.search(r"notAfter=(.*)", out)
    if subj:
        cert['subject_raw'] = subj.group(0).strip()
    if issuer:
        cert['issuer_raw'] = issuer.group(0).strip()
    if not_before:
        cert['not_before'] = not_before.group(1).strip()
    if not_after:
        cert['not_after'] = not_after.group(1).strip()
    cert['raw'] = out[:5000]
    return {"protocol": None, "cipher": None, "cipher_bits": None, "cert": cert}

# ---------- Optional enrichments ----------
def _whois_lookup(host: str) -> Optional[Dict[str, Any]]:
    if whois_mod is None:
        return None
    try:
        w = whois_mod.whois(host)
        # convert often-non-serializable fields to strings
        return {k: str(v) for k, v in w.items()}
    except Exception:
        return None

def _geoip_lookup(ip: str) -> Optional[Dict[str, Any]]:
    if geoip2 is None or not GEOIP_DB_PATH or not os.path.exists(GEOIP_DB_PATH):
        return None
    try:
        reader = geoip2.database.Reader(GEOIP_DB_PATH)
        resp = reader.city(ip)
        out = {
            'country': resp.country.name,
            'country_iso': resp.country.iso_code,
            'city': resp.city.name,
            'latitude': resp.location.latitude,
            'longitude': resp.location.longitude,
            'timezone': resp.location.time_zone
        }
        reader.close()
        return out
    except Exception:
        return None

def _nvd_search_cves(product: str, version: str, timeout: int = 10) -> List[Dict[str, Any]]:
    if not NVD_API_KEY:
        return []
    try:
        base = "https://services.nvd.nist.gov/rest/json/cves/2.0"
        keyword = f"{product} {version}".strip()
        if not keyword:
            return []
        params = {'keywordSearch': keyword, 'resultsPerPage': 20}
        headers = {'apiKey': NVD_API_KEY}
        resp = requests.get(base, params=params, headers=headers, timeout=timeout)
        if resp.status_code != 200:
            return []
        data = resp.json()
        items = data.get('vulnerabilities') or []
        out = []
        for it in items[:10]:
            cve = it.get('cve') if isinstance(it, dict) else None
            if cve:
                cid = cve.get('id') or cve.get('CVE_data_meta', {}).get('ID')
                descs = cve.get('descriptions') or []
                desc = None
                if isinstance(descs, list) and descs:
                    desc = descs[0].get('value') if isinstance(descs[0], dict) else str(descs[0])
                out.append({'id': cid, 'description': desc})
        return out
    except Exception:
        return []

# ---------- Risk scoring ----------
def _calc_risk_score(service_name: str, version: str, scripts: List[Dict[str, Any]], cves: List[Dict[str, Any]]) -> int:
    score = 0
    svc = (service_name or "").lower()
    high_risk_svcs = {'telnet', 'ftp', 'rdp', 'mysql', 'mssql', 'postgresql', 'mongodb'}
    if svc in high_risk_svcs:
        score += 25
    elif svc and svc not in {'http', 'https', 'smtp'}:
        score += 5
    if not version:
        score += 5
    # scripts detection
    for s in scripts:
        name = s.get('id') or s.get('name') or ""
        out = (s.get('output') or "").lower()
        if 'vuln' in name or 'vulnerable' in out or 'cve' in out or 'exploit' in out:
            score += 30
        if 'high' in out or 'critical' in out:
            score += 15
    # CVEs
    if cves:
        score += min(20 + 10 * len(cves), 40)
    return min(100, score)

# ---------- Main scanner class ----------
class PortScannerResearch:
    def __init__(self, min_rate: int = DEFAULT_MIN_RATE, timing: int = DEFAULT_TIMING, force_non_privileged: bool = False, workers: int = 6):
        self.min_rate = int(min_rate)
        self.timing = int(timing)
        self.force_non_privileged = bool(force_non_privileged)
        self.workers = int(workers)

    def _nmap_base_args(self, include_p: bool, ports: str) -> List[str]:
        # build args list (we'll append host later)
        args = []
        args.append(f"-T{self.timing}")
        # privileged vs non-priv
        try:
            if os.name != 'nt' and os.geteuid() == 0 and not self.force_non_privileged:  # type: ignore[attr-defined]
                args.extend(["-sS", "-sV", "-O", "-Pn"])
            else:
                args.extend(["-sT", "-sV", "-Pn"])
        except Exception:
            args.extend(["-sT", "-sV", "-Pn"])
        args.extend(["--min-rate", str(self.min_rate)])
        args.extend(["--script", "vuln,ssl-cert,banner"])
        if include_p:
            args.extend(["-p", ports])
        args.extend(["-oX", "-"])  # output XML to stdout
        return args

    def scan(self, target: str, deep: bool = False, stop_event: Optional[object] = None) -> Dict[str, Any]:
        host = _resolve_host(target)
        ts = int(time.time())
        result: Dict[str, Any] = {
            "target": target,
            "scanned_at": ts,
            "host_info": {},
            "ports": [],
            "nmap_meta": {},
            "indicators": []
        }
        if not host:
            result['indicators'].append("failed to parse host")
            return result

        ports_range = "1-65535" if deep else "1-1000"
        args_python = self._nmap_base_args(include_p=False, ports=ports_range)
        args_subproc = self._nmap_base_args(include_p=True, ports=ports_range)

        result['indicators'].append({'args_python': " ".join(args_python), 'args_subproc': " ".join(args_subproc)})
        used_python_nmap = False
        nm = None

        # Try python-nmap first (no -p in args passed; ports passed via scan method)
        if nmap is not None:
            try:
                nm = nmap.PortScanner()
                used_python_nmap = True
                result['indicators'].append("python-nmap available")
            except Exception as e:
                nm = None
                result['indicators'].append(f"python-nmap init failed: {e}")

        xml_output = None
        raw_stdout = ""
        raw_stderr = ""
        rc = None

        if used_python_nmap and nm is not None:
            try:
                # call nm.scan with ports per API (avoid extra -p)
                nm.scan(hosts=host, ports=ports_range, arguments=" ".join(args_python))
                # python-nmap stores some output; try to access last output or fallback to xml
                xml_output = getattr(nm, 'get_nmap_last_output', lambda: None)()
                rc = 0
                result['indicators'].append("python-nmap scan completed")
            except Exception as e:
                result['indicators'].append(f"python-nmap scan failed: {e}")
                # fallback to subprocess
                nm = None

        if nm is None:
            if not _has_nmap_binary():
                result['indicators'].append("nmap binary not found; aborting nmap stage")
                # We still attempt light banner probes below
            else:
                cmd = ["nmap"] + args_subproc + [host]
                result['indicators'].append({'nmap_cmd': " ".join(shlex.quote(c) for c in cmd)})
                proc = _safe_run(cmd, timeout=300)
                rc = proc['rc']
                raw_stdout = proc['stdout']
                raw_stderr = proc['stderr']
                if raw_stdout:
                    xml_output = raw_stdout

        # Parse XML if present
        parsed_ports = []
        host_ip = None
        try:
            if xml_output:
                import xml.etree.ElementTree as ET
                # xml_output may already be a bytes or str; ensure str
                if isinstance(xml_output, bytes):
                    xml_text = xml_output.decode('utf-8', errors='ignore')
                else:
                    xml_text = xml_output
                root = ET.fromstring(xml_text.encode('utf-8', errors='ignore'))
                host_elem = root.find('host')
                if host_elem is not None:
                    # get ip
                    for addr in host_elem.findall('address'):
                        if addr.get('addrtype') == 'ipv4' or addr.get('addrtype') == 'ipv6':
                            host_ip = addr.get('addr')
                            result['host_info']['ip'] = host_ip
                            break
                    # ports
                    ports_elem = host_elem.find('ports')
                    if ports_elem is not None:
                        for port_elem in ports_elem.findall('port'):
                            state = port_elem.find('state')
                            if state is None or state.get('state') != 'open':
                                continue
                            portid = int(port_elem.get('portid', -1))
                            proto = port_elem.get('protocol', 'tcp')
                            svc_elem = port_elem.find('service')
                            service_name = svc_elem.get('name') if svc_elem is not None and 'name' in svc_elem.attrib else ''
                            product = svc_elem.get('product') if svc_elem is not None and 'product' in svc_elem.attrib else ''
                            version = svc_elem.get('version') if svc_elem is not None and 'version' in svc_elem.attrib else ''
                            scripts = []
                            for script in port_elem.findall('script'):
                                scripts.append({'id': script.get('id'), 'output': script.get('output')})
                            parsed_ports.append({'port': portid, 'proto': proto, 'service': service_name, 'product': product, 'version': version, 'scripts': scripts})
        except Exception as e:
            result['indicators'].append(f"nmap XML parse failed: {e}")

        # If no ports discovered via nmap XML, do light banner probes on common ports
        if not parsed_ports:
            common = [80, 443, 22, 21, 3306, 3389]
            for cp in common:
                b = _grab_banner_tcp(host, cp)
                if b:
                    parsed_ports.append({'port': cp, 'proto': 'tcp', 'service': '', 'product': '', 'version': '', 'scripts': []})

        # concurrent enrichment per port
        ports_out = []
        def enrich_port(p: Dict[str, Any]) -> Dict[str, Any]:
            portnum = p['port']
            svc = p.get('service', '')
            product = p.get('product', '')
            version = p.get('version', '')
            scripts = p.get('scripts', [])
            entry = {
                "port": portnum,
                "protocol": p.get('proto', 'tcp'),
                "service": svc,
                "product": product,
                "version": version,
                "scripts": scripts,
                "banner": None,
                "tls": None,
                "cves": [],
                "risk_score": 0
            }
            try:
                entry['banner'] = _grab_banner_tcp(host, portnum)
            except Exception as e:
                entry['banner'] = None
                result['indicators'].append(f"banner grab failed for {portnum}: {e}")

            # TLS check heuristics
            try:
                if portnum in (443, 8443) or 'https' in (svc or '').lower() or any('ssl' in (s.get('id') or '') or 'ssl' in (s.get('output') or '').lower() for s in scripts):
                    tls = _get_tls_via_ssl_module(host, portnum)
                    if not tls:
                        tls = _get_tls_via_openssl(host, portnum)
                    entry['tls'] = tls
            except Exception as e:
                result['indicators'].append(f"tls probe failed for {portnum}: {e}")
                entry['tls'] = None

            # CVE enrichment (optional)
            try:
                if NVD_API_KEY:
                    candidates = []
                    if product:
                        candidates.append((product, version or ""))
                    if svc:
                        candidates.append((svc, version or ""))
                    cves = []
                    for prod, ver in candidates:
                        if prod:
                            res_cves = _nvd_search_cves(prod, ver)
                            if res_cves:
                                cves.extend(res_cves)
                                break
                    entry['cves'] = cves
            except Exception:
                entry['cves'] = []

            # risk score
            entry['risk_score'] = _calc_risk_score(svc or product, version or "", scripts or [], entry.get('cves', []))
            return entry

        with ThreadPoolExecutor(max_workers=self.workers) as ex:
            futures = {ex.submit(enrich_port, p): p for p in parsed_ports}
            for fut in as_completed(futures):
                try:
                    ent = fut.result()
                    ports_out.append(ent)
                except Exception as e:
                    result['indicators'].append(f"port enrichment exception: {e}")

        # host-level enrichments (whois, geo) — best-effort
        try:
            if host and whois_mod:
                result['host_info']['whois'] = _whois_lookup(host)
        except Exception as e:
            result['indicators'].append(f"whois failed: {e}")

        try:
            host_ip_final = result['host_info'].get('ip')
            if not host_ip_final:
                try:
                    host_ip_final = socket.gethostbyname(host)
                    result['host_info']['ip'] = host_ip_final
                except Exception:
                    host_ip_final = None
            if host_ip_final and geoip2:
                result['host_info']['geo'] = _geoip_lookup(host_ip_final)
        except Exception as e:
            result['indicators'].append(f"geoip failed: {e}")

        # nmap meta
        result['nmap_meta']['raw_stdout'] = (raw_stdout[:4000]) if raw_stdout else None
        result['nmap_meta']['raw_stderr'] = (raw_stderr[:1000]) if raw_stderr else None
        result['nmap_meta']['return_code'] = rc
        result['nmap_meta']['ports_scanned'] = ports_range
        result['nmap_meta']['scan_duration'] = int(time.time() - ts)

        result['ports'] = sorted(ports_out, key=lambda x: x.get('risk_score', 0), reverse=True)
        result['summary'] = {
            'total_open_ports': len(result['ports']),
            'max_risk': max((p.get('risk_score', 0) for p in result['ports']), default=0),
            'nmap_rc': rc
        }
        return result

# Alias for compatibility (original imports expect PortScanner)
PortScanner = PortScannerResearch

# CLI for quick testing
if __name__ == "__main__":
    import argparse
    parser = argparse.ArgumentParser(description="PortScanner Full Research Mode - improved")
    parser.add_argument("target", help="Target URL or host (e.g., https://example.com)")
    parser.add_argument("--deep", action="store_true", help="Scan all ports (1-65535)")
    parser.add_argument("--no-priv", action="store_true", help="Force non-privileged scanning (-sT)")
    parser.add_argument("--workers", type=int, default=6, help="Concurrent workers for enrichment")
    args = parser.parse_args()

    scanner = PortScannerResearch(force_non_privileged=args.no_priv, workers=args.workers)
    out = scanner.scan(args.target, deep=args.deep)
    print(json.dumps(out, indent=2))
