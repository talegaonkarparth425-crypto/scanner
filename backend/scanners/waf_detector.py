import requests, time, json, re
from urllib.parse import urlparse

requests.packages.urllib3.disable_warnings()

class WAFDetector:
    def __init__(self):
        self.session = requests.Session()
        self.session.headers.update({
            "User-Agent": (
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                "AppleWebKit/537.36 (KHTML, like Gecko) "
                "Chrome/119.0 Safari/537.36"
            )
        })
        self.timeout = 8

    # ------------------------
    # Main Scan Function
    # ------------------------
    def scan(self, target_url):
        results = {
            "url": target_url,
            "waf_detected": False,
            "waf_type": None,
            "vulnerabilities": [],
            "indicators": [],
            "tests": [],
            "summary": {}
        }

        waf_signatures = {
            "Cloudflare": ["cf-ray", "__cfduid", "cloudflare", "cf-cache-status"],
            "Akamai": ["akamai", "ak_bmsc", "akamai-ghost", "x-akamai-transformed"],
            "AWS WAF": ["x-amzn-requestid", "x-amz-cf-id"],
            "Imperva Incapsula": ["incap_ses", "_incapsula", "visid_incap"],
            "F5 BIG-IP": ["bigipserver", "f5-stats", "x-waf", "x-f5"],
            "Barracuda": ["barra-counter", "barracuda_", "bn-"],
            "Fortinet FortiWeb": ["fortiguard", "fortiwaf", "fortinet"],
            "Sucuri": ["x-sucuri-id", "sucuri-cloudproxy"],
            "Radware AppWall": ["appwall", "x-slb", "radware"],
            "DenyAll": ["denyall", "x-denyall"],
            "ModSecurity": ["mod_security", "x-mod-security"],
            "NetScaler": ["ns_af", "citrix", "netscaler"],
            "Azure WAF": ["x-azure-ref", "azwaf"],
            "Fastly": ["fastly", "x-fastly-request-id"],
            "EdgeCast": ["ecdf", "edgecast"],
            "Reblaze": ["rbzid", "reblaze"],
            "StackPath": ["stackpath", "sp_requestguid"],
            "SiteGround": ["sgproxy", "siteground"],
            "BitNinja": ["bitninja", "bn-"],
            "DOSarrest": ["dosarrest", "x-dosarrest-info"],
            "ArvanCloud": ["arvancloud", "x-arvancloud"],
            "Google Cloud Armor": ["gcp", "cloud-armor"],
            "Cisco ACE": ["cisco", "ace"],
            "Unknown": []
        }

        test_payloads = [
            "' OR '1'='1",                   # SQLi
            "<script>alert(1)</script>",     # XSS
            "../../../../etc/passwd",        # Path traversal
            "' UNION SELECT null--",         # SQLi
            "sleep(10)",                     # Time delay payload
        ]

        try:
            # 1️⃣ Initial Request — Passive Header and Cookie Inspection
            r = self.session.get(target_url, timeout=self.timeout, verify=False)
            headers = {k.lower(): v.lower() for k, v in r.headers.items()}
            cookies = [c.name.lower() for c in r.cookies]

            for waf_name, sigs in waf_signatures.items():
                for sig in sigs:
                    if any(sig in h for h in headers.keys()) or \
                       any(sig in v for v in headers.values()) or \
                       any(sig in c for c in cookies):
                        results["waf_detected"] = True
                        results["waf_type"] = waf_name
                        results["indicators"].append(f"Detected WAF signature: {sig} ({waf_name})")

            # 2️⃣ Active Payload Injection Tests
            blocked_count = 0
            for payload in test_payloads:
                try:
                    resp = self.session.get(
                        target_url, params={"test": payload}, timeout=self.timeout, verify=False
                    )
                    if resp.status_code in [403, 406, 429, 503]:
                        blocked_count += 1
                        results["indicators"].append(
                            f"WAF blocked payload ({resp.status_code}): {payload}"
                        )
                    elif "captcha" in resp.text.lower() or "access denied" in resp.text.lower():
                        results["indicators"].append(
                            f"Possible JS/CAPTCHA challenge detected for payload: {payload}"
                        )
                        blocked_count += 1
                except Exception as ex:
                    results["indicators"].append(f"Timeout or block during payload: {payload}")
                    blocked_count += 1

            if blocked_count > 2:
                results["waf_detected"] = True
                if not results["waf_type"]:
                    results["waf_type"] = "Behavioral (Active Detection)"
                results["indicators"].append("Behavioral WAF blocking confirmed.")

            # 3️⃣ Rate Limiting & Flood Test
            flood_failures = 0
            for i in range(5):
                try:
                    flood_resp = self.session.get(target_url, timeout=5, verify=False)
                    if flood_resp.status_code in [429, 503]:
                        flood_failures += 1
                        break
                    time.sleep(0.3)
                except:
                    flood_failures += 1
                    break

            if flood_failures > 0:
                results["indicators"].append("Rate limiting detected — likely WAF or CDN protection.")
                results["waf_detected"] = True

            # 4️⃣ Miscellaneous Analysis
            if r.status_code == 403:
                results["waf_detected"] = True
                results["indicators"].append("HTTP 403 Forbidden response on base request.")

            # 5️⃣ Final Summary
            if results["waf_detected"]:
                results["vulnerabilities"].append({
                    "title": "Web Application Firewall Detected",
                    "severity": "info",
                    "description": f"WAF Type: {results['waf_type'] or 'Unknown'}",
                    "recommendation": "WAF provides protection but may affect penetration tests."
                })
            else:
                results["vulnerabilities"].append({
                    "title": "No WAF Detected",
                    "severity": "medium",
                    "description": "No signs of a WAF detected from responses or headers.",
                    "recommendation": "Consider deploying a WAF to enhance web protection."
                })

            results["summary"] = {
                "waf_present": results["waf_detected"],
                "waf_name": results["waf_type"],
                "signatures_found": len(results["indicators"]),
                "rate_limiting": flood_failures > 0,
                "behavioral_blocks": blocked_count,
            }

        except Exception as e:
            results["vulnerabilities"].append({
                "title": "WAF Scan Error",
                "severity": "high",
                "description": str(e),
                "recommendation": "Verify target URL and network access."
            })

        return results


if __name__ == "__main__":
    import argparse
    p = argparse.ArgumentParser(description="Advanced WAF Detection and Behavior Scanner")
    p.add_argument("url", help="Target URL (e.g. https://example.com)")
    args = p.parse_args()

    scanner = AdvancedWAFDetector()
    print(json.dumps(scanner.scan(args.url), indent=2))
