import json
import argparse
from tech_stack_detector import TechStackDetector
import requests

class WebAppScanner:
    def __init__(self):
        self.tech_detector = TechStackDetector()

    def run(self, target_url):
        report = {
            'url': target_url,
            'summary': {},
            'checks': [],
            'vulnerabilities': []
        }

        # 1) Tech stack detection
        tech_res = self.tech_detector.scan(target_url)
        report['tech'] = tech_res

        # 2) Basic header security checks
        try:
            r = requests.get(target_url, timeout=10)
            headers = r.headers
            # Security header checks (simple)
            for hdr in ['Content-Security-Policy', 'X-Frame-Options', 'Strict-Transport-Security', 'X-Content-Type-Options', 'Referrer-Policy']:
                report['checks'].append({
                    'header': hdr,
                    'present': hdr in headers,
                    'value': headers.get(hdr)
                })
                if hdr not in headers:
                    report['vulnerabilities'].append({
                        'title': f'Missing {hdr} header',
                        'severity': 'medium' if hdr == 'Strict-Transport-Security' else 'low',
                        'description': f'{hdr} is not set. This header helps mitigate important web attacks.',
                        'recommendation': f'Add {hdr} with secure value according to your app needs.'
                    })
        except Exception as e:
            report['error'] = str(e)

        # 3) Sitemap / robots discovery (passive)
        try:
            robots = requests.get(target_url.rstrip('/') + '/robots.txt', timeout=6)
            report['robots'] = robots.text if robots.ok else ''
        except Exception:
            report['robots'] = ''

        # 4) Aggregate summary
        report['summary'] = {
            'vulnerability_count': len(report['vulnerabilities']) + len(tech_res.get('vulnerabilities', []))
        }
        return report

if __name__ == '__main__':
    p = argparse.ArgumentParser()
    p.add_argument('url')
    args = p.parse_args()
    scanner = WebAppScanner()
    res = scanner.run(args.url)
    print(json.dumps(res, indent=2))
