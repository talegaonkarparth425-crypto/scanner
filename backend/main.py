from flask import Flask, request, jsonify, send_file
from flask_cors import CORS
import threading
import time
import uuid
from datetime import datetime

# === Import all scanner modules ===
from scanners.port_scanner import PortScanner
from scanners.ssl_checker import SSLChecker
from scanners.header_analyzer import HeaderAnalyzer
from scanners.vulnerability_scanner import VulnerabilityScanner
from scanners.waf_detector import WAFDetector
from scanners.xss_scanner import XSSScanner
from scanners.sql_injection_scanner import SQLInjectionScanner
from scanners.tech_stack_detector import TechStackDetector
from scanners.detailed_scanner import DetailedScanner

# === Newly added scanners ===
from scanners.api_scan import APIScanner
from scanners.auth_scan import AuthenticatedScanner
from scanners.passive_scan import PassiveScanner
from scanners.basic_scan import BasicScanner
from scanners.misconfig_scan import MisconfigScanner
from scanners.dns_lookup_scanner import DNSLookupScanner  # ✅ Added

from report_generator import ReportGenerator

# ---------------- Initialize Flask ----------------
app = Flask(__name__)
CORS(app)

# ---------------- In-memory storage ----------------
scans = {}
scan_locks = {}

# ---------------- Health Check ----------------
@app.route('/health', methods=['GET'])
def health():
    return jsonify({
        'status': 'healthy',
        'message': 'Security Scanner API is running',
        'timestamp': datetime.utcnow().isoformat()
    })

# ---------------- Start a New Scan ----------------
@app.route('/scan', methods=['POST'])
def start_scan():
    try:
        data = request.json or {}
        target_url = data.get('target_url')
        scan_type = data.get('scan_type')
        scan_id = data.get('scan_id', str(uuid.uuid4()))

        if not target_url or not scan_type:
            return jsonify({'error': 'target_url and scan_type are required'}), 400

        scans[scan_id] = {
            'status': 'pending',
            'progress': 0,
            'target_url': target_url,
            'scan_type': scan_type,
            'results': {},
            'started_at': datetime.utcnow().isoformat(),
            'completed_at': None,
            'error': None
        }

        scan_locks[scan_id] = threading.Event()
        thread = threading.Thread(target=run_scan, args=(scan_id, target_url, scan_type))
        thread.daemon = True
        thread.start()

        return jsonify({
            'scan_id': scan_id,
            'status': 'started',
            'message': f'Scan ({scan_type}) started for {target_url}'
        })

    except Exception as e:
        return jsonify({'error': str(e)}), 500

# ---------------- Run Scan Logic ----------------
def run_scan(scan_id, target_url, scan_type):
    try:
        scans[scan_id]['status'] = 'running'
        scans[scan_id]['progress'] = 10

        scan_type = scan_type.strip().lower()

        # Aliases for alternate names
        aliases = {
            'api_scan': 'api',
            'auth_scan': 'authenticated',
            'webapp_scan': 'detailed',
            'misconfig_scan': 'misconfig',
            'port': 'port_scan',
            'ssl': 'ssl_check',
            'dns_lookup_scanner': 'dns_lookup',  # ✅ Alias for API input
        }
        scan_type = aliases.get(scan_type, scan_type)

        if scan_type.endswith('_scan'):
            scan_type = scan_type[:-5]

        # Map scan types to scanner classes
        scanner_map = {
            'port': PortScanner(),
            'port_scan': PortScanner(),
            'ssl_check': SSLChecker(),
            'ssl': SSLChecker(),
            'headers': HeaderAnalyzer(),
            'vulnerability': VulnerabilityScanner(),
            'vuln': VulnerabilityScanner(),
            'waf': WAFDetector(),
            'xss': XSSScanner(),
            'sql_injection': SQLInjectionScanner(),
            'sql': SQLInjectionScanner(),
            'tech_stack': TechStackDetector(),
            'detailed': DetailedScanner(),
            'webapp': DetailedScanner(),
            'api': APIScanner(),
            'authenticated': AuthenticatedScanner(),
            'auth': AuthenticatedScanner(),
            'passive': PassiveScanner(),
            'basic': BasicScanner(),
            'misconfig': MisconfigScanner(),
            'dns_lookup': DNSLookupScanner(),  # ✅ Added
            'dns': DNSLookupScanner(),         # Optional alias
        }

        scanner = scanner_map.get(scan_type)
        if not scanner:
            scans[scan_id]['status'] = 'failed'
            scans[scan_id]['error'] = f'Unknown scan type: {scan_type}'
            return

        scans[scan_id]['progress'] = 30
        results = scanner.scan(target_url)
        scans[scan_id]['progress'] = 90

        scans[scan_id]['results'] = results
        scans[scan_id]['progress'] = 100
        scans[scan_id]['status'] = 'completed'
        scans[scan_id]['completed_at'] = datetime.utcnow().isoformat()

    except Exception as e:
        scans[scan_id]['status'] = 'failed'
        scans[scan_id]['error'] = str(e)
        scans[scan_id]['completed_at'] = datetime.utcnow().isoformat()

# ---------------- Get Scan Status ----------------
@app.route('/scan/<scan_id>/status', methods=['GET'])
def get_scan_status(scan_id):
    if scan_id not in scans:
        return jsonify({'error': 'Scan not found'}), 404
    scan = scans[scan_id]
    return jsonify({
        'scan_id': scan_id,
        'status': scan['status'],
        'progress': scan['progress'],
        'started_at': scan['started_at'],
        'completed_at': scan['completed_at'],
        'error': scan.get('error')
    })

# ---------------- Get Scan Results ----------------
@app.route('/scan/<scan_id>/results', methods=['GET'])
def get_scan_results(scan_id):
    if scan_id not in scans:
        return jsonify({'error': 'Scan not found'}), 404
    scan = scans[scan_id]
    if scan['status'] != 'completed':
        return jsonify({'error': 'Scan not completed yet'}), 400
    return jsonify({
        'scan_id': scan_id,
        'target_url': scan['target_url'],
        'scan_type': scan['scan_type'],
        'status': scan['status'],
        'results': scan['results'],
        'started_at': scan['started_at'],
        'completed_at': scan['completed_at']
    })

# ---------------- Stop a Running Scan ----------------
@app.route('/scan/<scan_id>/stop', methods=['POST'])
def stop_scan(scan_id):
    if scan_id not in scans:
        return jsonify({'error': 'Scan not found'}), 404
    if scan_id in scan_locks:
        scan_locks[scan_id].set()
    scans[scan_id]['status'] = 'stopped'
    scans[scan_id]['completed_at'] = datetime.utcnow().isoformat()
    return jsonify({
        'scan_id': scan_id,
        'status': 'stopped',
        'message': 'Scan stopped successfully'
    })

# ---------------- Generate PDF Report ----------------
@app.route('/report/pdf', methods=['POST'])
def generate_pdf_report():
    try:
        data = request.json or {}
        scan_data = data.get('scan_data')
        if not scan_data:
            return jsonify({'error': 'scan_data is required'}), 400
        report_gen = ReportGenerator()
        pdf_path = report_gen.generate(scan_data)
        return send_file(
            pdf_path,
            as_attachment=True,
            download_name=f"security_report_{int(time.time())}.pdf"
        )
    except Exception as e:
        return jsonify({'error': str(e)}), 500

# ---------------- Run Server ----------------
if __name__ == '__main__':
    app.run(host='0.0.0.0', port=8000, debug=True)
