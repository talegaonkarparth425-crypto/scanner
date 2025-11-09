import os
import shutil
import time
import shlex
import subprocess
import requests
from bs4 import BeautifulSoup
from urllib.parse import urljoin

class SQLInjectionScanner:
    # Tunables / Defaults
    SQLMAP_TIMEOUT = int(os.getenv("SQLMAP_TIMEOUT", "120"))  # seconds per sqlmap invocation
    SQLMAP_THREADS = int(os.getenv("SQLMAP_THREADS", "10"))
    ENABLE_SQLMAP = os.getenv("ENABLE_SQLMAP", "1") == "1"
    AGGRESSIVE = os.getenv("AGGRESSIVE_SQL_SCAN", "1") == "1"  # if True, use higher level/risk and extra payloads

    def scan(self, target_url):
        """
        Aggressive SQL injection scanner:
          - Keeps original lightweight checks (payloads + error signatures),
          - Optionally runs sqlmap per-vector using aggressive options when AGGRESSIVE=True.
        WARNING: Highly intrusive. Use only on authorized targets.
        """
        try:
            results = {
                'url': target_url,
                'vulnerabilities': [],
                'tested_vectors': [],
                'summary': {}
            }

            # Base payloads (kept small) + aggressive payloads appended when AGGRESSIVE=True
            base_payloads = [
                "' OR '1'='1",
                "1' OR '1'='1",
                "admin' --",
                "' OR 1=1--",
                "1 OR 1=1",
                "' UNION SELECT NULL--"
            ]

            aggressive_extra_payloads = [
                # union-based
                "' UNION SELECT NULL,NULL--",
                "' UNION SELECT NULL,NULL,NULL--",
                # boolean-based / blind
                "' AND (SELECT 1 FROM (SELECT COUNT(*),CONCAT((SELECT (ELT(1=1,1))),FLOOR(RAND(0)*2))x FROM information_schema.tables GROUP BY x)a)--",
                # time-based (MySQL / generic)
                "'; SELECT SLEEP(5); --",
                "' OR SLEEP(5)--",
                # SQL Server-ish (may not apply everywhere)
                "'; WAITFOR DELAY '0:0:5'--",
                # Generic payload likely to trigger DB errors
                "'; DROP TABLE --",
            ]

            sql_payloads = list(base_payloads)
            if self.AGGRESSIVE:
                # append aggressive variants (but keep a reasonable total)
                sql_payloads += aggressive_extra_payloads

            # Error signatures to look for in responses
            error_signatures = [
                'sql syntax',
                'mysql',
                'mysqli',
                'postgresql',
                'ora-',
                'sqlite',
                'syntax error',
                'database error',
                'warning: mysql',
                'you have an error in your sql syntax',
                'unclosed quotation mark after the character string',
                'mysql_fetch',
                'odbc sql server'
            ]

            # --- First-pass: lightweight checks (forms + common URL params) ---
            try:
                resp = requests.get(target_url, timeout=10, allow_redirects=True)
                page_content = resp.content
            except Exception as e:
                # If initial fetch fails, return an error result but continue gracefully
                return {
                    'error': f'Initial GET failed: {str(e)}',
                    'vulnerabilities': [{
                        'title': 'SQL Injection Scan Failed (initial fetch)',
                        'severity': 'info',
                        'description': str(e),
                        'recommendation': 'Check target URL and connectivity'
                    }]
                }

            soup = BeautifulSoup(page_content, 'html.parser')
            forms = soup.find_all('form')
            vulnerable_count = 0

            # scan form inputs
            for form in forms:
                action = form.get('action', '')
                method = form.get('method', 'GET').upper()
                form_url = urljoin(target_url, action) if action else target_url

                inputs = form.find_all('input')
                for input_tag in inputs:
                    input_name = input_tag.get('name', '')
                    input_type = input_tag.get('type', 'text')

                    if not input_name or input_type in ['submit', 'button', 'image']:
                        continue

                    # try several payloads (limit to reasonable number to avoid too many requests)
                    for payload in sql_payloads[:10]:  # cap to first 10 payloads
                        try:
                            if method == 'GET':
                                test_resp = requests.get(form_url, params={input_name: payload}, timeout=10)
                            else:
                                test_resp = requests.post(form_url, data={input_name: payload}, timeout=10)

                            results['tested_vectors'].append({
                                'type': 'form_input',
                                'form_action': form_url,
                                'input': input_name,
                                'payload': payload,
                                'method': method,
                                'timestamp': time.time()
                            })

                            response_text = (test_resp.text or "").lower()
                            for sig in error_signatures:
                                if sig in response_text:
                                    vulnerable_count += 1
                                    findings = {
                                        'title': f'Potential SQL Injection in {input_name}',
                                        'severity': 'critical',
                                        'description': f'Database error detected with payload: {payload}',
                                        'recommendation': 'Use parameterized queries and input validation',
                                        'error_signature': sig,
                                        'payload': payload,
                                        'evidence': sig,
                                        'source': 'basic_scanner'
                                    }
                                    results['vulnerabilities'].append(findings)
                                    break
                        except Exception:
                            # continue to next payload/vector; aggressive scanning is noisy
                            pass

            # scan common URL params
            url_params = ['id', 'page', 'category', 'product', 'user', 'search']
            for param in url_params:
                for payload in sql_payloads[:10]:
                    try:
                        test_resp = requests.get(target_url, params={param: payload}, timeout=10)
                        results['tested_vectors'].append({
                            'type': 'url_param',
                            'parameter': param,
                            'payload': payload,
                            'method': 'GET',
                            'timestamp': time.time()
                        })
                        response_text = (test_resp.text or "").lower()
                        for sig in error_signatures:
                            if sig in response_text:
                                vulnerable_count += 1
                                results['vulnerabilities'].append({
                                    'title': f'Potential SQL Injection in URL Parameter: {param}',
                                    'severity': 'critical',
                                    'description': f'Database error exposed via parameter {param}',
                                    'recommendation': 'Implement parameterized queries and proper error handling',
                                    'error_signature': sig,
                                    'payload': payload,
                                    'evidence': sig,
                                    'source': 'basic_scanner'
                                })
                                break
                    except Exception:
                        pass

            # Build sqlmap vectors from tested_vectors
            sqlmap_vectors = []
            for v in results['tested_vectors']:
                if v.get('type') == 'form_input':
                    sqlmap_vectors.append({
                        'type': 'form',
                        'url': v['form_action'],
                        'param': v['input'],
                        'method': v['method']
                    })
                elif v.get('type') == 'url_param':
                    sqlmap_vectors.append({
                        'type': 'url',
                        'url': target_url,
                        'param': v['parameter'],
                        'method': 'GET'
                    })

            # deduplicate
            seen = set()
            unique_vectors = []
            for vec in sqlmap_vectors:
                key = (vec.get('url'), vec.get('param'), vec.get('type'))
                if key not in seen:
                    seen.add(key)
                    unique_vectors.append(vec)

            # --- sqlmap aggressive invocation (optional) ---
            if self.ENABLE_SQLMAP:
                # check if sqlmap binary is available
                sqlmap_bin = shutil.which("sqlmap")
                if not sqlmap_bin:
                    results['tested_vectors'].append({
                        'type': 'sqlmap',
                        'error': 'sqlmap not found on PATH; skipping sqlmap checks'
                    })
                else:
                    # configure sqlmap options based on AGGRESSIVE flag
                    level = 5 if self.AGGRESSIVE else 2
                    risk = 3 if self.AGGRESSIVE else 1
                    threads = self.SQLMAP_THREADS if self.AGGRESSIVE else 1
                    technique = 'BEUST' if self.AGGRESSIVE else None  # B: boolean, E:error, U:union, S:time, T:stack

                    for vec in unique_vectors:
                        # build command
                        try:
                            if vec['type'] == 'url':
                                # ensure parameter present in URL for reliable testing
                                url_with_param = vec['url']
                                if '?' in url_with_param:
                                    url_with_param = f"{url_with_param}&{vec['param']}=INJECTION_TEST"
                                else:
                                    url_with_param = f"{url_with_param}?{vec['param']}=INJECTION_TEST"

                                cmd_parts = [
                                    sqlmap_bin,
                                    '-u', url_with_param,
                                    '-p', vec['param'],
                                    '--batch',
                                    '--level', str(level),
                                    '--risk', str(risk),
                                    '--threads', str(threads),
                                    '--random-agent'
                                ]
                                if technique:
                                    cmd_parts += ['--technique', technique]
                                # optionally perform discovery crawl when aggressive
                                if self.AGGRESSIVE:
                                    cmd_parts += ['--crawl', '2']
                            else:
                                # form vector (try data param for POST)
                                if vec.get('method', 'GET').upper() == 'POST':
                                    data_arg = f"{vec['param']}=INJECTION_TEST"
                                    cmd_parts = [
                                        sqlmap_bin,
                                        '-u', vec['url'],
                                        '--data', data_arg,
                                        '-p', vec['param'],
                                        '--batch',
                                        '--level', str(level),
                                        '--risk', str(risk),
                                        '--threads', str(threads),
                                        '--random-agent'
                                    ]
                                else:
                                    # GET-like form
                                    url_with_param = vec['url']
                                    if '?' in url_with_param:
                                        url_with_param = f"{url_with_param}&{vec['param']}=INJECTION_TEST"
                                    else:
                                        url_with_param = f"{url_with_param}?{vec['param']}=INJECTION_TEST"
                                    cmd_parts = [
                                        sqlmap_bin,
                                        '-u', url_with_param,
                                        '-p', vec['param'],
                                        '--batch',
                                        '--level', str(level),
                                        '--risk', str(risk),
                                        '--threads', str(threads),
                                        '--random-agent'
                                    ]
                                if technique:
                                    cmd_parts += ['--technique', technique]
                                if self.AGGRESSIVE:
                                    cmd_parts += ['--crawl', '2']

                            # join and run
                            cmd = " ".join(shlex.quote(p) for p in cmd_parts)
                            results['tested_vectors'].append({
                                'type': 'sqlmap',
                                'vector_type': vec['type'],
                                'url': vec.get('url'),
                                'param': vec.get('param'),
                                'cmd': cmd,
                                'timestamp': time.time()
                            })

                            # run sqlmap
                            proc = subprocess.run(
                                cmd_parts,
                                stdout=subprocess.PIPE,
                                stderr=subprocess.PIPE,
                                timeout=self.SQLMAP_TIMEOUT,
                                text=True
                            )

                            sqlmap_out = (proc.stdout or "") + ("\n" + proc.stderr if proc.stderr else "")

                            # record snippet
                            results['tested_vectors'][-1].update({
                                'returncode': proc.returncode,
                                'output_snippet': sqlmap_out[:4000]
                            })

                            lower_out = sqlmap_out.lower()
                            # stronger detection heuristics
                            positive_signals = [
                                'is vulnerable',
                                'sqlmap identified the following injection point',
                                'web application is vulnerable',
                                'payload:'  # presence of payload may indicate
                            ]
                            if any(sig in lower_out for sig in positive_signals):
                                vuln = {
                                    'title': f'SQL Injection (confirmed by sqlmap) - parameter: {vec["param"]}',
                                    'severity': 'critical',
                                    'description': f'sqlmap reported an injection point for parameter {vec["param"]} at {vec.get("url")}',
                                    'recommendation': 'Use parameterized queries / prepared statements, sanitize/validate inputs, restrict DB user privileges',
                                    'evidence': sqlmap_out[:4000],
                                    'source': 'sqlmap'
                                }
                                results['vulnerabilities'].append(vuln)
                                vulnerable_count += 1

                        except subprocess.TimeoutExpired:
                            results['tested_vectors'].append({
                                'type': 'sqlmap',
                                'vector_type': vec.get('type'),
                                'url': vec.get('url'),
                                'param': vec.get('param'),
                                'error': 'sqlmap timeout',
                                'timestamp': time.time()
                            })
                        except FileNotFoundError:
                            results['tested_vectors'].append({
                                'type': 'sqlmap',
                                'error': 'sqlmap not found on PATH; skipping sqlmap checks',
                                'timestamp': time.time()
                            })
                            break
                        except Exception as e:
                            results['tested_vectors'].append({
                                'type': 'sqlmap',
                                'url': vec.get('url'),
                                'param': vec.get('param'),
                                'error': str(e),
                                'timestamp': time.time()
                            })
                            # continue to other vectors

            # If no findings at all, include an info entry (keeps original behavior)
            if vulnerable_count == 0 and len(results['tested_vectors']) > 0 and not any(v.get('source') == 'sqlmap' for v in results['vulnerabilities']):
                results['vulnerabilities'].append({
                    'title': 'No SQL Injection Detected',
                    'severity': 'info',
                    'description': f'Tested {len(results["tested_vectors"])} vectors without finding vulnerabilities',
                    'recommendation': 'Continue using secure coding practices',
                    'source': 'basic_scanner'
                })

            results['summary'] = {
                'tested_vectors': len(results['tested_vectors']),
                'potential_vulnerabilities': vulnerable_count,
                'forms_tested': len(forms)
            }

            return results

        except Exception as e:
            return {
                'error': str(e),
                'vulnerabilities': [{
                    'title': 'SQL Injection Scan Failed',
                    'severity': 'info',
                    'description': str(e),
                    'recommendation': 'Manual testing recommended'
                }]
            }
