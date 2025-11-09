from .port_scanner import PortScanner
from .ssl_checker import SSLChecker
from .header_analyzer import HeaderAnalyzer
from .vulnerability_scanner import VulnerabilityScanner
from .waf_detector import WAFDetector
from .xss_scanner import XSSScanner
from .sql_injection_scanner import SQLInjectionScanner
from .tech_stack_detector import TechStackDetector

class DetailedScanner:
    def scan(self, target_url):
        try:
            results = {
                'url': target_url,
                'scans': {},
                'vulnerabilities': [],
                'summary': {
                    'total_vulnerabilities': 0,
                    'critical': 0,
                    'high': 0,
                    'medium': 0,
                    'low': 0,
                    'info': 0
                }
            }

            scanners = [
                ('headers', HeaderAnalyzer()),
                ('ssl', SSLChecker()),
                ('vulnerability', VulnerabilityScanner()),
                ('waf', WAFDetector()),
                ('xss', XSSScanner()),
                ('sql_injection', SQLInjectionScanner()),
                ('tech_stack', TechStackDetector()),
                ('ports', PortScanner())
            ]

            for name, scanner in scanners:
                try:
                    scan_result = scanner.scan(target_url)
                    results['scans'][name] = scan_result

                    if 'vulnerabilities' in scan_result:
                        for vuln in scan_result['vulnerabilities']:
                            severity = vuln.get('severity', 'info')
                            results['vulnerabilities'].append({
                                **vuln,
                                'scan_type': name
                            })
                            results['summary']['total_vulnerabilities'] += 1
                            results['summary'][severity] += 1
                except Exception as e:
                    results['scans'][name] = {'error': str(e)}

            return results

        except Exception as e:
            return {
                'error': str(e),
                'vulnerabilities': [],
                'scans': {}
            }
