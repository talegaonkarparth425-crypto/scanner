import requests, ssl, socket, json, argparse, sys, random, re
from urllib.parse import urlparse, urljoin, urlunparse, parse_qsl, urlencode
from datetime import datetime

# Disable warnings
requests.packages.urllib3.disable_warnings(
    requests.packages.urllib3.exceptions.InsecureRequestWarning
)

class BasicScanner:

    # --- List of sensitive paths to check {path: severity} ---
    SENSITIVE_PATHS = {
        '/.git/config': 'critical',
        '/.env': 'critical',
        '/.env.local': 'critical',
        '/.env.production': 'critical',
        '/docker-compose.yml': 'high',
        '/backup.zip': 'high',
        '/app.tar.gz': 'high',
        '/package-lock.json': 'medium',
        '/yarn.lock': 'medium',
        '/config.js': 'medium',
        '/phpmyadmin/': 'medium',
        '/wp-admin/': 'low',
        '/admin/': 'low',
        '/administrator/': 'low',
        '/login/': 'low',
        '/.DS_Store': 'low'
    }

    # --- SQL error keywords ---
    SQL_ERROR_KEYWORDS = [
        'sql syntax', 'mysql_fetch', 'native client', 'valid mysql result',
        'sql server', 'unclosed quotation mark', 'odbc', 'ora-0',
        'postgresql', 'sqlite'
    ]

    def __init__(self):
        self.session = requests.Session()
        self.session.headers.update({
            'User-Agent': (
                'Mozilla/5.0 (Windows NT 10.0; Win64; x64) '
                'AppleWebKit/537.36 (KHTML, like Gecko) '
                'Chrome/91.0.4472.124 Safari/537.36'
            )
        })

    # --- (No changes to helper methods below) ---

    def _check_http_redirect(self, http_url, hostname, results):
        """Checks if http:// redirects to https://"""
        try:
            r = self.session.get(http_url, allow_redirects=False, timeout=5, verify=False)
            if 300 <= r.status_code < 400:
                location = r.headers.get('Location', '')
                if location.startswith(f'https://{hostname}'):
                    results['indicators'].append("OK: HTTP redirects to HTTPS.")
                else:
                    results['vulnerabilities'].append({
                        'title': 'Insecure Redirect', 'severity': 'low', 'path': '/',
                        'description': f'HTTP redirects to an insecure location: {location}',
                        'recommendation': 'Configure the server to redirect all HTTP traffic to its HTTPS equivalent.'
                    })
            else:
                results['vulnerabilities'].append({
                    'title': 'No HTTPS Redirect', 'severity': 'medium', 'path': '/',
                    'description': 'Site is accessible over HTTP without redirecting to HTTPS.',
                    'recommendation': 'Implement a server-side 301 redirect to enforce HTTPS.'
                })
        except requests.exceptions.RequestException as e:
            results['indicators'].append(f"HTTP redirect check failed: {e}")

    def _check_security_headers(self, headers, path, results):
        """Analyzes HTTP headers for common security misconfigurations."""
        if 'Server' in headers:
            results['vulnerabilities'].append({
                'title': 'Server Header Information Leak', 'severity': 'info', 'path': path,
                'description': f'Server header discloses: {headers["Server"]}',
                'recommendation': 'Remove or obscure Server header.'
            })
        if 'X-Powered-By' in headers:
            results['vulnerabilities'].append({
                'title': 'X-Powered-By Header Information Leak', 'severity': 'info', 'path': path,
                'description': f'X-Powered-By reveals: {headers["X-Powered-By"]}',
                'recommendation': 'Remove X-Powered-By header.'
            })
        if 'Strict-Transport-Security' not in headers:
            results['vulnerabilities'].append({
                'title': 'Missing HSTS Header', 'severity': 'medium', 'path': path,
                'description': 'Strict-Transport-Security (HSTS) header is not set.',
                'recommendation': 'Implement HSTS to force browsers to use HTTPS.'
            })
        if 'Content-Security-Policy' not in headers:
            results['vulnerabilities'].append({
                'title': 'Missing CSP Header', 'severity': 'low', 'path': path,
                'description': 'Content-Security-Policy (CSP) header is not set.',
                'recommendation': 'Implement CSP to mitigate XSS and data injection attacks.'
            })
        if headers.get('X-Content-Type-Options') != 'nosniff':
            results['vulnerabilities'].append({
                'title': 'Missing X-Content-Type-Options', 'severity': 'low', 'path': path,
                'description': 'X-Content-Type-Options header is not set to "nosniff".',
                'recommendation': 'Set X-Content-Type-Options: nosniff to prevent MIME-sniffing.'
            })
        if headers.get('X-Frame-Options') not in ('DENY', 'SAMEORIGIN'):
            results['vulnerabilities'].append({
                'title': 'Missing X-Frame-Options', 'severity': 'low', 'path': path,
                'description': 'X-Frame-Options header is not set or is not "DENY" or "SAMEORIGIN".',
                'recommendation': 'Set X-Frame-Options to DENY or SAMEORIGIN to prevent clickjacking.'
            })

    def _check_cookies(self, cookie_jar, path, results):
        """Checks for Secure and HttpOnly flags on cookies."""
        if not cookie_jar:
            return
        
        # We iterate over the cookie_jar, which yields Cookie objects
        # (from http.cookiejar or requests.cookies)
        for cookie in cookie_jar:
            # The .secure attribute is standard on http.cookiejar.Cookie
            if not cookie.secure:
                results['vulnerabilities'].append({
                    'title': 'Cookie Without Secure Flag', 'severity': 'medium', 'path': path,
                    'description': f'Cookie "{cookie.name}" is missing the "Secure" flag.',
                    'recommendation': 'Add the "Secure" flag to all cookies to ensure they are only sent over HTTPS.'
                })
            
            # --- FIX ---
            # Different environments/versions provide different cookie objects.
            # requests.cookies.Cookie has a '.httponly' boolean.
            # http.cookiejar.Cookie has a '.rest' dict (where we check for 'HttpOnly').
            # We must check for both attributes safely using hasattr().
            
            is_httponly_missing = False
            
            if hasattr(cookie, 'httponly'):
                # This is likely a requests.cookies.Cookie object
                if not cookie.httponly:
                    is_httponly_missing = True
            elif hasattr(cookie, 'rest'):
                # This is likely a http.cookiejar.Cookie object
                if 'HttpOnly' not in cookie.rest:
                    is_httponly_missing = True
            
            # If is_httponly_missing is still False, either:
            # 1. The flag was present (cookie.httponly was True)
            # 2. The flag was present (cookie.rest['HttpOnly'] existed)
            # 3. We couldn't detect the attribute (unlikely, but safe)
            
            if is_httponly_missing:
            # --- END FIX ---
                results['vulnerabilities'].append({
                    'title': 'Cookie Without HttpOnly Flag', 'severity': 'medium', 'path': path,
                    'description': f'Cookie "{cookie.name}" is missing the "HttpOnly" flag.',
                    'recommendation': 'Add the "HttpOnly" flag to prevent client-side scripts from accessing the cookie.'
                })

    def _check_tls_protocol(self, hostname, protocol_version, version_name, results):
        """Probes for support of a specific insecure TLS protocol."""
        try:
            ctx = ssl.SSLContext(protocol_version)
            ctx.check_hostname = False
            ctx.verify_mode = ssl.CERT_NONE
            with ctx.wrap_socket(socket.socket(), server_hostname=hostname) as s:
                s.settimeout(3)
                s.connect((hostname, 443))
                results['vulnerabilities'].append({
                    'title': f'Insecure Protocol Supported: {version_name}',
                    'severity': 'high', 'path': hostname,
                    'description': f'The server supports the outdated and insecure {version_name} protocol.',
                    'recommendation': f'Disable {version_name} on the server. Only support TLS 1.2 and TLS 1.3.'
                })
        except ssl.SSLError as e:
            if 'unsupported protocol' in str(e) or 'no protocols available' in str(e):
                results['indicators'].append(f"OK: Server does not support {version_name}.")
            else:
                pass 
        except Exception:
            pass 

    def _check_tls_cert(self, cert, hostname, results):
        """Analyzes the TLS certificate for expiry."""
        try:
            expires_dt = datetime.strptime(cert['notAfter'], '%b %d %H:%M:%S %Y %Z')
            if expires_dt < datetime.utcnow():
                results['vulnerabilities'].append({
                    'title': 'Expired TLS Certificate', 'severity': 'high', 'path': hostname,
                    'description': f'The TLS certificate for {hostname} expired on {expires_dt}.',
                    'recommendation': 'Renew and install a new TLS certificate immediately.'
                })
            elif (expires_dt - datetime.utcnow()).days < 30:
                results['vulnerabilities'].append({
                    'title': 'TLS Certificate Expiring Soon', 'severity': 'low', 'path': hostname,
                    'description': f'The TLS certificate for {hostname} will expire in under 30 days ({expires_dt}).',
                    'recommendation': 'Renew the TLS certificate soon to avoid an outage.'
                })
            results['indicators'].append(f"TLS Issuer: {dict(cert['issuer'][0])['organizationName']}")
            results['indicators'].append(f"TLS Subject: {dict(cert['subject'][0])['commonName']}")
        except Exception as e:
            results['indicators'].append(f"Could not parse TLS certificate date: {e}")

    # --- NEW: Aggressive scanning functions ---

    def _check_sensitive_paths(self, base_url, results):
        """Probes for sensitive files and directories using HEAD requests."""
        results['indicators'].append(f"Starting sensitive path check on {base_url}...")
        for path, severity in self.SENSITIVE_PATHS.items():
            full_url = urljoin(base_url, path)
            try:
                r = self.session.head(full_url, timeout=3, allow_redirects=False, verify=False)
                
                # Also log it to endpoints for a full record
                results['endpoints'].append({
                    'path': path, 'method': 'HEAD', 'status_code': r.status_code
                })
                
                if r.status_code == 200:
                    results['vulnerabilities'].append({
                        'title': 'Sensitive File/Directory Found', 'severity': severity, 'path': path,
                        'description': f'An accessible resource was found at {path} (Status: 200).',
                        'recommendation': f'Ensure public access to {path} is intended. If not, restrict access or remove the file.'
                    })
                elif r.status_code == 403:
                    results['vulnerabilities'].append({
                        'title': 'Sensitive Resource May Exist', 'severity': 'low', 'path': path,
                        'description': f'Server returned 403 (Forbidden) for {path}, which implies it exists.',
                        'recommendation': f'Ensure this resource is properly secured, as its existence is confirmed.'
                    })
            except requests.exceptions.RequestException:
                results['endpoints'].append({
                    'path': path, 'method': 'HEAD', 'status_code': None, 'error': 'Timeout or connection error'
                })

    def _check_reflected_xss(self, url, results):
        """Checks for simple reflected XSS."""
        payload = f"secscantest{random.randint(1000, 9999)}"
        test_param = "scanner_test"
        
        try:
            # Add test param to the URL
            parsed = urlparse(url)
            query = parse_qsl(parsed.query)
            query.append((test_param, payload))
            new_query = urlencode(query)
            test_url = parsed._replace(query=new_query).geturl()

            r = self.session.get(test_url, timeout=5, verify=False)
            
            if payload in r.text:
                results['vulnerabilities'].append({
                    'title': 'Potentially Reflected XSS', 'severity': 'medium', 'path': parsed.path,
                    'description': f'A unique string sent in the "{test_param}" parameter was reflected in the HTML response.',
                    'recommendation': 'Validate and escape all user-supplied input before rendering it on the page.'
                })
        except requests.exceptions.RequestException as e:
            results['indicators'].append(f"Reflected XSS check failed: {e}")

    def _check_sqli_error(self, url, results):
        """Checks for error-based SQLi with a single quote."""
        test_param = "id" # A very common parameter
        
        try:
            # Add test param to the URL
            parsed = urlparse(url)
            query = parse_qsl(parsed.query)
            query.append((test_param, "1'")) # Append the '
            new_query = urlencode(query)
            test_url = parsed._replace(query=new_query).geturl()

            r = self.session.get(test_url, timeout=5, verify=False)
            
            # Check for 500-level error
            if 500 <= r.status_code < 600:
                results['vulnerabilities'].append({
                    'title': 'Potential SQL Injection (Error)', 'severity': 'high', 'path': parsed.path,
                    'description': f'Server returned a {r.status_code} error when a single quote was sent in the "{test_param}" parameter.',
                    'recommendation': 'Investigate immediately. Use parameterized queries (prepared statements) to prevent SQLi.'
                })
            # Check for common error messages in the body
            elif any(kw in r.text.lower() for kw in self.SQL_ERROR_KEYWORDS):
                 results['vulnerabilities'].append({
                    'title': 'Potential SQL Injection (Message)', 'severity': 'high', 'path': parsed.path,
                    'description': f'A database error message was found in the response when a single quote was sent.',
                    'recommendation': 'Investigate immediately. Use prepared statements and disable detailed error messages in production.'
                })
        except requests.exceptions.RequestException as e:
            results['indicators'].append(f"SQLi check failed: {e}")

    # --- UPDATED: Main scan function ---
    
    def scan(self, target_url):
        results = {
            "url": target_url,
            "endpoints": [],
            "vulnerabilities": [],
            "indicators": [],
            "summary": {}
        }
        
        try:
            parsed_orig = urlparse(target_url)
            hostname_orig = parsed_orig.hostname
            
            # 1. Check for HTTP -> HTTPS redirect
            if parsed_orig.scheme == 'http':
                self._check_http_redirect(target_url, hostname_orig, results)

            # 2. Make main request
            r = self.session.get(target_url, timeout=10, verify=False)
            
            # 3. Get final URL details
            final_url = r.url
            parsed_final = urlparse(final_url)
            hostname_final = parsed_final.hostname
            path_final = parsed_final.path if parsed_final.path else "/"
            base_url = f"{parsed_final.scheme}://{hostname_final}" # For path checking
            
            results['endpoints'].append({
                'path': path_final, 'method': 'GET', 'status_code': r.status_code,
                'content_type': r.headers.get('Content-Type', '')
            })

            # 4. Analyze basic headers and cookies
            self._check_security_headers(r.headers, path_final, results)
            self._check_cookies(r.cookies, path_final, results)

            # 5. Analyze TLS (if https)
            if parsed_final.scheme == 'https':
                self._check_tls_protocol(hostname_final, ssl.PROTOCOL_TLSv1_1, "TLSv1.1", results)
                self._check_tls_protocol(hostname_final, ssl.PROTOCOL_TLSv1, "TLSv1.0", results)
                try:
                    ctx = ssl.create_default_context()
                    with ctx.wrap_socket(socket.socket(), server_hostname=hostname_final) as s:
                        s.settimeout(5)
                        s.connect((hostname_final, 443))
                        cert = s.getpeercert()
                        results['indicators'].append(f"TLS Version: {s.version()}")
                        self._check_tls_cert(cert, hostname_final, results)
                except Exception as e:
                    results['vulnerabilities'].append({
                        'title': 'TLS Certificate Error', 'severity': 'high', 'path': hostname_final,
                        'description': f'Could not retrieve or validate TLS certificate: {e}',
                        'recommendation': 'Ensure the server is configured with a valid, trusted TLS certificate.'
                    })

            # --- 6. NEW: Run aggressive checks ---
            self._check_sensitive_paths(base_url, results)
            self._check_reflected_xss(final_url, results)
            self._check_sqli_error(final_url, results)

        except requests.exceptions.RequestException as e:
            results['vulnerabilities'].append({
                'title': 'Target Unreachable', 'severity': 'high', 'path': '/',
                'description': f'Failed to fetch {target_url}: {e}',
                'recommendation': 'Ensure the site is accessible and not blocking the scanner.'
            })
            results['endpoints'].append({
                'path': '/', 'method': 'GET', 'status_code': None, 'error': str(e)
            })

        # === SUMMARY ===
        results["summary"] = {
            "total_endpoints_tested": len(results["endpoints"]),
            "reachable_endpoints": sum(
                1 for e in results["endpoints"] if e.get("status_code") and e["status_code"] < 500
            ),
            "vulnerability_count": len(results["vulnerabilities"]),
        }
        return results

if __name__ == '__main__':
    p = argparse.ArgumentParser(description="Advanced scanner for headers, TLS, and active vulnerability probing.")
    p.add_argument('url', help="Target URL (e.g., https://example.com)")
    args = p.parse_args()
    
    if not args.url.startswith('http://') and not args.url.startswith('https://'):
        print(f"Invalid URL: '{args.url}'. Please include http:// or https://", file=sys.stderr)
        sys.exit(1)
        
    s = BasicScanner()
    print(json.dumps(s.scan(args.url), indent=2))

