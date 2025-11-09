import requests
from bs4 import BeautifulSoup
from urllib.parse import urljoin, urlparse, parse_qs
import re
import json
import threading
from concurrent.futures import ThreadPoolExecutor, as_completed
import subprocess
import shutil
import tempfile
import os
import warnings

warnings.filterwarnings("ignore", message="Unverified HTTPS request")


class XSSScanner:
    """
    Deep multi-vector XSS vulnerability scanner with optional xsser integration.
    """

    def __init__(self, max_depth=2, max_threads=10, use_xsser=True):
        self.max_depth = max_depth
        self.max_threads = max_threads
        self.session = requests.Session()
        self.visited = set()
        self.lock = threading.Lock()
        self.use_xsser = use_xsser and shutil.which("xsser") is not None

        # A broad set of XSS payloads including DOM-based variants
        self.payloads = [
            "<script>alert('XSS')</script>",
            "<img src=x onerror=alert('XSS')>",
            "<svg/onload=alert('XSS')>",
            "<body onload=alert('XSS')>",
            "<iframe src=javascript:alert('XSS')>",
            "'\"><svg/onload=confirm('XSS')>",
            "<details open ontoggle=alert('XSS')>",
            "javascript:alert(document.domain)",
            "<marquee onstart=alert('XSS')>",
            "<input autofocus onfocus=alert('XSS')>"
        ]

    # -------------------------------------------------------------------------
    # 🔍 Fetch and parse page
    # -------------------------------------------------------------------------
    def _fetch_page(self, url):
        try:
            r = self.session.get(url, timeout=10, verify=False)
            return r, BeautifulSoup(r.text, "html.parser")
        except Exception:
            return None, None

    # -------------------------------------------------------------------------
    # 🕸️ Crawl site recursively
    # -------------------------------------------------------------------------
    def _crawl(self, start_url, depth=0):
        if depth > self.max_depth or start_url in self.visited:
            return []
        self.visited.add(start_url)

        urls = []
        r, soup = self._fetch_page(start_url)
        if not r or not soup:
            return []

        base_domain = urlparse(start_url).netloc
        for link in soup.find_all("a", href=True):
            abs_url = urljoin(start_url, link["href"])
            parsed = urlparse(abs_url)
            if parsed.netloc == base_domain and abs_url.startswith("http"):
                if abs_url not in self.visited:
                    urls.append(abs_url)

        # Crawl deeper
        all_links = urls.copy()
        for u in urls:
            all_links.extend(self._crawl(u, depth + 1))
        return list(set(all_links))

    # -------------------------------------------------------------------------
    # 🧠 Analyze forms on a page
    # -------------------------------------------------------------------------
    def _analyze_forms(self, url, soup, results):
        forms = soup.find_all("form")
        for form in forms:
            action = form.get("action", "")
            method = form.get("method", "GET").upper()
            form_url = urljoin(url, action)
            inputs = form.find_all("input")

            for input_tag in inputs:
                name = input_tag.get("name")
                if not name:
                    continue
                for payload in self.payloads:
                    data = {name: payload}
                    try:
                        if method == "POST":
                            r = self.session.post(form_url, data=data, timeout=8, verify=False)
                        else:
                            r = self.session.get(form_url, params=data, timeout=8, verify=False)

                        if payload in r.text:
                            results["vulnerabilities"].append({
                                "title": f"Reflected XSS in form field '{name}'",
                                "severity": "high",
                                "description": f"Payload reflected in response at {form_url}.",
                                "recommendation": "Use HTML encoding and CSP to prevent reflected XSS.",
                                "payload": payload,
                                "method": method,
                                "form_url": form_url
                            })
                            break
                    except Exception:
                        continue

    # -------------------------------------------------------------------------
    # 🧩 Test URL parameters directly
    # -------------------------------------------------------------------------
    def _analyze_url_params(self, url, results):
        parsed = urlparse(url)
        query_params = parse_qs(parsed.query)

        # if no params, try common ones
        if not query_params:
            query_params = {"q": ["test"], "search": ["test"], "id": ["1"]}

        for key in query_params.keys():
            for payload in self.payloads[:5]:
                try:
                    r = self.session.get(url, params={key: payload}, timeout=8, verify=False)
                    if payload in r.text:
                        results["vulnerabilities"].append({
                            "title": f"Reflected XSS in URL parameter '{key}'",
                            "severity": "high",
                            "description": f"Parameter {key} reflected unsanitized in response.",
                            "recommendation": "Sanitize and encode all GET parameters.",
                            "payload": payload
                        })
                        break
                except Exception:
                    continue

    # -------------------------------------------------------------------------
    # 🧬 Detect DOM-based XSS (client-side JavaScript reflection)
    # -------------------------------------------------------------------------
    def _detect_dom_xss(self, text, url, results):
        patterns = [
            r"document\.location",
            r"document\.write",
            r"innerHTML",
            r"location\.hash",
            r"eval\(",
            r"setTimeout\(",
            r"setInterval\("
        ]
        for pattern in patterns:
            if re.search(pattern, text, re.IGNORECASE):
                results["vulnerabilities"].append({
                    "title": "Potential DOM-based XSS pattern detected",
                    "severity": "medium",
                    "description": f"Found `{pattern}` usage in client-side scripts at {url}.",
                    "recommendation": "Review JS for unsafe DOM manipulation or input reflection."
                })

    # -------------------------------------------------------------------------
    # 🧠 Optional: Run xsser for advanced validation
    # -------------------------------------------------------------------------
    def _run_xsser(self, target_url, results):
        if not self.use_xsser:
            return

        try:
            tmp_dir = tempfile.mkdtemp()
            output_file = os.path.join(tmp_dir, "xsser_report.json")
            subprocess.run(
                ["xsser", "-u", target_url, "--auto", "--json", output_file, "--Cw=1"],
                timeout=60,
                capture_output=True
            )
            if os.path.exists(output_file):
                with open(output_file, "r", encoding="utf-8", errors="ignore") as f:
                    data = f.read()
                    if "XSS" in data:
                        results["vulnerabilities"].append({
                            "title": "Confirmed XSS via XSSer",
                            "severity": "critical",
                            "description": f"XSSer confirmed an exploitable XSS in {target_url}.",
                            "recommendation": "Patch immediately; use proper escaping and CSP."
                        })
            shutil.rmtree(tmp_dir, ignore_errors=True)
        except Exception:
            pass

    # -------------------------------------------------------------------------
    # 🚀 Main scan function
    # -------------------------------------------------------------------------
    def scan(self, target_url):
        try:
            results = {
                "url": target_url,
                "vulnerabilities": [],
                "summary": {}
            }

            all_urls = [target_url] + self._crawl(target_url)
            results["summary"]["total_endpoints"] = len(all_urls)

            with ThreadPoolExecutor(max_workers=self.max_threads) as executor:
                futures = [executor.submit(self._scan_single_page, url, results) for url in all_urls]
                for _ in as_completed(futures):
                    pass

            # Optional XSSer validation
            self._run_xsser(target_url, results)

            if not results["vulnerabilities"]:
                results["vulnerabilities"].append({
                    "title": "No XSS vulnerabilities detected",
                    "severity": "info",
                    "description": "No reflected or DOM-based XSS found across scanned endpoints.",
                    "recommendation": "Continue periodic testing and enable CSP."
                })

            results["summary"].update({
                "total_vulnerabilities": len(results["vulnerabilities"]),
                "critical": sum(1 for v in results["vulnerabilities"] if v["severity"] == "critical"),
                "high": sum(1 for v in results["vulnerabilities"] if v["severity"] == "high"),
                "medium": sum(1 for v in results["vulnerabilities"] if v["severity"] == "medium"),
                "info": sum(1 for v in results["vulnerabilities"] if v["severity"] == "info")
            })

            return results

        except Exception as e:
            return {
                "status": "failed",
                "error": str(e),
                "vulnerabilities": [{
                    "title": "XSS Scan Error",
                    "severity": "critical",
                    "description": str(e),
                    "recommendation": "Inspect scanner logs for details."
                }]
            }

    # -------------------------------------------------------------------------
    # 🧩 Scan one page (helper)
    # -------------------------------------------------------------------------
    def _scan_single_page(self, url, results):
        try:
            r, soup = self._fetch_page(url)
            if not r or not soup:
                return

            self._analyze_forms(url, soup, results)
            self._analyze_url_params(url, results)
            self._detect_dom_xss(r.text, url, results)
        except Exception:
            pass
