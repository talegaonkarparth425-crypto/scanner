import requests
import json, argparse
from urllib.parse import urljoin
import contextlib

# Suppress insecure request warnings (e.g., for self-signed certs)
requests.packages.urllib3.disable_warnings(requests.packages.urllib3.exceptions.InsecureRequestWarning)

class APIScanner:
    # Greatly expanded list
    COMMON_API_PATHS = [
        # Common roots & versions
        '/api/', '/api/v1/', '/api/v2/', '/api/v3/',
        '/v1/', '/v2/', '/v3/', '/rest/', '/json/',
        # Common health/status checks
        '/health', '/status', '/healthz', '/live', '/ready',
        '/health_check', '/api/health', '/api/status',
        # Common auth paths
        '/auth/', '/oauth/', '/token', '/api/auth/', '/api/token/',
        '/login', '/api/login',
        # Common resources
        '/users', '/api/users', '/api/v1/users',
        '/products', '/api/products', '/api/v1/products',
        '/accounts', '/api/accounts', '/api/v1/accounts',
        # Other common tech
        '/graphql', '/graph', '/swagger.json', '/swagger/v1/swagger.json',
        '/openapi.json', '/.well-known/openid-configuration'
    ]

    def __init__(self):
        self.headers = {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
        }
        self.test_origin = 'https://evil-domain.com'

    def _check_verbose_errors(self, base_url, results):
        """
        Tests a non-existent endpoint to check for verbose error messages.
        """
        # A path that is very unlikely to exist
        test_path = '/api/nonexistent-endpoint-12345-abcdef'
        full_url = urljoin(base_url, test_path)
        
        try:
            r = requests.get(full_url, headers=self.headers, timeout=5, verify=False)
            
            # Check for 4xx/5xx errors that leak info
            if 400 <= r.status_code < 600:
                content_type = r.headers.get('Content-Type', '')
                
                # Check for JSON error responses
                if 'application/json' in content_type:
                    try:
                        error_json = r.json()
                        error_str = json.dumps(error_json).lower()
                        keywords = ['stacktrace', 'exception', 'stack_trace', 'debug', 'error_message']
                        
                        if any(kw in error_str for kw in keywords):
                            results['vulnerabilities'].append({
                                'title': 'Verbose JSON Error Message',
                                'severity': 'high',
                                'path': test_path,
                                'description': f'Endpoint {test_path} returned a verbose JSON error, potentially leaking stack traces or internal paths.',
                                'recommendation': 'Configure the API to return generic, non-detailed error messages in production.'
                            })
                    except json.JSONDecodeError:
                        pass # Not valid JSON
                        
                # Check for HTML error pages with debug info
                elif 'text/html' in content_type:
                    error_str = r.text.lower()
                    keywords = ['debug information', 'stack trace', 'exception details']
                    if any(kw in error_str for kw in error_str):
                         results['vulnerabilities'].append({
                            'title': 'Verbose HTML Error Message',
                            'severity': 'medium',
                            'path': test_path,
                            'description': f'Endpoint {test_path} returned an HTML error page with potential debug information.',
                            'recommendation': 'Configure the server to show generic, static error pages in production.'
                        })

        except requests.exceptions.RequestException as e:
            results['indicators'].append(f"Verbose error check failed: {e}")

    def _check_common_headers(self, base_url, results):
        """
        Checks the base URL ONCE for common information-leaking headers
        that are typically set server-wide.
        """
        try:
            r = requests.head(base_url, timeout=6, headers=self.headers, allow_redirects=True, verify=False)
            
            # === Info Leakage Checks (Moved Here) ===
            if 'Server' in r.headers:
                results['vulnerabilities'].append({
                    'title': 'Server Header Information Leak', 'severity': 'info', 'path': base_url,
                    'description': f'Server header discloses: {r.headers["Server"]}',
                    'recommendation': 'Remove or obscure Server header.'
                })
            if 'X-Powered-By' in r.headers:
                results['vulnerabilities'].append({
                    'title': 'X-Powered-By Header Information Leak', 'severity': 'info', 'path': base_url,
                    'description': f'X-Powered-By reveals: {r.headers["X-Powered-By"]}',
                    'recommendation': 'Remove X-Powered-By header.'
                })
            if 'X-AspNet-Version' in r.headers:
                results['vulnerabilities'].append({
                    'title': 'X-AspNet-Version Header Information Leak', 'severity': 'info', 'path': base_url,
                    'description': f'X-AspNet-Version reveals: {r.headers["X-AspNet-Version"]}',
                    'recommendation': 'Remove X-AspNet-Version header.'
                })
        except requests.exceptions.RequestException as e:
            results['indicators'].append(f"Common header check failed: {e}")

    def scan(self, target_url):
        results = {
            'url': target_url,
            'endpoints': [],
            'vulnerabilities': [],
            'indicators': []
        }
        
        # --- Perform server-wide checks ONCE ---
        with contextlib.suppress(Exception):
            self._check_verbose_errors(target_url, results)
        
        with contextlib.suppress(Exception):
            # This is the new method call to check headers only once
            self._check_common_headers(target_url, results)
        # ---
        
        # Add our test origin to the headers for path-specific checks
        scan_headers = self.headers.copy()
        scan_headers['Origin'] = self.test_origin

        for path in self.COMMON_API_PATHS:
            full_url = urljoin(target_url, path)
            endpoint_info = {'path': path}

            try:
                # Use HEAD request first: it's lighter and gets headers
                r = requests.head(full_url, timeout=6, headers=scan_headers, allow_redirects=True, verify=False)
                status = r.status_code
                cors = r.headers.get('Access-Control-Allow-Origin')

                endpoint_info.update({
                    'status_code': status,
                    'cors': cors or 'N/A',
                    'method': 'HEAD'
                })
                
                results['indicators'].append(f"HEAD {path} → {status} (CORS: {cors or 'None'})")

                # === CORS misconfiguration checks (Strengthened) ===
                if cors == '*':
                    results['vulnerabilities'].append({
                        'title': 'Wildcard CORS Policy',
                        'severity': 'high',
                        'path': path,
                        'description': f'CORS is misconfigured on {path} with a wildcard (*). Any origin can access this API.',
                        'recommendation': 'Restrict Access-Control-Allow-Origin to specific trusted domains.'
                    })
                elif cors == self.test_origin:
                    results['vulnerabilities'].append({
                        'title': 'Reflected Origin CORS Policy',
                        'severity': 'high',
                        'path': path,
                        'description': f'CORS is misconfigured on {path}. It reflects any Origin header, allowing any site to access it.',
                        'recommendation': 'Use a strict whitelist for Access-Control-Allow-Origin, do not reflect the Origin header.'
                    })

                # === Info Leakage Checks were REMOVED from here ===
                
                # === Authentication & Content Checks (Strengthened) ===
                if status < 400: # Successful (2xx or 3xx)
                    # Now do a GET to check content
                    try:
                        r_get = requests.get(full_url, timeout=6, headers=self.headers, allow_redirects=True, verify=False)
                        content_type = r_get.headers.get('Content-Type', '')

                        # Flag as potentially unauthenticated
                        results['vulnerabilities'].append({
                            'title': 'Potentially Unauthenticated API Endpoint',
                            'severity': 'medium',
                            'path': path,
                            'description': f'Endpoint {path} is accessible without authentication (Status: {r_get.status_code}).',
                            'recommendation': 'Ensure this endpoint is intended to be public. If not, restrict access with authentication.'
                        })

                        # Check if an API endpoint returns HTML (e.g., a login page)
                        if 'text/html' in content_type:
                            results['vulnerabilities'].append({
                                'title': 'Incorrect Content-Type',
                                'severity': 'low',
                                'path': path,
                                'description': f'API endpoint {path} returned text/html. This might be a login page or an error.',
                                'recommendation': 'API endpoints should typically return application/json, application/xml, or a 4xx/5xx status.'
                            })
                    except requests.exceptions.RequestException as get_e:
                        results['indicators'].append(f"GET {path} → Error: {get_e}")

                elif status in [401, 403]:
                    # This is good! It means the endpoint is secured.
                    results['indicators'].append(f"INFO: Endpoint {path} is properly secured (Status: {status}).")
                
                results['endpoints'].append(endpoint_info)

            except requests.exceptions.RequestException as e:
                # Handle connection errors, timeouts, etc.
                endpoint_info['error'] = str(e)
                results['endpoints'].append(endpoint_info)
                # Don't log this to main indicators, it's too noisy
                # results['indicators'].append(f"HEAD {path} → Error: {str(e)}")


        # === Summary Section ===
        results['summary'] = {
            'total_endpoints_tested': len(self.COMMON_API_PATHS),
            'reachable_endpoints': sum(1 for ep in results['endpoints'] if 'status_code' in ep and ep['status_code'] < 500),
            'vulnerability_count': len(results['vulnerabilities'])
        }

        return results


if __name__ == '__main__':
    p = argparse.ArgumentParser(description="Scan a base URL for common API paths and check for misconfigurations.")
    p.add_argument('url', help="The target base URL to scan (e.g., https://example.com)")
    args = p.parse_args()
    
    if not args.url.startswith('http://') and not args.url.startswith('https://'):
        print(f"Invalid URL: '{args.url}'. Please include http:// or https://")
    else:
        scanner = APIScanner()
        # Fixed the print statement below (removed the 'and fix this...')
        print(json.dumps(scanner.scan(args.url), indent=2))