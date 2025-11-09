# Quick Start Guide - Security Scanner Pro

Get up and running in 5 minutes!

## Prerequisites

- Node.js 18+ installed
- Docker Desktop running
- Terminal/Command line access

## Step-by-Step Setup

### 1. Start the Backend (30 seconds)

Open a terminal in the project directory:

```bash
docker-compose up -d
```

Wait for the message: "Container started successfully"

Verify it's running:
```bash
curl http://localhost:8000/health
```

You should see: `{"status":"healthy","message":"Security Scanner API is running"}`

### 2. Start the Frontend (30 seconds)

In the same terminal or a new one:

```bash
npm run dev
```

The app will open at: `http://localhost:5173`

### 3. Create Your Account (1 minute)

1. Click **"Sign up"** on the login page
2. Enter:
   - Full Name: Your name
   - Email: your@email.com
   - Password: At least 6 characters
3. Click **"Sign Up"**

You'll be logged in automatically with a FREE account (10 scans/month)!

### 4. Run Your First Scan (2 minutes)

1. Click **"Scanner"** in the sidebar
2. Enter a target URL: `https://example.com`
3. Select **"Detailed Scan"** (comprehensive scan)
4. Click **"Start Scan"**

Watch the results appear in real-time!

### 5. View Results

The results panel shows:
- ✅ Scan status and progress
- 🔴 Vulnerabilities by severity (Critical, High, Medium, Low)
- 📄 Detailed findings with recommendations
- 💾 Export to PDF button

## What's Next?

### Explore Features

- **Dashboard**: View statistics and recent scans
- **Scan History**: Search and filter all your scans
- **Bug Tracker**: Manually track vulnerabilities with CVE IDs
- **Subscription**: Upgrade for more scans per month
- **AI Assistant**: Click the AI button in sidebar for help

### Try Different Scan Types

1. **Port Scan**: Find open ports and services
2. **SSL/TLS Check**: Validate HTTPS configuration
3. **Headers Analysis**: Check security headers
4. **XSS Scanner**: Test for cross-site scripting
5. **SQL Injection**: Test for database vulnerabilities
6. **WAF Detection**: Identify firewalls
7. **Tech Stack**: Discover technologies used
8. **Vulnerability**: Basic security checks
9. **Detailed Scan**: All of the above combined!

### Export Reports

1. Complete any scan
2. Click **"Export PDF"** in results panel
3. Get a professional security report!

### Track Bugs

1. Go to **Bug Tracker**
2. Click **"Add Bug"**
3. Fill in:
   - Title
   - Description
   - Severity
   - CVE ID (optional)
   - CVSS Score (optional)
4. Track remediation progress

## Troubleshooting

### Backend Not Starting?

```bash
# Check Docker is running
docker ps

# View logs
docker-compose logs backend

# Restart
docker-compose down
docker-compose up -d
```

### Frontend Not Loading?

```bash
# Check if port 5173 is free
lsof -i :5173

# Restart dev server
npm run dev
```

### Can't Login?

- Check your email and password
- Password must be at least 6 characters
- Check browser console for errors
- Verify Supabase is configured

### Scans Not Working?

1. Ensure backend is running: `curl http://localhost:8000/health`
2. Check Docker logs: `docker-compose logs backend`
3. Try a simpler scan first (Headers Analysis)
4. Check target URL is accessible

## Common Commands

```bash
# Start everything
docker-compose up -d && npm run dev

# Stop everything
docker-compose down

# View backend logs
docker-compose logs -f backend

# Rebuild backend
docker-compose build --no-cache

# Check backend health
curl http://localhost:8000/health

# Build for production
npm run build
```

## Understanding Scan Results

### Severity Levels

- 🔴 **Critical**: Immediate action required (SQL injection, RCE)
- 🟠 **High**: Urgent attention needed (XSS, weak crypto)
- 🟡 **Medium**: Should be fixed (missing headers, info disclosure)
- 🟢 **Low**: Minor issues (version disclosure)
- 🔵 **Info**: Informational findings

### Common Vulnerabilities

1. **Missing Security Headers**
   - Fix: Add headers to web server config
   - Risk: Clickjacking, XSS attacks

2. **SSL/TLS Issues**
   - Fix: Update to TLS 1.2+ and renew certificates
   - Risk: Man-in-the-middle attacks

3. **XSS Vulnerabilities**
   - Fix: Sanitize input, encode output
   - Risk: Session hijacking, data theft

4. **SQL Injection**
   - Fix: Use prepared statements
   - Risk: Database compromise

5. **Open Ports**
   - Fix: Close unnecessary ports, use firewall
   - Risk: Unauthorized access

## Tips for Best Results

1. **Start with Detailed Scan** for comprehensive overview
2. **Run scans regularly** to catch new issues
3. **Export PDFs** for documentation
4. **Track bugs** to monitor remediation
5. **Use AI Assistant** for guidance
6. **Upgrade subscription** if you need more scans

## Getting Help

### In-App
- Click **AI Assistant** button for instant help
- AI can explain vulnerabilities and suggest fixes

### Documentation
- `README.md` - Full project overview
- `DOCKER_SETUP.md` - Backend configuration
- `DEPLOYMENT.md` - Complete deployment guide

### Logs
```bash
# Backend logs
docker-compose logs backend

# Frontend console
Open browser DevTools (F12)
```

## Sample Targets for Testing

Safe, legal targets for testing:

1. `http://testphp.vulnweb.com` - Intentionally vulnerable
2. `https://example.com` - Basic site for header testing
3. Your own websites only!

**⚠️ Important**: Only scan websites you own or have permission to test. Unauthorized scanning may be illegal.

## Next Steps

1. ✅ Complete a detailed scan
2. ✅ Export a PDF report
3. ✅ Add a bug to tracker
4. ✅ Try the AI assistant
5. ✅ Explore all scan types

## Success Checklist

- [ ] Backend running (http://localhost:8000/health returns OK)
- [ ] Frontend running (http://localhost:5173 loads)
- [ ] Account created and logged in
- [ ] First scan completed successfully
- [ ] Results viewed and PDF exported
- [ ] Bug added to tracker

## Support

If you encounter issues:
1. Check this guide first
2. Review error messages
3. Check Docker and frontend logs
4. Verify all prerequisites are met
5. Try restarting both backend and frontend

---

**You're all set!** Start scanning and securing your web applications. Happy hunting! 🔒🔍
