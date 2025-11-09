# Scanners Bundle

This bundle contains lightweight scanner scripts (Python) used as simple building blocks for a web scanner UI.

Included scripts:
- tech_stack_detector.py     : Detects CMS, frameworks, libraries and reports basic vulnerabilities.
- webapp_scan.py             : Orchestrator for webapp-level checks (uses tech_stack_detector).
- auth_scan.py               : Finds login forms and checks for anti-CSRF token presence.
- api_scan.py                : Probes common API endpoints and checks basic CORS issues.
- passive_scan.py            : Passive reconnaissance (robots.txt, security.txt, sitemap, emails).
- basic_scan.py              : Basic header and TLS certificate checks.
- misconfig_scan.py          : Checks cookies and simple client-side misconfigurations.
- network_vuln_lite.py       : Simple TCP port scanner for common services.

Usage (example):
```bash
python3 webapp_scan.py https://example.com
python3 tech_stack_detector.py https://example.com
python3 network_vuln_lite.py 93.184.216.34
```

Notes:
- These scripts are intentionally lightweight and do NOT perform intrusive testing such as brute-force or exploit attempts.
- Use responsibly and only against systems you own or have permission to test.
