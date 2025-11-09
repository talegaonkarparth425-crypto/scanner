# Security Scanner Pro - Complete Deployment Guide

## Project Overview

A full-stack security scanning application with:
- React TypeScript frontend
- Python Flask backend in Docker
- Supabase database with RLS
- 9 different security scan types
- AI assistant integration
- PDF report generation
- Subscription management

## System Requirements

- Node.js 18+
- Docker & Docker Compose
- Supabase account (free tier works)
- 4GB RAM minimum
- 10GB disk space

## Complete Setup (Start to Finish)

### Step 1: Database Setup

The database is already configured with Supabase. Tables created:
- `profiles` - User information
- `subscriptions` - Plan management
- `scans` - Scan records
- `bugs` - Vulnerability tracking

All tables have Row Level Security (RLS) enabled.

### Step 2: Environment Configuration

The `.env` file is already configured with Supabase credentials:
```
VITE_SUPABASE_URL=https://...
VITE_SUPABASE_ANON_KEY=...
```

### Step 3: Install Frontend Dependencies

```bash
npm install
```

### Step 4: Start Docker Backend

```bash
# Build and start backend
docker-compose up -d

# Verify it's running
curl http://localhost:8000/health

# Expected output:
# {"status":"healthy","message":"Security Scanner API is running"}
```

### Step 5: Start Frontend

```bash
npm run dev
```

The app will be available at `http://localhost:5173`

## Application Features

### 1. Authentication
- Email/password registration
- Secure login with Supabase Auth
- Automatic profile creation
- Session management

### 2. Dashboard
- Overview of scan statistics
- Recent scans display
- Subscription usage tracking
- Vulnerability counts by severity

### 3. Scanner (9 Scan Types)

#### Port Scan
- Scans ports 1-1000 using nmap
- Detects services and versions
- Identifies insecure services

#### SSL/TLS Check
- Validates certificates
- Checks protocol versions
- Identifies weak ciphers
- Certificate expiry warnings

#### Headers Analysis
- Checks security headers
- Identifies missing protections
- Information disclosure detection

#### Basic Vulnerability
- Tests for common web vulnerabilities
- Form security analysis
- Cookie security checks
- Mixed content detection

#### WAF Detection
- Identifies web application firewalls
- Detects Cloudflare, AWS WAF, Akamai, etc.
- Tests WAF responses

#### XSS Scanner
- Tests for cross-site scripting
- Form input validation
- URL parameter testing
- Multiple payload vectors

#### SQL Injection
- Tests for SQL injection vulnerabilities
- Database error detection
- Form and URL parameter testing

#### Tech Stack Detection
- Identifies CMS (WordPress, Drupal, etc.)
- Detects JavaScript frameworks
- Recognizes web servers
- Analytics tool detection

#### Detailed Scan
- Combines all scan types
- Comprehensive vulnerability assessment
- Aggregated results
- Complete security overview

### 4. Scan History
- View all previous scans
- Search and filter functionality
- Detailed results viewing
- Delete old scans

### 5. Bug Tracker
- Manual vulnerability tracking
- CVE ID support
- CVSS scoring
- Status management (open, in progress, resolved, closed)
- Severity levels (critical, high, medium, low, info)
- Remediation notes

### 6. Subscription Management

Four tier system:
- **Free**: 10 scans/month
- **Basic**: 50 scans/month ($29)
- **Pro**: 200 scans/month ($99)
- **Enterprise**: 1000 scans/month ($299)

Features:
- Automatic monthly reset
- Usage tracking
- Upgrade/downgrade
- Scan limit enforcement

### 7. AI Assistant
- Integrated chat sidebar
- Security guidance
- Vulnerability explanations
- Remediation recommendations

### 8. PDF Reports
- Professional formatted reports
- Executive summary
- Detailed findings
- Severity-based color coding
- Recommendations included

## Architecture

### Frontend Stack
- **Framework**: React 18 with TypeScript
- **Styling**: Tailwind CSS
- **Icons**: Lucide React
- **Database**: Supabase (PostgreSQL)
- **Auth**: Supabase Auth
- **Build Tool**: Vite

### Backend Stack
- **Runtime**: Python 3.11
- **Framework**: Flask with CORS
- **Container**: Docker
- **Scanning Tools**: nmap, python-nmap, requests, BeautifulSoup
- **PDF Generation**: ReportLab
- **SSL Analysis**: cryptography, OpenSSL

### Database Schema

```sql
profiles (
  id uuid PRIMARY KEY,
  email text NOT NULL,
  full_name text,
  created_at timestamptz
)

subscriptions (
  id uuid PRIMARY KEY,
  user_id uuid REFERENCES profiles,
  tier text CHECK (tier IN ('free','basic','pro','enterprise')),
  scans_used integer,
  scans_limit integer,
  reset_date date
)

scans (
  id uuid PRIMARY KEY,
  user_id uuid REFERENCES profiles,
  target_url text,
  scan_type text,
  status text CHECK (status IN ('pending','running','completed','failed','stopped')),
  results jsonb,
  vulnerability_count integer,
  created_at timestamptz
)

bugs (
  id uuid PRIMARY KEY,
  user_id uuid REFERENCES profiles,
  title text,
  description text,
  severity text CHECK (severity IN ('critical','high','medium','low','info')),
  status text,
  cve_id text,
  cvss_score numeric(3,1),
  affected_url text,
  vulnerability_type text,
  remediation text
)
```

## Security Features

### Database Security
- Row Level Security (RLS) on all tables
- Users can only access their own data
- Policies for SELECT, INSERT, UPDATE, DELETE
- Automatic subscription creation on signup

### Authentication
- Secure password hashing
- Session-based auth
- Protected routes
- Automatic token refresh

### Backend Security
- CORS configured
- Isolated Docker environment
- No exposed credentials
- Timeout protections

## Usage Guide

### First Time Setup

1. **Register an Account**
   - Click "Sign up"
   - Enter email, name, password
   - Automatic profile and free subscription created

2. **Run Your First Scan**
   - Navigate to Scanner
   - Enter target URL (e.g., https://example.com)
   - Select scan type (recommend "Detailed Scan")
   - Click "Start Scan"

3. **View Results**
   - Results panel shows real-time progress
   - See vulnerabilities organized by severity
   - Export PDF report
   - Add findings to Bug Tracker

4. **Track Bugs**
   - Navigate to Bug Tracker
   - Add vulnerabilities manually or from scans
   - Track remediation progress
   - Update status as issues are fixed

5. **Manage Subscription**
   - Check usage on Dashboard or Subscription page
   - Upgrade for more scans
   - Automatic monthly reset

## API Integration

### Starting a Scan

```typescript
const response = await fetch('http://localhost:8000/scan', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    scan_id: 'generated-uuid',
    target_url: 'https://example.com',
    scan_type: 'detailed'
  })
});
```

### Polling for Results

```typescript
const pollStatus = async (scanId: string) => {
  const response = await fetch(`http://localhost:8000/scan/${scanId}/status`);
  const { status, progress } = await response.json();

  if (status === 'completed') {
    const results = await fetch(`http://localhost:8000/scan/${scanId}/results`);
    return await results.json();
  }
};
```

### Generating PDF

```typescript
const response = await fetch('http://localhost:8000/report/pdf', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ scan_data })
});

const blob = await response.blob();
const url = URL.createObjectURL(blob);
// Trigger download
```

## Troubleshooting

### Frontend Issues

**Build Errors**
```bash
# Clean and rebuild
rm -rf node_modules dist
npm install
npm run build
```

**Port Already in Use**
```bash
# Find and kill process
lsof -i :5173
kill -9 <PID>
```

### Backend Issues

**Docker Won't Start**
```bash
# Check Docker is running
docker ps

# View logs
docker-compose logs backend

# Rebuild
docker-compose down
docker-compose build --no-cache
docker-compose up -d
```

**Scans Failing**
```bash
# Enter container
docker exec -it $(docker ps -q -f name=backend) bash

# Test tools
nmap -V
python -c "import requests; print('OK')"
```

### Database Issues

**Connection Errors**
- Verify `.env` file has correct Supabase URL and key
- Check Supabase project is active
- Test connection in Supabase dashboard

**RLS Errors**
- Ensure user is authenticated
- Check policies in Supabase dashboard
- Verify user_id matches auth.uid()

## Performance Optimization

### Frontend
```bash
# Build for production
npm run build

# Analyze bundle
npm run build -- --report
```

### Backend
- Increase Docker memory limit
- Adjust scan timeouts
- Use faster nmap arguments (-T4)
- Cache results

### Database
- Add indexes (already included)
- Monitor query performance
- Use connection pooling

## Monitoring

### Check Backend Health
```bash
curl http://localhost:8000/health
```

### View Logs
```bash
# Frontend
npm run dev

# Backend
docker-compose logs -f backend
```

### Database Metrics
- Check Supabase dashboard
- Monitor table sizes
- Review slow queries

## Backup and Maintenance

### Database Backup
```bash
# Use Supabase dashboard
# Or export via SQL
```

### Reports Backup
```bash
docker cp $(docker ps -q -f name=backend):/app/reports ./backups/
```

### Update Dependencies
```bash
# Frontend
npm update

# Backend
docker-compose build --no-cache
```

## Production Deployment

### Frontend (Vercel/Netlify)
```bash
npm run build
# Deploy dist/ folder
```

### Backend (AWS/Digital Ocean)
```bash
# Use docker-compose.prod.yml
docker-compose -f docker-compose.prod.yml up -d
```

### Environment Variables
```
NODE_ENV=production
VITE_SUPABASE_URL=<production-url>
VITE_SUPABASE_ANON_KEY=<production-key>
```

## Support and Resources

- **Documentation**: See README.md
- **Docker Guide**: See DOCKER_SETUP.md
- **API Reference**: See backend/main.py
- **Database Schema**: Check Supabase dashboard

## License

MIT License - See LICENSE file for details
