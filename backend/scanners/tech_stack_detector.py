import requests
from bs4 import BeautifulSoup
import re
from collections import defaultdict

# Set a generous timeout to handle slow servers. If 40s fails, the server is likely unreachable.
SCAN_TIMEOUT = 40

class TechStackDetector:
    
    # Define category emojis for aesthetic appeal in the report
    CATEGORY_EMOJIS = {
        'JavaScript Frameworks': '🌐',
        'JavaScript Libraries': '📚',
        'Backend Frameworks': '🖥️',
        'Web Servers': '☁️',
        'CMS': '🧱',
        'Analytics & Tracking': '📈',
        'CDN & Hosting': '🚀',
        'Programming Languages': '⚙️'
    }

    def scan(self, target_url):
        try:
            results = {
                'url': target_url,
                'technologies': [],
                'vulnerabilities': [],
                'summary': {},
                'detailed_analysis': {}
            }

            # Using SCAN_TIMEOUT constant (40 seconds) and skipping SSL verification
            # If this request times out, it's highly likely the server is unresponsive.
            response = requests.get(target_url, timeout=SCAN_TIMEOUT, verify=False)
            
            headers = response.headers
            content = response.text
            soup = BeautifulSoup(content, 'html.parser')

            tech_database = {
                'CMS': {
                    'WordPress': {
                        'patterns': [r'wp-content', r'wp-includes', r'wordpress', r'/wp-json/', r'wp-login\.php', r'wp-admin', r'xmlrpc\.php'],
                        'headers': ['X-Powered-By: WordPress'],
                        'description': 'WordPress is the most popular CMS, powering 40%+ of websites',
                        'version_pattern': r'wp-includes/.*?ver=([\d.]+)|WordPress\s+([\d.]+)',
                        'security_notes': 'Keep core, themes, and plugins updated regularly. Disable XML-RPC if not needed.',
                        'risk_level': 'high',
                        'cve_risk': True
                    },
                    'Drupal': {
                        'patterns': [r'drupal', r'sites/default', r'/core/misc/drupal', r'/sites/all/modules/', r'/profiles/', r'drupal-cache'],
                        'headers': ['X-Drupal-Cache', 'X-Generator: Drupal', 'x-drupal-cache'],
                        'description': 'Drupal is a powerful open-source CMS used by enterprises',
                        'version_pattern': r'Drupal\s+([\d.]+)',
                        'security_notes': 'Apply security updates promptly, use Security Review module',
                        'risk_level': 'medium',
                        'cve_risk': True
                    },
                    'Joomla': {
                        'patterns': [r'joomla', r'com_content', r'/components/com_'],
                        'headers': [],
                        'description': 'Joomla is a flexible CMS for building complex websites',
                        'version_pattern': r'Joomla!\s+([\d.]+)',
                        'security_notes': 'Enable 2FA, use strong passwords, keep extensions updated'
                    },
                    'Shopify': {
                        'patterns': [r'cdn\.shopify\.com', r'shopify', r'/cart/add'],
                        'headers': ['X-ShopId', 'X-Shopify-Stage'],
                        'description': 'Shopify is a leading e-commerce platform',
                        'version_pattern': None,
                        'security_notes': 'Managed hosting with built-in security'
                    },
                    'Wix': {
                        'patterns': [r'wix\.com', r'wixsite\.com'],
                        'headers': [],
                        'description': 'Wix is a website builder with drag-and-drop features',
                        'version_pattern': None,
                        'security_notes': 'Managed platform with automatic updates'
                    }
                },
                'JavaScript Frameworks': {
                    'React': {
                        'patterns': [r'react', r'__react', r'_reactRootContainer', r'data-reactroot'],
                        'headers': [],
                        'description': 'React is a popular JavaScript library for building UIs',
                        'version_pattern': r'react@([\d.]+)',
                        'security_notes': 'Use latest version, sanitize user input, implement CSP'
                    },
                    'Vue.js': {
                        'patterns': [r'vue', r'v-if', r'v-for', r'v-bind', r'__vue__'],
                        'headers': [],
                        'description': 'Vue.js is a progressive JavaScript framework',
                        'version_pattern': r'vue@([\d.]+)',
                        'security_notes': 'Keep dependencies updated, use v-html carefully'
                    },
                    'Angular': {
                        'patterns': [r'ng-', r'angular', r'ng-version', r'_ngcontent'],
                        'headers': [],
                        'description': 'Angular is a comprehensive TypeScript framework by Google',
                        'version_pattern': r'@angular/core@([\d.]+)',
                        'security_notes': 'Use Angular security APIs, sanitize templates'
                    },
                    'Next.js': {
                        'patterns': [r'_next', r'__NEXT_DATA__'],
                        'headers': ['x-powered-by: Next.js'],
                        'description': 'Next.js is a React framework for production',
                        'version_pattern': r'next@([\d.]+)',
                        'security_notes': 'Configure security headers, validate API routes'
                    },
                    'Svelte': {
                        'patterns': [r'svelte', r'_app/immutable'],
                        'headers': [],
                        'description': 'Svelte is a compile-time JavaScript framework',
                        'version_pattern': r'svelte@([\d.]+)',
                        'security_notes': 'Standard web security practices apply'
                    }
                },
                'JavaScript Libraries': {
                    'jQuery': {
                        'patterns': [r'jquery', r'jQuery'],
                        'headers': [],
                        'description': 'jQuery simplifies HTML DOM manipulation',
                        'version_pattern': r'jquery[/-]([\d.]+)',
                        'security_notes': 'Update to 3.x+, avoid using .html() with user input'
                    },
                    'Bootstrap': {
                        'patterns': [r'bootstrap', r'btn-primary', r'container'],
                        'headers': [],
                        'description': 'Bootstrap is a popular CSS framework',
                        'version_pattern': r'bootstrap@([\d.]+)',
                        'security_notes': 'No major security concerns, keep updated'
                    },
                    'Lodash': {
                        'patterns': [r'lodash'],
                        'headers': [],
                        'description': 'Lodash provides utility functions for JavaScript',
                        'version_pattern': r'lodash@([\d.]+)',
                        'security_notes': 'Update to latest to avoid prototype pollution'
                    }
                },
                'Backend Frameworks': {
                    'Django': {
                        'patterns': [r'csrfmiddlewaretoken', r'django'],
                        'headers': [],
                        'description': 'Django is a high-level Python web framework',
                        'version_pattern': None,
                        'security_notes': 'Built-in security features, keep updated'
                    },
                    'Flask': {
                        'patterns': [r'flask'],
                        'headers': [],
                        'description': 'Flask is a lightweight Python web framework',
                        'version_pattern': None,
                        'security_notes': 'Add security extensions, validate input'
                    },
                    'Express': {
                        'patterns': [r'express'],
                        'headers': ['X-Powered-By: Express'],
                        'description': 'Express is a minimal Node.js web framework',
                        'version_pattern': None,
                        'security_notes': 'Use Helmet.js, implement rate limiting'
                    },
                    'Laravel': {
                        'patterns': [r'laravel', r'XSRF-TOKEN'],
                        'headers': ['X-Powered-By: PHP'],
                        'description': 'Laravel is a PHP framework with elegant syntax',
                        'version_pattern': None,
                        'security_notes': 'Use CSRF protection, validate all inputs'
                    },
                    'Ruby on Rails': {
                        'patterns': [r'rails', r'authenticity_token'],
                        'headers': [],
                        'description': 'Rails is a web application framework for Ruby',
                        'version_pattern': None,
                        'security_notes': 'Keep gems updated, use strong parameters'
                    },
                    'ASP.NET': {
                        'patterns': [r'aspnet', r'__VIEWSTATE', r'__EVENTVALIDATION'],
                        'headers': ['X-AspNet-Version', 'X-Powered-By: ASP.NET'],
                        'description': 'ASP.NET is Microsoft\'s web application framework',
                        'version_pattern': None,
                        'security_notes': 'Remove version headers, use Anti-Forgery tokens'
                    }
                },
                'Web Servers': {
                    'Nginx': {
                        'patterns': [],
                        'headers': ['Server: nginx'],
                        'description': 'Nginx is a high-performance web server',
                        'version_pattern': r'nginx/([\d.]+)',
                        'security_notes': 'Hide version, configure security headers'
                    },
                    'Apache': {
                        'patterns': [],
                        'headers': ['Server: Apache'],
                        'description': 'Apache HTTP Server is widely used',
                        'version_pattern': r'Apache/([\d.]+)',
                        'security_notes': 'Disable directory listing, hide version'
                    },
                    'Microsoft-IIS': {
                        'patterns': [],
                        'headers': ['Server: Microsoft-IIS'],
                        'description': 'IIS is Microsoft\'s web server',
                        'version_pattern': r'Microsoft-IIS/([\d.]+)',
                        'security_notes': 'Keep Windows updated, use URL Rewrite for headers'
                    }
                },
                'Analytics & Tracking': {
                    'Google Analytics': {
                        'patterns': [r'google-analytics', r'gtag', r'ga\.js', r'analytics\.js'],
                        'headers': [],
                        'description': 'Google Analytics tracks website traffic',
                        'version_pattern': None,
                        'security_notes': 'Anonymize IPs, respect privacy regulations'
                    },
                    'Google Tag Manager': {
                        'patterns': [r'googletagmanager', r'gtm\.js'],
                        'headers': [],
                        'description': 'GTM manages marketing and analytics tags',
                        'version_pattern': None,
                        'security_notes': 'Limit container permissions, audit tags regularly'
                    },
                    'Facebook Pixel': {
                        'patterns': [r'facebook\.com/tr', r'fbq\('],
                        'headers': [],
                        'description': 'Facebook Pixel tracks conversions',
                        'version_pattern': None,
                        'security_notes': 'Review data sharing settings'
                    }
                },
                'CDN & Hosting': {
                    'Cloudflare': {
                        'patterns': [r'cloudflare'],
                        'headers': ['CF-RAY', 'Server: cloudflare'],
                        'description': 'Cloudflare provides CDN and DDoS protection',
                        'version_pattern': None,
                        'security_notes': 'Configure WAF rules, enable bot fight mode'
                    },
                    'AWS': {
                        'patterns': [r'amazonaws\.com', r'cloudfront'],
                        'headers': ['X-Amz-Cf-Id', 'X-Amz-Request-Id'],
                        'description': 'Amazon Web Services cloud platform',
                        'version_pattern': None,
                        'security_notes': 'Use IAM properly, enable CloudTrail'
                    },
                    'Vercel': {
                        'patterns': [r'vercel'],
                        'headers': ['x-vercel-id'],
                        'description': 'Vercel is a frontend cloud platform',
                        'version_pattern': None,
                        'security_notes': 'Set security headers, use environment variables'
                    }
                },
                'Programming Languages': {
                    'PHP': {
                        'patterns': [r'\.php'],
                        'headers': ['X-Powered-By: PHP'],
                        'description': 'PHP is a server-side scripting language',
                        'version_pattern': r'PHP/([\d.]+)',
                        'security_notes': 'Update to 8.x+, disable dangerous functions'
                    },
                    'Node.js': {
                        'patterns': [r'node'],
                        'headers': [],
                        'description': 'Node.js is a JavaScript runtime',
                        'version_pattern': None,
                        'security_notes': 'Update regularly, use npm audit'
                    }
                }
            }

            for category, technologies in tech_database.items():
                for tech_name, tech_info in technologies.items():
                    detected = False
                    version = None
                    confidence = 'high'
                    detection_method = []

                    for pattern in tech_info['patterns']:
                        if re.search(pattern, content, re.IGNORECASE):
                            detected = True
                            if tech_info['version_pattern']:
                                version_match = re.search(tech_info['version_pattern'], content, re.IGNORECASE)
                                if version_match:
                                    version = version_match.group(1) if version_match.group(1) else version_match.group(2) if version_match.lastindex >= 2 else None
                            detection_method.append('content_pattern')
                            break

                    for header_pattern in tech_info['headers']:
                        for header_key, header_value in headers.items():
                            if header_pattern.lower() in f"{header_key}: {header_value}".lower():
                                detected = True
                                if tech_info['version_pattern']:
                                    version_match = re.search(tech_info['version_pattern'], f"{header_key}: {header_value}", re.IGNORECASE)
                                    if version_match:
                                        version = version_match.group(1)
                                confidence = 'very_high'
                                detection_method.append('header_detection')
                                break

                    if detected:
                        risk_level = tech_info.get('risk_level', 'medium')
                        cve_risk = tech_info.get('cve_risk', False)

                        tech_entry = {
                            'name': tech_name,
                            'category': category,
                            'version': version,
                            'description': tech_info['description'],
                            'security_notes': tech_info['security_notes'],
                            'confidence': confidence,
                            'detected_via': detection_method,
                            'risk_level': risk_level,
                            'cve_risk': cve_risk,
                            'outdated': self._is_outdated_version(tech_name, version) if version else None
                        }
                        results['technologies'].append(tech_entry)

                        if cve_risk and version:
                            results['vulnerabilities'].append({
                                'title': f'Known CVE Risk: {tech_name} {version}',
                                'severity': 'high' if risk_level == 'high' else 'medium',
                                'description': f'{tech_name} version {version} may have known vulnerabilities. Check CVE databases for specific issues.',
                                'recommendation': f'Upgrade {tech_name} to the latest stable version and regularly apply security updates',
                                'cvss_score': 7.5 if risk_level == 'high' else 5.3,
                                'cwe': ['CWE-16: Configuration Related Vulnerability']
                            })

            if 'Server' in headers:
                server = headers['Server']
                results['detailed_analysis']['web_server'] = {
                    'server': server,
                    'recommendation': 'Remove or obfuscate Server header to prevent information disclosure'
                }

            if 'X-Powered-By' in headers:
                powered_by = headers['X-Powered-By']
                results['detailed_analysis']['technology_disclosure'] = {
                    'header': f'X-Powered-By: {powered_by}',
                    'recommendation': 'Remove X-Powered-By header to reduce attack surface'
                }

            meta_generator = soup.find('meta', attrs={'name': 'generator'})
            if meta_generator:
                generator = meta_generator.get('content', '')
                results['detailed_analysis']['meta_generator'] = {
                    'content': generator,
                    'recommendation': 'Remove generator meta tag'
                }

            results['summary'] = {
                'total_technologies': len(results['technologies']),
                'categories_detected': len(set(t['category'] for t in results['technologies'])),
                'cms_detected': any(t['category'] == 'CMS' for t in results['technologies']),
                'frameworks_detected': any('Framework' in t['category'] for t in results['technologies']),
                'server_identified': 'Server' in headers
            }

            if len(results['technologies']) > 0:
                # --- ENHANCED LOGIC FOR DETAILED MARKDOWN REPORT (Table Format) ---
                
                # Group technologies by category
                categorized_techs = defaultdict(list)
                for tech in results['technologies']:
                    categorized_techs[tech['category']].append(tech)

                detailed_lines = []
                # Main Title
                detailed_lines.append("## ✨ Detected Technology Stack Summary") 
                
                # Build the detailed report, table by table
                for category, techs in categorized_techs.items():
                    # H3 Category Header
                    emoji = self.CATEGORY_EMOJIS.get(category, '🛠️')
                    detailed_lines.append(f"\n### {emoji} {category}:")
                    detailed_lines.append("---") 
                    
                    # Markdown Table Headers
                    detailed_lines.append("| Technology | Version | Security Status / Notes |")
                    detailed_lines.append("| :--- | :---: | :--- |") 

                    # Markdown Table Rows
                    for tech in techs:
                        tech_name = f"**{tech['name']}**"
                        version_display = f"v{tech['version']}" if tech['version'] else "N/A"
                        
                        security_status = []
                        if tech.get('outdated'):
                            security_status.append("🚨 **OUTDATED**")
                        if tech.get('cve_risk'):
                            security_status.append("⚠️ **CVE RISK**")
                            
                        # Combine status with security notes for the last column
                        status_text = " ".join(security_status)
                        if tech['security_notes']:
                            if status_text:
                                status_text += " - "
                            status_text += f"**Note**: {tech['security_notes']}"
                            
                        if not status_text:
                            status_text = "-"
                             
                        detailed_lines.append(f"| {tech_name} | {version_display} | {status_text} |")

                detailed_description = "\n".join(detailed_lines)
                
                results['vulnerabilities'].append({
                    'title': 'Comprehensive Technology Stack Report',
                    'severity': 'info',
                    # This description holds the Markdown formatted report
                    'description': detailed_description,
                    'recommendation': 'Thoroughly review the security notes for all detected components and prioritize updates for OUTDATED or CVE RISK items.'
                })
                # --- END OF ENHANCED LOGIC ---

            for tech in results['technologies']:
                if 'WordPress' in tech['name'] or 'Drupal' in tech['name'] or 'Joomla' in tech['name']:
                    results['vulnerabilities'].append({
                        'title': f'{tech["name"]} CMS Detected',
                        'severity': 'low',
                        'description': tech['description'],
                        'recommendation': tech['security_notes']
                    })
                    break

            return results

        except Exception as e:
            # Check for specific network errors (Timeout, Connection Error, SSL Error)
            error_message = str(e)
            
            # --- UPDATED RECOMMENDATION FOR PERSISTENT TIMEOUTS ---
            if "Read timed out" in error_message or "Max retries exceeded" in error_message:
                recommendation = f'The scan failed due to a severe network timeout ({SCAN_TIMEOUT} seconds). This suggests the server is either offline, under maintenance, or blocking access. Retrying will likely fail. You should check the site status manually.'
            elif "SSLCertVerificationError" in error_message:
                recommendation = 'The scan failed due to an SSL certificate verification issue. We have added `verify=False` to the request, but for some complex SSL issues, the request may still fail. Try running the scan again.'
            else:
                recommendation = 'Retry the scan'

            return {
                'error': error_message,
                'technologies': [],
                'vulnerabilities': [{
                    'title': 'Tech Stack Detection Error',
                    'severity': 'medium',
                    'description': f'Failed to analyze technology stack: {error_message}',
                    'recommendation': recommendation
                }]
            }

    def _is_outdated_version(self, tech_name, version):
        if not version:
            return None

        try:
            version_parts = [int(x) for x in version.split('.')[:3]]
        except:
            return False

        outdated_versions = {
            'WordPress': [(5, 0), (5, 1), (5, 2), (5, 3), (5, 4), (5, 5), (5, 6), (5, 7)],
            'PHP': [(5,), (7, 0), (7, 1), (7, 2), (7, 3)],
            'jQuery': [(1,), (2,)],
            'Bootstrap': [(3,), (4, 0)],
        }

        if tech_name in outdated_versions:
            for outdated in outdated_versions[tech_name]:
                if len(version_parts) >= len(outdated):
                    if tuple(version_parts[:len(outdated)]) <= outdated:
                        return True

        return False