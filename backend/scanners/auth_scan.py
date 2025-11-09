# deep_auth_scanner.py
import requests
from bs4 import BeautifulSoup
from urllib.parse import urljoin, urlparse
from concurrent.futures import ThreadPoolExecutor, as_completed
import re, json, argparse, uuid
from datetime import datetime
import warnings
warnings.filterwarnings("ignore", message="Unverified HTTPS request")

class AuthenticatedScanner:
    def __init__(self, max_depth=3, max_threads=15):
        self.session = requests.Session()
        self.session.headers.update({
            "User-Agent": "AggressiveAuthScanner/9.0 (+https://sec-labs.local)"
        })
        self.visited = set()
        self.max_depth = max_depth
        self.max_threads = max_threads

    # ---------------------------------------------------------------
    # Fetch and parse page
    # ---------------------------------------------------------------
    def _fetch(self, url):
        try:
            r = self.session.get(url, timeout=10, allow_redirects=True, verify=False)
            return r, BeautifulSoup(r.text, "html.parser")
        except Exception:
            return None, None

    # ---------------------------------------------------------------
    # Crawl internal links
    # ---------------------------------------------------------------
    def _extract_links(self, base_url, soup):
        links = set()
        domain = urlparse(base_url).netloc
        for tag in soup.find_all("a", href=True):
            href = urljoin(base_url, tag["href"])
            parsed = urlparse(href)
            if parsed.netloc == domain and href.startswith("http"):
                clean = href.split("#")[0]
                if clean not in self.visited:
                    links.add(clean)
        return links

    # ---------------------------------------------------------------
    # Security header checks
    # ---------------------------------------------------------------
    def _check_headers(self, headers, results):
        must_have = {
            "Strict-Transport-Security": "Prevents protocol downgrade attacks.",
            "Content-Security-Policy": "Mitigates XSS by defining trusted sources.",
            "X-Frame-Options": "Prevents clickjacking.",
            "X-Content-Type-Options": "Prevents MIME sniffing.",
            "Referrer-Policy": "Controls referrer info exposure.",
            "Permissions-Policy": "Restricts powerful browser APIs."
        }
        for h, desc in must_have.items():
            if h not in headers:
                results["vulnerabilities"].append({
                    "title": f"Missing Security Header: {h}",
                    "severity": "medium",
                    "description": desc,
                    "recommendation": f"Implement the '{h}' HTTP header."
                })

    # ---------------------------------------------------------------
    # Form inspection
    # ---------------------------------------------------------------
    def _analyze_forms(self, soup, page_url, results):
        for idx, form in enumerate(soup.find_all("form"), start=1):
            action = urljoin(page_url, form.get("action", ""))
            method = form.get("method", "GET").upper()
            pwd = form.find("input", {"type": "password"})

            if pwd:
                if not form.find("input", attrs={"name": lambda v: v and "csrf" in v.lower()}):
                    results["vulnerabilities"].append({
                        "title": f"Form #{idx} Missing CSRF Token",
                        "severity": "high",
                        "description": f"Login form at {action} lacks CSRF protection.",
                        "recommendation": "Implement anti-CSRF tokens."
                    })
                if method == "GET":
                    results["vulnerabilities"].append({
                        "title": f"Form #{idx} Uses GET for Password Submission",
                        "severity": "critical",
                        "description": f"Form action: {action}",
                        "recommendation": "Use POST for transmitting credentials."
                    })
                if not action.startswith("https://"):
                    results["vulnerabilities"].append({
                        "title": f"Form #{idx} Submits to Non-HTTPS URL",
                        "severity": "critical",
                        "description": f"Form submits to {action}",
                        "recommendation": "Always submit credentials via HTTPS."
                    })

    # ---------------------------------------------------------------
    # Cookie security checks
    # ---------------------------------------------------------------
    def _check_cookies(self, cookies, results):
        for c in cookies:
            missing = []
            if not c.secure:
                missing.append("Secure")
            if not c.has_nonstandard_attr("HttpOnly"):
                missing.append("HttpOnly")
            if missing:
                results["vulnerabilities"].append({
                    "title": f"Insecure Cookie: {c.name}",
                    "severity": "medium",
                    "description": f"Cookie missing flags: {', '.join(missing)}",
                    "recommendation": "Enable Secure & HttpOnly for sensitive cookies."
                })

    # ---------------------------------------------------------------
    # Token / secret detection
    # ---------------------------------------------------------------
    def _detect_leaks(self, text, url, results):
        jwt = re.findall(r"eyJ[a-zA-Z0-9_-]{10,}\.[a-zA-Z0-9_-]{10,}\.[a-zA-Z0-9_-]{10,}", text)
        api_keys = re.findall(r"(?:api[_-]?key|access[_-]?token)['\"]?\s*[:=]\s*['\"][A-Za-z0-9_\-]{16,}", text, re.I)
        if jwt:
            results["vulnerabilities"].append({
                "title": "Exposed JWT Token",
                "severity": "critical",
                "description": f"{len(jwt)} JWT token(s) detected on {url}",
                "recommendation": "Never expose tokens client-side."
            })
        if api_keys:
            results["vulnerabilities"].append({
                "title": "Exposed API Key/Token",
                "severity": "high",
                "description": f"Possible key found on {url}: {api_keys[0][:40]}...",
                "recommendation": "Remove secrets from public code."
            })

    # ---------------------------------------------------------------
    # Sensitive endpoint discovery
    # ---------------------------------------------------------------
    def _check_sensitive(self, base_url, results):
        paths = [
            "/admin", "/cpanel", "/dashboard", "/auth", "/signin", "/login",
            "/wp-admin", "/manager", "/backend", "/portal", "/server-status"
        ]
        found = []
        for p in paths:
            full = urljoin(base_url, p)
            try:
                r = self.session.get(full, timeout=5, verify=False)
                if r.status_code in [200, 401, 403]:
                    found.append(full)
            except:
                pass
        if found:
            results["vulnerabilities"].append({
                "title": "Sensitive Authentication Endpoints Found",
                "severity": "info",
                "description": f"Accessible paths: {found}",
                "recommendation": "Restrict these endpoints using IP whitelisting and MFA."
            })

    # ---------------------------------------------------------------
    # Crawl and scan recursively
    # ---------------------------------------------------------------
    def _crawl_and_scan(self, start_url):
        results = {"endpoints": [], "vulnerabilities": []}
        queue = [(start_url, 0)]

        with ThreadPoolExecutor(max_workers=self.max_threads) as executor:
            futures = {}
            while queue:
                url, depth = queue.pop()
                if url in self.visited or depth > self.max_depth:
                    continue
                self.visited.add(url)
                futures[executor.submit(self._scan_page, url)] = (url, depth)

                for f in as_completed(futures):
                    try:
                        res, new_links = f.result()
                        results["endpoints"].extend(res["endpoints"])
                        results["vulnerabilities"].extend(res["vulnerabilities"])
                        for l in new_links:
                            if l not in self.visited:
                                queue.append((l, depth + 1))
                    except:
                        pass
        return results

    # ---------------------------------------------------------------
    # Single page scanner
    # ---------------------------------------------------------------
    def _scan_page(self, url):
        page_res = {"endpoints": [url], "vulnerabilities": []}
        r, soup = self._fetch(url)
        if not r or not soup:
            return page_res, []

        self._check_headers(r.headers, page_res)
        self._analyze_forms(soup, url, page_res)
        self._check_cookies(r.cookies, page_res)
        self._detect_leaks(r.text, url, page_res)
        links = self._extract_links(url, soup)
        return page_res, links

    # ---------------------------------------------------------------
    # Main scan entry
    # ---------------------------------------------------------------
    def scan(self, target_url):
        scan_id = str(uuid.uuid4())
        start_time = datetime.utcnow().isoformat()

        results = {
            "scan_id": scan_id,
            "scan_type": "aggressive_auth_scan",
            "target_url": target_url,
            "started_at": start_time,
            "status": "running",
            "endpoints": [],
            "vulnerabilities": [],
            "summary": {}
        }

        try:
            crawl = self._crawl_and_scan(target_url)
            results["endpoints"] = crawl["endpoints"]
            results["vulnerabilities"] = crawl["vulnerabilities"]
            self._check_sensitive(target_url, results)

            results["summary"] = {
                "total_endpoints": len(results["endpoints"]),
                "total_vulnerabilities": len(results["vulnerabilities"]),
                "critical": sum(1 for v in results["vulnerabilities"] if v["severity"] == "critical"),
                "high": sum(1 for v in results["vulnerabilities"] if v["severity"] == "high"),
                "medium": sum(1 for v in results["vulnerabilities"] if v["severity"] == "medium"),
                "info": sum(1 for v in results["vulnerabilities"] if v["severity"] == "info")
            }

            results["completed_at"] = datetime.utcnow().isoformat()
            results["status"] = "completed"
            return results
        except Exception as e:
            results["status"] = "failed"
            results["error"] = str(e)
            return results


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Aggressive Auth & Crawl Scanner")
    parser.add_argument("url", help="Target base URL")
    parser.add_argument("--depth", type=int, default=3, help="Max crawl depth")
    parser.add_argument("--threads", type=int, default=15, help="Concurrent threads")
    args = parser.parse_args()

    scanner = DeepAuthScanner(max_depth=args.depth, max_threads=args.threads)
    output = scanner.scan(args.url)
    print(json.dumps(output, indent=2))
