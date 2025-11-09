import requests
import json
import re
from urllib.parse import urlparse


class HeaderAnalyzer:
    def __init__(self):
        self.session = requests.Session()
        self.session.headers.update({
            'User-Agent': (
                'Mozilla/5.0 (Windows NT 10.0; Win64; x64) '
                'AppleWebKit/537.36 (KHTML, like Gecko) '
                'Chrome/120.0.0.0 Safari/537.36'
            )
        })
        requests.packages.urllib3.disable_warnings(
            requests.packages.urllib3.exceptions.InsecureRequestWarning
        )

    def _analyze_headers(self, headers, url, result):
        """Analyze HTTP security headers."""
        domain = urlparse(url).netloc

        def add_vuln(title, severity, desc, rec):
            result["vulnerabilities"].append({
                "title": title,
                "severity": severity,
                "description": desc,
                "recommendation": rec
            })

        # --- Information Disclosure ---
        for header in ["Server", "X-Powered-By", "X-AspNet-Version"]:
            if header in headers:
                add_vuln(
                    f"{header} Information Leak",
                    "info",
                    f"{header} header reveals backend details: {headers[header]}",
                    f"Remove or obfuscate the {header} header to reduce fingerprinting."
                )

        # --- Security Headers ---
        hsts = headers.get("Strict-Transport-Security")
        if not hsts:
            add_vuln("Missing HSTS Header", "medium",
                     "Strict-Transport-Security header not set.",
                     "Set Strict-Transport-Security: max-age=31536000; includeSubDomains; preload")
        else:
            if "max-age" not in hsts or "31536000" not in hsts:
                add_vuln("Weak HSTS Policy", "low",
                         f"HSTS policy found but duration < 1 year: {hsts}",
                         "Increase max-age to 31536000 or more.")
            else:
                add_vuln("HSTS Configured", "info", f"HSTS = {hsts}", "Informational finding.")

        csp = headers.get("Content-Security-Policy")
        if not csp:
            add_vuln("Missing CSP Header", "high",
                     "Content-Security-Policy is missing.",
                     "Implement a strong CSP to mitigate XSS.")
        else:
            add_vuln("CSP Implemented", "info", f"CSP = {csp}", "Informational finding.")

        if "X-Frame-Options" not in headers:
            add_vuln("Missing X-Frame-Options", "medium",
                     "Page can be embedded in iframes (clickjacking risk).",
                     "Set X-Frame-Options: DENY or SAMEORIGIN.")
        else:
            add_vuln("X-Frame-Options Present", "info",
                     f"X-Frame-Options = {headers['X-Frame-Options']}",
                     "Informational finding.")

        xcto = headers.get("X-Content-Type-Options", "")
        if xcto.lower() != "nosniff":
            add_vuln("Missing X-Content-Type-Options", "low",
                     "MIME sniffing protection disabled.",
                     "Set X-Content-Type-Options: nosniff.")
        else:
            add_vuln("MIME Sniffing Protection", "info", "nosniff is correctly set.", "Informational finding.")

        refpol = headers.get("Referrer-Policy")
        if not refpol:
            add_vuln("Missing Referrer-Policy", "info",
                     "No Referrer-Policy configured.",
                     "Set Referrer-Policy: strict-origin-when-cross-origin.")
        else:
            add_vuln("Referrer-Policy Found", "info", f"{refpol}", "Informational finding.")

        perm = headers.get("Permissions-Policy") or headers.get("Feature-Policy")
        if not perm:
            add_vuln("Missing Permissions-Policy", "info",
                     "No Permissions-Policy header found.",
                     "Lock down browser features using Permissions-Policy.")
        else:
            add_vuln("Permissions-Policy Found", "info", perm, "Informational finding.")

        coop = headers.get("Cross-Origin-Opener-Policy")
        if coop:
            add_vuln("COOP Header Found", "info", f"{coop}", "Cross-Origin isolation enabled.")
        else:
            add_vuln("Missing Cross-Origin-Opener-Policy", "low",
                     "COOP header missing — may impact browser isolation.",
                     "Set Cross-Origin-Opener-Policy: same-origin.")

        corp = headers.get("Cross-Origin-Resource-Policy")
        if corp:
            add_vuln("CORP Header Found", "info", f"{corp}", "Cross-Origin isolation enabled.")
        else:
            add_vuln("Missing Cross-Origin-Resource-Policy", "low",
                     "CORP header missing — potential data leakage risk.",
                     "Set Cross-Origin-Resource-Policy: same-origin.")

        cors = headers.get("Access-Control-Allow-Origin")
        if cors:
            if cors == "*" or cors.endswith(domain):
                add_vuln("Potential CORS Misconfiguration", "high",
                         f"Access-Control-Allow-Origin = {cors}",
                         "Restrict allowed origins to trusted domains only.")
            else:
                add_vuln("CORS Header Present", "info", f"Allowed Origin: {cors}", "Informational finding.")
        else:
            add_vuln("No CORS Policy Detected", "info", "Access-Control-Allow-Origin header missing.", "Informational finding.")

    def _analyze_cookies(self, cookies, result):
        """Analyze cookies for security flags."""
        if not cookies:
            result["vulnerabilities"].append({
                "title": "No Cookies Detected",
                "severity": "info",
                "description": "No cookies were set by the server.",
                "recommendation": "Informational finding."
            })
            return

        for cookie in cookies:
            if not cookie.secure:
                result["vulnerabilities"].append({
                    "title": "Cookie Missing Secure Flag",
                    "severity": "medium",
                    "description": f"Cookie '{cookie.name}' is missing 'Secure' flag.",
                    "recommendation": "Set Secure flag to ensure cookie only sent over HTTPS."
                })
            if 'httponly' not in cookie._rest and 'HTTPONLY' not in cookie._rest:
                result["vulnerabilities"].append({
                    "title": "Cookie Missing HttpOnly Flag",
                    "severity": "medium",
                    "description": f"Cookie '{cookie.name}' lacks HttpOnly flag.",
                    "recommendation": "Set HttpOnly flag to protect against XSS."
                })
            samesite = cookie._rest.get("samesite") or cookie._rest.get("SameSite")
            if not samesite:
                result["vulnerabilities"].append({
                    "title": "Cookie Missing SameSite Attribute",
                    "severity": "low",
                    "description": f"Cookie '{cookie.name}' missing SameSite attribute.",
                    "recommendation": "Set SameSite=Lax or SameSite=Strict to prevent CSRF attacks."
                })

    def scan(self, target_url):
        """Perform HTTP header and cookie scan."""
        result = {
            "url": target_url,
            "vulnerabilities": [],
            "summary": {}
        }

        try:
            r = self.session.get(target_url, timeout=10, verify=False, allow_redirects=True)
            self._analyze_headers(r.headers, r.url, result)
            self._analyze_cookies(r.cookies, result)

            redirect_chain = [resp.url for resp in r.history]
            if redirect_chain:
                result["vulnerabilities"].append({
                    "title": "Redirect Chain Detected",
                    "severity": "info",
                    "description": " -> ".join(redirect_chain),
                    "recommendation": "Verify all redirects use HTTPS and expected domains."
                })

            # Summary
            info_count = len([v for v in result["vulnerabilities"] if v["severity"] == "info"])
            vuln_count = len([v for v in result["vulnerabilities"] if v["severity"] not in ("info")])

            result["summary"] = {
                "total_headers_checked": len(r.headers),
                "cookies_found": len(r.cookies),
                "redirects_followed": len(redirect_chain),
                "info_findings": info_count,
                "vulnerabilities_found": vuln_count,
                "status_code": r.status_code,
                "final_url": r.url
            }

        except requests.exceptions.RequestException as e:
            result["vulnerabilities"].append({
                "title": "Connection Error",
                "severity": "critical",
                "description": str(e),
                "recommendation": "Ensure target is reachable and HTTPS is enabled."
            })
            result["summary"] = {"vulnerabilities_found": 1, "info_findings": 0}

        return result


# Example usage:
# if __name__ == "__main__":
#     scanner = HTTPHeaderScanner()
#     report = scanner.scan("https://msbte.ac.in")
#     print(json.dumps(report, indent=2))
