import requests
from bs4 import BeautifulSoup
import json, argparse

class MisconfigScanner:
    def scan(self, target_url):
        results = {
            'url': target_url,
            'vulnerabilities': [],
            'indicators': []
        }

        # Use a common User-Agent to avoid basic bot detection
        req_headers = {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
        }

        try:
            # === Request target URL ===
            response = requests.get(target_url, timeout=10, allow_redirects=True, headers=req_headers)
            
            # Raise an exception for bad status codes (4xx or 5xx)
            response.raise_for_status() 

            headers = response.headers
            # Use response.url to get the final URL after any redirects
            is_https = response.url.startswith('https://')

            results['indicators'].append(f"HTTP Status Code: {response.status_code}")
            results['indicators'].append(f"Final URL: {response.url}")

            # === Cookie checks (Strengthened) ===
            # We iterate the cookie jar for accurate HttpOnly/Secure checks
            if not response.cookies:
                results['vulnerabilities'].append({
                    'title': 'No Set-Cookie header found',
                    'severity': 'info',
                    'description': 'No cookies detected in the response headers.',
                    'recommendation': 'N/A'
                })
            else:
                for cookie in response.cookies:
                    cookie_name = cookie.name
                    # Check HttpOnly
                    if not cookie.httponly:
                        results['vulnerabilities'].append({
                            'title': f'Cookie missing HttpOnly flag: {cookie_name}',
                            'severity': 'low',
                            'description': f'Cookie "{cookie_name}" can be accessed by JavaScript (XSS risk).',
                            'recommendation': 'Set HttpOnly on session cookies.'
                        })

                    # Check Secure
                    if is_https and not cookie.secure:
                        results['vulnerabilities'].append({
                            'title': f'Cookie missing Secure flag: {cookie_name}',
                            'severity': 'low',
                            'description': f'Cookie "{cookie_name}" sent over HTTPS is missing the Secure flag.',
                            'recommendation': 'Add the Secure attribute to cookies.'
                        })

                # Check SameSite (less precise, as http.cookiejar doesn't parse it)
                # We check the raw header string for the presence of "samesite"
                set_cookie_header = headers.get('Set-Cookie', '')
                if 'samesite' not in set_cookie_header.lower():
                    results['vulnerabilities'].append({
                        'title': 'Cookie(s) potentially missing SameSite attribute',
                        'severity': 'medium',
                        'description': 'No SameSite policy (Strict or Lax) found in Set-Cookie header(s). This can lead to CSRF attacks.',
                        'recommendation': 'Set SameSite=Strict or SameSite=Lax for all cookies.'
                    })

            # === Security headers ===
            if 'X-Content-Type-Options' not in headers:
                results['vulnerabilities'].append({
                    'title': 'Missing X-Content-Type-Options header',
                    'severity': 'low',
                    'description': 'Prevents MIME-sniffing attacks.',
                    'recommendation': 'Set X-Content-Type-Options: nosniff.'
                })

            if 'X-Frame-Options' not in headers:
                results['vulnerabilities'].append({
                    'title': 'Missing X-Frame-Options header',
                    'severity': 'medium',
                    'description': 'Site may be vulnerable to clickjacking.',
                    'recommendation': 'Set X-Frame-Options to DENY or SAMEORIGIN.'
                })

            if 'Content-Security-Policy' not in headers:
                results['vulnerabilities'].append({
                    'title': 'Missing Content-Security-Policy (CSP)',
                    'severity': 'medium',
                    'description': 'CSP helps mitigate XSS and other injection attacks.',
                    'recommendation': 'Add a strong Content-Security-Policy header.'
                })

            if is_https and 'Strict-Transport-Security' not in headers:
                results['vulnerabilities'].append({
                    'title': 'Missing Strict-Transport-Security (HSTS)',
                    'severity': 'medium',
                    'description': 'HTTPS is not enforced by the browser, risking downgrade attacks.',
                    'recommendation': 'Add Strict-Transport-Security: max-age=31536000; includeSubDomains.'
                })
            
            # --- Added Header Check ---
            if 'Referrer-Policy' not in headers:
                results['vulnerabilities'].append({
                    'title': 'Missing Referrer-Policy header',
                    'severity': 'low',
                    'description': 'Controls how much referrer information is sent with requests.',
                    'recommendation': 'Set Referrer-Policy: strict-origin-when-cross-origin or no-referrer.'
                })

            # --- Added Header Check ---
            if 'Permissions-Policy' not in headers and 'Feature-Policy' not in headers:
                results['vulnerabilities'].append({
                    'title': 'Missing Permissions-Policy header',
                    'severity': 'low',
                    'description': 'Controls which browser features (e.g., microphone, camera) can be used.',
                    'recommendation': 'Set a restrictive Permissions-Policy (e.g., "geolocation=(), microphone=()").'
                })

            # === Info leakage ===
            if 'Server' in headers:
                results['vulnerabilities'].append({
                    'title': 'Server header information leak',
                    'severity': 'info',
                    'description': f'Server header discloses: {headers["Server"]}',
                    'recommendation': 'Remove or obscure Server header.'
                })

            if 'X-Powered-By' in headers:
                results['vulnerabilities'].append({
                    'title': 'X-Powered-By header information leak',
                    'severity': 'info',
                    'description': f'X-Powered-By reveals: {headers["X-Powered-By"]}',
                    'recommendation': 'Remove X-Powered-By header.'
                })
            
            # --- Added Info Leak Check ---
            if 'X-AspNet-Version' in headers:
                results['vulnerabilities'].append({
                    'title': 'X-AspNet-Version header information leak',
                    'severity': 'info',
                    'description': f'X-AspNet-Version reveals: {headers["X-AspNet-Version"]}',
                    'recommendation': 'Remove X-AspNet-Version header.'
                })

            # === HTML checks (Strengthened) ===
            if 'text/html' in headers.get('Content-Type', ''):
                soup = BeautifulSoup(response.text, 'html.parser')

                # Check JS accessing cookies (Stronger: checks *inside* script tags)
                for script in soup.find_all('script'):
                    if script.string and 'document.cookie' in script.string:
                        results['vulnerabilities'].append({
                            'title': 'Potential client-side cookie access',
                            'severity': 'medium',
                            'description': 'An inline script accesses document.cookie (possible XSS vector).',
                            'recommendation': 'Avoid client-side cookie access if HttpOnly cookies can be used.'
                        })
                        break # Report only once

                # Check password fields
                for inp in soup.find_all('input', {'type': 'password'}):
                    if inp.get('autocomplete', 'on').lower() != 'off':
                        results['vulnerabilities'].append({
                            'title': 'Autocomplete enabled on password field',
                            'severity': 'low',
                            'description': 'Password fields should disable autocomplete to prevent credential caching.',
                            'recommendation': 'Set autocomplete="off" or "new-password" on password inputs.'
                        })

                if is_https:
                    # === Mixed content check (Strengthened) ===
                    insecure_forms = [f.get('action') for f in soup.find_all('form') if f.get('action') and f.get('action').startswith('http://')]
                    insecure_scripts = [s.get('src') for s in soup.find_all('script') if s.get('src') and s.get('src').startswith('http://')]
                    insecure_images = [i.get('src') for i in soup.find_all('img') if i.get('src') and i.get('src').startswith('http://')]
                    insecure_css = [l.get('href') for l in soup.find_all('link', rel='stylesheet') if l.get('href') and l.get('href').startswith('http://')]

                    if insecure_forms:
                        results['vulnerabilities'].append({
                            'title': 'Insecure form submission (Mixed Content)',
                            'severity': 'high',
                            'description': f'Form submits to insecure HTTP URL: {insecure_forms[0]}',
                            'recommendation': 'Ensure all form actions use HTTPS.'
                        })

                    if insecure_scripts or insecure_images or insecure_css:
                        desc = f"Page loads insecure (http://) resources. Found: "
                        details = []
                        if insecure_scripts: details.append(f"{len(insecure_scripts)} script(s)")
                        if insecure_images: details.append(f"{len(insecure_images)} image(s)")
                        if insecure_css: details.append(f"{len(insecure_css)} stylesheet(s)")
                        results['vulnerabilities'].append({
                            'title': 'Passive Mixed Content Detected',
                            'severity': 'medium',
                            'description': desc + ", ".join(details),
                            'recommendation': 'Ensure all resources (scripts, images, css) are loaded over HTTPS.'
                        })
                
                # === Added: Tabnabbing check ===
                insecure_links = soup.find_all(
                    'a', 
                    target='_blank', 
                    rel=lambda r: r is None or 'noopener' not in str(r).lower()
                )
                if insecure_links:
                    results['vulnerabilities'].append({
                        'title': 'Insecure link target (Tabnabbing)',
                        'severity': 'low',
                        'description': f'Found {len(insecure_links)} <a> tags with target="_blank" missing rel="noopener".',
                        'description_long': 'Links opening in a new tab without rel="noopener" can allow the new page to control the original page (window.opener).',
                        'recommendation': 'Add rel="noopener" (and "noreferrer") to all links with target="_blank".'
                    })

            return results

        # === Strengthened Error Handling ===
        except requests.exceptions.HTTPError as e:
            # Handle 4xx/5xx errors
            return {
                'error': f'HTTP Error: {e.response.status_code} {e.response.reason}',
                'url': target_url, 'vulnerabilities': []
            }
        except requests.exceptions.ConnectionError:
            return {
                'error': f'Connection Error: Could not connect to {target_url}. Check URL and network.',
                'url': target_url, 'vulnerabilities': []
            }
        except requests.exceptions.Timeout:
            return {
                'error': f'Timeout: Request to {target_url} timed out.',
                'url': target_url, 'vulnerabilities': []
            }
        except requests.exceptions.RequestException as e:
            # Handle other request-related errors (e.g., invalid URL)
            return {
                'error': f'Request Error: {str(e)}',
                'url': target_url, 'vulnerabilities': []
            }
        except Exception as e:
            # Catch any other errors (e.g., BeautifulSoup parsing errors)
            return {
                'error': f'An unexpected error occurred: {str(e)}',
                'url': target_url,
                'vulnerabilities': []
            }


if __name__ == '__main__':
    p = argparse.ArgumentParser(description="Scan a URL for common security misconfigurations.")
    p.add_argument('url', help="Target URL to scan (e.g., https://example.com)")
    args = p.parse_args()

    # Basic URL validation
    if not args.url.startswith('http://') and not args.url.startswith('https://'):
        print(f"Invalid URL: '{args.url}'. Please include http:// or https://")
    else:
        scanner = MisconfigScanner()
        print(json.dumps(scanner.scan(args.url), indent=2))