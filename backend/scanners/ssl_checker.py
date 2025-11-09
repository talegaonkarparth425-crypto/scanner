import socket
import ssl
from datetime import datetime
import tldextract

class SSLChecker:
    def scan(self, target_url):
        # Extract domain
        extracted = tldextract.extract(target_url)
        domain = f"{extracted.domain}.{extracted.suffix}"

        result = {
            "url": target_url,
            "ssl_details": {},
            "vulnerabilities": [],
            "summary": {}
        }

        try:
            ctx = ssl.create_default_context()
            with ctx.wrap_socket(socket.socket(socket.AF_INET), server_hostname=domain) as s:
                s.settimeout(10)
                s.connect((domain, 443))
                cert = s.getpeercert()

            # --- Parse certificate details ---
            subject = dict(x[0] for x in cert.get('subject', []))
            issuer = dict(x[0] for x in cert.get('issuer', []))
            valid_from = datetime.strptime(cert['notBefore'], "%b %d %H:%M:%S %Y %Z")
            valid_to = datetime.strptime(cert['notAfter'], "%b %d %H:%M:%S %Y %Z")
            days_remaining = (valid_to - datetime.utcnow()).days
            san = [entry[1] for entry in cert.get('subjectAltName', []) if entry[0] == 'DNS']

            result["ssl_details"] = {
                "common_name": subject.get("commonName"),
                "organization": subject.get("organizationName", ""),
                "issuer_common_name": issuer.get("commonName"),
                "issuer_organization": issuer.get("organizationName", ""),
                "valid_from": valid_from.strftime("%Y-%m-%d %H:%M:%S"),
                "valid_to": valid_to.strftime("%Y-%m-%d %H:%M:%S"),
                "days_remaining": days_remaining,
                "subject_alternative_names": san
            }

            # --- Info Findings ---
            result["vulnerabilities"].append({
                "title": "SSL Certificate Information",
                "description": f"Certificate issued to {subject.get('commonName')} by {issuer.get('commonName')}.",
                "recommendation": "Informational finding.",
                "severity": "info"
            })

            result["vulnerabilities"].append({
                "title": "Certificate Validity Period",
                "description": f"Valid from {valid_from} to {valid_to}. Expires in {days_remaining} days.",
                "recommendation": "Monitor certificate expiration to renew before expiry.",
                "severity": "info"
            })

            if san:
                result["vulnerabilities"].append({
                    "title": "Subject Alternative Names (SANs)",
                    "description": f"SANs: {', '.join(san)}",
                    "recommendation": "Informational finding. These domains are covered by this certificate.",
                    "severity": "info"
                })

            # --- Checks ---
            if days_remaining < 30:
                result["vulnerabilities"].append({
                    "title": "Certificate Expiring Soon",
                    "description": f"The certificate will expire in {days_remaining} days ({valid_to}).",
                    "recommendation": "Renew the certificate soon to avoid downtime.",
                    "severity": "medium"
                })

            # Verify hostname match
            if domain.lower() == subject.get("commonName", "").lower():
                result["vulnerabilities"].append({
                    "title": "Hostname Match",
                    "description": f"The certificate Common Name matches the hostname ({domain}).",
                    "recommendation": "Informational finding.",
                    "severity": "info"
                })
            else:
                result["vulnerabilities"].append({
                    "title": "Hostname Mismatch",
                    "description": f"The certificate CN ({subject.get('commonName')}) does not match {domain}.",
                    "recommendation": "Reissue certificate for correct hostname.",
                    "severity": "high"
                })

            # --- Summary ---
            info_count = len([v for v in result["vulnerabilities"] if v["severity"] == "info"])
            vuln_count = len([v for v in result["vulnerabilities"] if v["severity"] != "info"])

            result["summary"] = {
                "certificate_common_name": subject.get("commonName"),
                "issuer": issuer.get("commonName"),
                "valid_from": valid_from.strftime("%Y-%m-%d"),
                "valid_to": valid_to.strftime("%Y-%m-%d"),
                "days_remaining": days_remaining,
                "hostname_match": domain.lower() == subject.get("commonName", "").lower(),
                "info_findings": info_count,
                "vulnerabilities_found": vuln_count
            }

        except Exception as e:
            result["vulnerabilities"].append({
                "title": "SSL Connection Failed",
                "description": str(e),
                "recommendation": "Check if the server supports HTTPS on port 443 and has a valid certificate.",
                "severity": "critical"
            })
            result["summary"] = {
                "certificate_common_name": None,
                "issuer": None,
                "valid_from": None,
                "valid_to": None,
                "days_remaining": None,
                "hostname_match": False,
                "info_findings": 0,
                "vulnerabilities_found": 1
            }

        return result


# Example usage:
# scanner = SSLScanner()
# print(json.dumps(scanner.scan("https://msbte.ac.in"), indent=2))
