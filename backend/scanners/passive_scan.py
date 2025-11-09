import requests, re, json, argparse, sys
from bs4 import BeautifulSoup, Comment
from urllib.parse import urljoin, urlparse

# Disable SSL warnings
requests.packages.urllib3.disable_warnings(requests.packages.urllib3.exceptions.InsecureRequestWarning)

class PassiveScanner:
    EMAIL_REGEX = r'[\w\.-]+@[\w\.-]+\.\w+'
    SOCIAL_REGEX = re.compile(
        r'https?://(www\.)?(twitter\.com|facebook\.com|linkedin\.com|github\.com|instagram\.com|youtube\.com)/[\w\.-]+'
    )

    COMMON_PATHS = {
        '/robots.txt': 'robots.txt',
        '/sitemap.xml': 'sitemap.xml',
        '/.well-known/security.txt': 'security.txt',
        '/security.txt': 'security.txt'
    }

    def __init__(self):
        self.session = requests.Session()
        self.session.headers.update({
            'User-Agent': (
                'Mozilla/5.0 (Windows NT 10.0; Win64; x64) '
                'AppleWebKit/537.36 (KHTML, like Gecko) '
                'Chrome/91.0.4472.124 Safari/537.36'
            )
        })

    def _get(self, url):
        try:
            return self.session.get(url, timeout=10, allow_redirects=True, verify=False)
        except requests.exceptions.RequestException as e:
            return str(e)

    def scan(self, target_url):
        parsed = urlparse(target_url)
        base_url = f"{parsed.scheme}://{parsed.netloc}"
        
        # Use the path from the original URL, or default to '/'
        main_path = parsed.path if parsed.path else "/"

        results = {
            "url": target_url,
            "endpoints": [],
            "vulnerabilities": [],
            "indicators": [],
            "summary": {}
        }

        # === MAIN PAGE ===
        response = self._get(target_url)
        if isinstance(response, str):
            results["vulnerabilities"].append({
                "title": "Target Unreachable",
                "severity": "high",
                "path": main_path,
                "description": f"Failed to fetch {target_url}: {response}",
                "recommendation": "Ensure the site is accessible and try again."
            })
            results["endpoints"].append({
                "path": main_path,
                "method": "GET",
                "status_code": None,
                "content_type": "N/A",
                "error": response
            })
        else:
            results["indicators"].append(f"Fetched main page ({main_path}) with status {response.status_code}")
            results["endpoints"].append({
                "path": main_path,
                "method": "GET",
                "status_code": response.status_code,
                "content_type": response.headers.get("Content-Type", "")
            })

            # Header checks
            if 'Server' in response.headers:
                results['vulnerabilities'].append({
                    'title': 'Server Header Information Leak',
                    'severity': 'info',
                    'path': main_path,
                    'description': f'Server header discloses: {response.headers["Server"]}',
                    'recommendation': 'Remove or obscure Server header.'
                })
            if 'X-Powered-By' in response.headers:
                results['vulnerabilities'].append({
                    'title': 'X-Powered-By Header Information Leak',
                    'severity': 'info',
                    'path': main_path,
                    'description': f'X-Powered-By reveals: {response.headers["X-Powered-By"]}',
                    'recommendation': 'Remove X-Powered-By header.'
                })
            if 'X-Generator' in response.headers:
                results['vulnerabilities'].append({
                    'title': 'X-Generator Header Information Leak',
                    'severity': 'info',
                    'path': main_path,
                    'description': f'X-Generator reveals: {response.headers["X-Generator"]}',
                    'recommendation': 'Remove X-Generator header.'
                })

            # HTML parsing
            if "text/html" in response.headers.get("Content-Type", ""):
                soup = BeautifulSoup(response.text, "html.parser")

                if soup.title and soup.title.string:
                    results["indicators"].append(f"Page Title: {soup.title.string.strip()}")

                desc = soup.find("meta", {"name": "description"})
                if desc and desc.get("content"):
                    results["indicators"].append(f"Meta Description: {desc.get('content')}")

                emails = set(re.findall(self.EMAIL_REGEX, soup.get_text()))
                for a in soup.find_all("a", href=True):
                    if a["href"].startswith("mailto:"):
                        emails.add(a["href"][7:])
                if emails:
                    results["vulnerabilities"].append({
                        "title": "Email Addresses Exposed",
                        "severity": "medium",
                        "path": main_path,
                        "description": f"Found {len(emails)} email(s): {', '.join(sorted(emails))}",
                        "recommendation": "Avoid exposing email addresses in public pages. Obfuscate them or use a contact form."
                    })

                comments = [c.strip() for c in soup.find_all(string=lambda text: isinstance(text, Comment)) if c.strip()]
                if comments:
                    results["vulnerabilities"].append({
                        "title": "HTML Comments Found",
                        "severity": "low",
                        "path": main_path,
                        "description": f"Found {len(comments)} HTML comment(s) which may leak internal information, debug data, or old code.",
                        "recommendation": "Review and remove all unnecessary comments from production HTML pages."
                    })

                social_links = set()
                for a in soup.find_all("a", href=True):
                    href = a["href"]
                    if self.SOCIAL_REGEX.match(href):
                        social_links.add(href)
                if social_links:
                    results["indicators"].append(f"Found {len(social_links)} social media link(s): {', '.join(social_links)}")

        # === COMMON FILES ===
        for path, label in self.COMMON_PATHS.items():
            full_url = urljoin(base_url, path)
            r = self._get(full_url)
            endpoint_info = {"path": path, "method": "GET"}

            if isinstance(r, str):
                endpoint_info.update({
                    "status_code": None,
                    "content_type": "N/A",
                    "error": r
                })
            else:
                endpoint_info.update({
                    "status_code": r.status_code,
                    "content_type": r.headers.get("Content-Type", "")
                })
                # --- THIS IS THE CHANGE ---
                if r.status_code == 200:
                    # Treat the discovery of a public file as an informational vulnerability
                    results["vulnerabilities"].append({
                        "title": f"Public File Found: {label}",
                        "severity": "info",
                        "path": path,
                        "description": f"The file '{label}' was found at {path}. This is often public, but should be reviewed.",
                        "recommendation": f"Ensure the '{label}' file does not expose sensitive information (e.g., private admin paths, internal email contacts)."
                    })
                    # We can still keep an indicator if we want
                    results["indicators"].append(f"Public file found: {label} ({path})")
                # --- END CHANGE ---
            
            results["endpoints"].append(endpoint_info)

        # === SUMMARY ===
        results["summary"] = {
            "total_endpoints_tested": len(results["endpoints"]),
            "reachable_endpoints": sum(
                1 for e in results["endpoints"] if e.get("status_code") and e["status_code"] < 500
            ),
            "vulnerability_count": len(results["vulnerabilities"]),
        }

        return results


if __name__ == "__main__":
    p = argparse.ArgumentParser(description="Passive scanner producing API-style results.")
    p.add_argument("url", help="Target URL (e.g., https://example.com)")
    args = p.parse_args()
    
    if not args.url.startswith('http://') and not args.url.startswith('https://'):
        print(f"Invalid URL: '{args.url}'. Please include http:// or https://", file=sys.stderr)
    else:
        scanner = PassiveScanner()
        print(json.dumps(scanner.scan(args.url), indent=2))