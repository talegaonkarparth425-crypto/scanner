import dns.resolver
import tldextract

class DNSLookupScanner:
    def scan(self, target_url):
        # Extract root domain (e.g., acronis.com)
        extracted = tldextract.extract(target_url)
        domain = f"{extracted.domain}.{extracted.suffix}"  # acronis.com

        records = {"A": [], "AAAA": [], "CNAME": [], "MX": [], "NS": [], "SOA": [], "TXT": []}
        vulnerabilities = []

        def query(record_type):
            """Helper function to query DNS and strip quotes from TXT records."""
            try:
                answers = dns.resolver.resolve(domain, record_type)
                # FIX: Strip quotes from TXT records which dns.resolver adds by default
                return [r.to_text().strip('"') for r in answers]
            except Exception:
                return []

        # Query DNS records
        records["A"] = query("A")
        records["AAAA"] = query("AAAA")
        records["CNAME"] = query("CNAME")
        records["MX"] = query("MX")
        records["NS"] = query("NS")
        records["SOA"] = query("SOA")
        records["TXT"] = query("TXT")

        # --- Informational Findings ---
        if records["A"]:
            vulnerabilities.append({
                "title": "A Records Found",
                "description": f"Found {len(records['A'])} A record(s): {', '.join(records['A'])}",
                "recommendation": "Informational finding. These records map the domain to IPv4 addresses.",
                "severity": "info"
            })
        
        if records["AAAA"]:
            vulnerabilities.append({
                "title": "AAAA Records Found",
                "description": f"Found {len(records['AAAA'])} AAAA record(s): {', '.join(records['AAAA'])}",
                "recommendation": "Informational finding. These records map the domain to IPv6 addresses.",
                "severity": "info"
            })

        if records["NS"]:
            vulnerabilities.append({
                "title": "NS Records Found",
                "description": f"Found {len(records['NS'])} NS record(s): {', '.join(records['NS'])}",
                "recommendation": "Informational finding. These are the authoritative name servers for the domain.",
                "severity": "info"
            })

        # --- Vulnerability & Info Checks ---

        # SPF check
        # FIX: The query function now strips quotes, so this check works correctly.
        spf_records = [r for r in records["TXT"] if r.lower().startswith("v=spf1")]
        has_spf = bool(spf_records)
        
        if has_spf:
            vulnerabilities.append({
                "title": "SPF Record Found",
                "description": f"SPF record detected: {spf_records[0]}",
                "recommendation": "Informational finding. Ensure the record is not overly permissive (e.g., avoid '+all').",
                "severity": "info"
            })
        else:
            vulnerabilities.append({
                "title": "Missing SPF Record",
                "description": "SPF record is missing. This may increase risk of email spoofing.",
                "recommendation": "Add an SPF record to specify authorized mail servers.",
                "severity": "medium"
            })

        # DMARC check
        found_dmarc_records = []
        has_dmarc = False
        try:
            # DMARC must be queried separately at _dmarc subdomain
            dmarc_answers = dns.resolver.resolve(f"_dmarc.{domain}", "TXT")
            # FIX: Apply the same .to_text() and .strip('"') logic here
            dmarc_txt_records = [r.to_text().strip('"') for r in dmarc_answers]
            found_dmarc_records = [r for r in dmarc_txt_records if r.lower().startswith("v=dmarc1")]
            has_dmarc = bool(found_dmarc_records)
        except Exception:
            has_dmarc = False

        if has_dmarc:
            vulnerabilities.append({
                "title": "DMARC Record Found",
                "description": f"DMARC record detected: {found_dmarc_records[0]}",
                "recommendation": "Informational finding. Ensure the policy (p=) is set to 'quarantine' or 'reject' for enforcement.",
                "severity": "info"
            })
        else:
            vulnerabilities.append({
                "title": "Missing DMARC Record",
                "description": "No DMARC record found. Domain emails are more vulnerable to spoofing.",
                "recommendation": f"Add a DMARC TXT record at _dmarc.{domain}",
                "severity": "medium"
            })

        # MX check
        if records["MX"]:
            vulnerabilities.append({
                "title": "MX Records Found",
                "description": f"Found {len(records['MX'])} MX record(s). Domain is configured to receive email.",
                "recommendation": "Informational finding.",
                "severity": "info"
            })
        else:
            vulnerabilities.append({
                "title": "Missing MX Record",
                "description": "No MX record found. The domain may not be able to receive emails.",
                "recommendation": "Add a valid MX record to enable email delivery.",
                "severity": "medium"
            })

        summary = {
            "total_records_found": sum(len(v) for v in records.values()),
            "record_types_checked": len(records),
            "has_spf": has_spf,
            "has_dmarc": has_dmarc,
            "vulnerabilities_found": len([v for v in vulnerabilities if v["severity"] != "info"]),
            "info_findings": len([v for v in vulnerabilities if v["severity"] == "info"])
        }

        return {"url": target_url, "records": records, "vulnerabilities": vulnerabilities, "summary": summary}

# Example usage:
# scanner = DNSLookupScanner()
# results = scanner.scan("https://msbte.ac.in/")
# import json
# print(json.dumps(results, indent=2))