# ShetiSutra Production Deployment Guide

## 1. Architecture Overview (Production Topology)
- **Single Public Ingress (`nginx`)**: Only ports `80` (HTTP) and `443` (HTTPS TLS) are exposed publicly via `docker-compose.prod.yml`.
- **Same-Origin Routing**: Browser traffic hits `https://your-domain.com/` (Next.js standalone SSR) and `https://your-domain.com/api/*` (load-balanced across `gateway` x2 replicas -> horizontally scaled microservices + `auth-service` x2 replicas).
- **Private Data Plane**: PostgreSQL (`max_connections=300`), Redis (`appendonly yes`), and Kafka run exclusively inside the isolated Docker bridge network with persistent volumes (`postgres_data`, `redis_data`, `ai_scans`) and JSON log rotation (`20MB x 5`).
- **Rate Limiting & Security Headers**: Nginx enforces `server_tokens off`, `X-Frame-Options: SAMEORIGIN`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, OTP endpoint rate limiting (`6 req/min/IP`), API rate limiting (`50 req/s/IP`), and `25MB` upload limit for vision scans & OCR docs.

---

## 2. Pre-Deployment Checklist (Before Going Public)
1. **Rotate Credentials in `.env`**:
   - Set strong random values for `DB_PASSWORD` (24+ chars) and `JWT_SECRET` (48+ random hex/base64 chars).
   - Add your live **Gmail SMTP App Password** (`SMTP_HOST`, `SMTP_USERNAME`, `SMTP_PASSWORD`), **Twilio Sender Number** (`TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM_NUMBER`), and **Gemini/OpenAI/Data.gov.in** API keys.
2. **Firewall Setup (Linux VPS / Cloud VM)**:
   - Allow ONLY TCP ports `22` (SSH), `80` (HTTP), and `443` (HTTPS) in your cloud security group / UFW firewall.

---

## 3. Deploy to Production Server (Ubuntu / Cloud VM / Docker Host)
```bash
# On your VPS (e.g. Ubuntu 24.04 with Docker Engine & Compose plugin):
git clone <your-repo-url> shetisutra && cd shetisutra
cp .env.example .env
# Edit .env with strong production DB_PASSWORD, JWT_SECRET, SMTP, Twilio, and GEMINI_API_KEY

# Validate and build sequentially:
docker compose -f docker-compose.prod.yml config --quiet
docker compose -f docker-compose.prod.yml build auth-service ai-service gateway frontend
docker compose -f docker-compose.prod.yml up -d
```

On Windows hosts, run the automated staged rollout script directly:
```powershell
.\deploy-prod.ps1
```

---

## 4. Enable HTTPS (SSL/TLS) with Let's Encrypt
1. Point your domain DNS `A` record (e.g. `shetisutra.in`) to your server's public IP.
2. Issue certificates into `./docker/certs`:
   ```bash
   sudo certbot certonly --webroot -w ./docker/certbot -d shetisutra.in -d www.shetisutra.in
   cp /etc/letsencrypt/live/shetisutra.in/fullchain.pem ./docker/certs/
   cp /etc/letsencrypt/live/shetisutra.in/privkey.pem ./docker/certs/
   ```
3. Uncomment the HTTPS `listen 443 ssl http2;` block inside `docker/nginx/nginx.prod.conf` and reload nginx:
   ```bash
   docker compose -f docker-compose.prod.yml restart nginx
   ```

*(Alternatively, expose port `80` behind Cloudflare Tunnel / AWS ALB / Render / Railway TLS termination with zero manual certificate management.)*

---

## 5. Automated PostgreSQL Backups
Back up all 9 databases nightly to a compressed dump:
```bash
docker compose -f docker-compose.prod.yml exec -T postgres pg_dumpall -U "$DB_USER" | gzip > "backup-$(date +%F).sql.gz"
```
