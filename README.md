# Security Scanner Pro

A comprehensive security scanning application with Docker-based backend tools, authentication, subscription management, and AI assistance.

## Features

- **Authentication System**: Email/password login with Supabase
- **9 Scan Types**: Port scan, SSL/TLS check, headers analysis, vulnerability scan, WAF detection, XSS scanner, SQL injection, tech stack detection, and detailed scan
- **Real-time Results**: Live progress tracking with separate results panel
- **Scan History**: Complete history with search, filter, and view capabilities
- **Bug Tracker**: Full bug management with CVE IDs, CVSS scores, and severity levels
- **Subscription Management**: Four-tier system (Free, Basic, Pro, Enterprise) with scan limits
- **AI Assistant**: Integrated AI chat for security guidance
- **PDF Reports**: Professional PDF export with detailed findings
- **Docker Backend**: All scanning tools run in isolated Docker containers

## Tech Stack

### Frontend
- React 18 with TypeScript
- Tailwind CSS for styling
- Supabase for authentication and database
- Lucide React for icons

### Backend
- Python Flask API
- Docker containerization
- Security scanning tools: nmap, nikto, sqlmap, whatweb
- PDF generation with ReportLab

## Getting Started

### Prerequisites
- Node.js 18+
- Docker and Docker Compose
- Supabase account

### Installation

1. Install frontend dependencies:
```bash
npm install
```

2. Start the backend with Docker:
```bash
docker-compose up -d
```

3. Start the frontend:
```bash
npm run dev
```

## Database Schema

The application uses Supabase with the following tables:
- **profiles**: User information
- **subscriptions**: Subscription plans and usage
- **scans**: Scan records and results
- **bugs**: Vulnerability tracking

All tables have Row Level Security (RLS) enabled for data protection.

## Docker Backend

The backend runs in Docker and includes:
- Flask API on port 8000
- Python-based security scanners
- PDF report generation
- Volume persistence for reports

To rebuild the backend:
```bash
docker-compose build
docker-compose up -d
```

## Scan Types

1. **Port Scan**: Scans 1-1000 ports using nmap
2. **SSL/TLS Check**: Validates certificate and protocol versions
3. **Headers Analysis**: Checks security headers
4. **Basic Vulnerability**: Tests for common web vulnerabilities
5. **WAF Detection**: Identifies web application firewalls
6. **XSS Scanner**: Tests for cross-site scripting
7. **SQL Injection**: Tests for SQL injection vulnerabilities
8. **Tech Stack Detection**: Identifies technologies used
9. **Detailed Scan**: Comprehensive scan combining multiple tests

## API Endpoints

- `GET /health`: Health check
- `POST /scan`: Start a new scan
- `GET /scan/{id}/status`: Get scan progress
- `GET /scan/{id}/results`: Get scan results
- `POST /scan/{id}/stop`: Stop a running scan
- `POST /report/pdf`: Generate PDF report

## Subscription Tiers

- **Free**: 10 scans/month
- **Basic**: 50 scans/month ($29/month)
- **Pro**: 200 scans/month ($99/month)
- **Enterprise**: 1000 scans/month ($299/month)

## Security

- All passwords are hashed with Supabase Auth
- Row Level Security (RLS) on all database tables
- Backend runs in isolated Docker containers
- HTTPS recommended for production
- API keys never exposed to frontend

## Development

Build the project:
```bash
npm run build
```

Run type checking:
```bash
npm run typecheck
```

Run linting:
```bash
npm run lint
```

## License

MIT
"# dddddddddddddd" 
