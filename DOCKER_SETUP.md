# Docker Backend Setup Guide

## Overview

The security scanner backend runs in Docker with Python Flask and includes all scanning tools: nmap, nikto, sqlmap, whatweb, and more.

## Prerequisites

- Docker installed and running
- Docker Compose installed
- Port 8000 available

## Quick Start

### 1. Start the Backend

```bash
docker-compose up -d
```

This will:
- Build the Python backend image
- Install all security scanning tools (nmap, nikto, sqlmap, whatweb)
- Start the Flask API on port 8000
- Create a volume for scan reports

### 2. Check Backend Status

```bash
# Check if container is running
docker-compose ps

# View logs
docker-compose logs -f backend

# Test API health
curl http://localhost:8000/health
```

Expected response:
```json
{"status":"healthy","message":"Security Scanner API is running"}
```

### 3. Stop the Backend

```bash
docker-compose down
```

### 4. Rebuild After Changes

```bash
docker-compose build
docker-compose up -d
```

## Backend Architecture

### Directory Structure

```
backend/
├── Dockerfile              # Container configuration
├── requirements.txt        # Python dependencies
├── main.py                # Flask API server
├── report_generator.py    # PDF report generation
└── scanners/              # Scanner modules
    ├── __init__.py
    ├── port_scanner.py
    ├── ssl_checker.py
    ├── header_analyzer.py
    ├── vulnerability_scanner.py
    ├── waf_detector.py
    ├── xss_scanner.py
    ├── sql_injection_scanner.py
    ├── tech_stack_detector.py
    └── detailed_scanner.py
```

### API Endpoints

#### Health Check
```bash
GET /health
```

#### Start a Scan
```bash
POST /scan
Content-Type: application/json

{
  "scan_id": "uuid",
  "target_url": "https://example.com",
  "scan_type": "port_scan"
}
```

Scan types:
- `port_scan` - Scan ports 1-1000
- `ssl_check` - Check SSL/TLS configuration
- `headers` - Analyze HTTP headers
- `vulnerability` - Basic vulnerability scan
- `waf` - Detect WAF
- `xss` - Test for XSS
- `sql_injection` - Test for SQL injection
- `tech_stack` - Detect technologies
- `detailed` - Comprehensive scan

#### Get Scan Status
```bash
GET /scan/{scan_id}/status
```

#### Get Scan Results
```bash
GET /scan/{scan_id}/results
```

#### Stop a Scan
```bash
POST /scan/{scan_id}/stop
```

#### Generate PDF Report
```bash
POST /report/pdf
Content-Type: application/json

{
  "scan_data": {
    "target_url": "https://example.com",
    "scan_type": "Detailed Scan",
    "status": "completed",
    "results": {...}
  }
}
```

## Security Tools Included

### 1. Nmap
- Port scanning
- Service detection
- Version detection
- Scans ports 1-1000

### 2. Python-nmap
- Python wrapper for nmap
- Structured output parsing

### 3. Requests + BeautifulSoup
- HTTP requests
- HTML parsing
- Form analysis
- Cookie inspection

### 4. Cryptography + SSL
- SSL/TLS certificate validation
- Protocol version checking
- Cipher suite analysis

### 5. ReportLab
- Professional PDF generation
- Formatted vulnerability reports
- Severity-based color coding

## Troubleshooting

### Container Won't Start

```bash
# Check Docker is running
docker ps

# View detailed logs
docker-compose logs backend

# Remove and rebuild
docker-compose down
docker-compose build --no-cache
docker-compose up -d
```

### Permission Errors

```bash
# Ensure proper permissions on reports directory
chmod 777 backend/reports
```

### Port 8000 Already in Use

```bash
# Find process using port 8000
lsof -i :8000

# Kill the process
kill -9 <PID>

# Or change port in docker-compose.yml
ports:
  - "8001:8000"
```

### Scanning Tools Not Working

```bash
# Enter container shell
docker exec -it <container_id> bash

# Test nmap
nmap -V

# Test Python modules
python -c "import nmap; print('OK')"
```

## Performance Tuning

### Increase Scan Speed

Edit `backend/scanners/port_scanner.py`:
```python
# Increase port range or add arguments
nm.scan(host, '1-1000', arguments='-T4 -sV')
```

### Adjust Timeouts

Edit scanner files:
```python
# Increase timeout for slow targets
response = requests.get(url, timeout=30)
```

### Memory Limits

Edit `docker-compose.yml`:
```yaml
services:
  backend:
    mem_limit: 2g
    memswap_limit: 2g
```

## Development Mode

### Run Backend Locally (Without Docker)

```bash
cd backend

# Install dependencies
pip install -r requirements.txt

# Install system tools (Ubuntu/Debian)
sudo apt-get install nmap

# Run Flask
python main.py
```

### Hot Reload with Docker

```bash
# Mount source code as volume
docker-compose -f docker-compose.dev.yml up
```

## Production Deployment

### Environment Variables

Create `.env` file:
```bash
FLASK_ENV=production
LOG_LEVEL=INFO
MAX_SCAN_TIMEOUT=300
```

### Enable HTTPS

Use a reverse proxy (nginx):
```nginx
server {
    listen 443 ssl;
    server_name api.example.com;

    location / {
        proxy_pass http://localhost:8000;
    }
}
```

### Scale with Multiple Containers

```yaml
services:
  backend:
    deploy:
      replicas: 3
```

## API Integration Example

### JavaScript/TypeScript

```typescript
const BACKEND_URL = 'http://localhost:8000';

// Start scan
const response = await fetch(`${BACKEND_URL}/scan`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    scan_id: 'unique-id',
    target_url: 'https://example.com',
    scan_type: 'detailed'
  })
});

// Poll for results
const checkStatus = async () => {
  const status = await fetch(`${BACKEND_URL}/scan/unique-id/status`);
  const data = await status.json();

  if (data.status === 'completed') {
    const results = await fetch(`${BACKEND_URL}/scan/unique-id/results`);
    console.log(await results.json());
  }
};
```

## Monitoring

### View Real-time Logs

```bash
docker-compose logs -f --tail=100 backend
```

### Container Stats

```bash
docker stats
```

### Health Checks

Add to `docker-compose.yml`:
```yaml
healthcheck:
  test: ["CMD", "curl", "-f", "http://localhost:8000/health"]
  interval: 30s
  timeout: 10s
  retries: 3
```

## Backup and Maintenance

### Backup Reports

```bash
docker cp <container_id>:/app/reports ./backups/
```

### Clean Up

```bash
# Remove stopped containers
docker-compose down

# Remove volumes
docker-compose down -v

# Remove images
docker rmi security-scanner-backend
```

## Support

For issues:
1. Check logs: `docker-compose logs backend`
2. Verify API health: `curl http://localhost:8000/health`
3. Test scanners individually in container shell
4. Review scanner module code in `backend/scanners/`
