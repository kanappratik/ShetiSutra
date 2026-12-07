# ShetiSutra Deployment Guide (Free Platforms Only — Zero AWS / Zero Azure)

## 1. Architecture Overview (Production Topology)
- **Single Public Ingress (`nginx`)**: Ports `80` / `443` serve Next.js SSR (`/`) and load-balanced API traffic (`/api/*` -> `gateway` x2 -> horizontally scaled microservices + `auth-service` x2 + `ai-service`).
- **Private Data Plane**: PostgreSQL (`max_connections=300`), Redis (`appendonly yes`), and Kafka run inside the Docker network with persistent volumes (`postgres_data`, `redis_data`, `ai_scans`).
- **Rate Limiting & Security Headers**: Nginx enforces `server_tokens off`, `X-Frame-Options`, `X-Content-Type-Options`, OTP rate limiting, and `25MB` upload limit for leaf scans and document OCR.

---

## 2. Option A — 100% Free Full-Stack Deployment via Oracle Cloud Free Tier (No AWS / No Azure)
Oracle Cloud Infrastructure (OCI) provides an **Always-Free Ampere A1 VM** (up to **4 ARM vCPU, 24 GB RAM, 200 GB SSD**, $0/month):
1. Create an **Always-Free Ubuntu 24.04 VM** and open TCP ports `80` and `443` in your VCN Security List.
2. Install Docker + Compose plugin and deploy all containers directly:
   ```bash
   git clone <your-github-repo-url> shetisutra && cd shetisutra
   cp .env.example .env
   # Edit .env with strong DB_PASSWORD, JWT_SECRET, SMTP credentials, and GEMINI_API_KEY
   docker compose -f docker-compose.prod.yml up -d --build
   ```

---

## 3. Option B — Free Managed Hosting Split (Vercel + Render + Neon + Upstash — No AWS / No Azure)
This repository includes ready-to-deploy configs (`frontend/vercel.json`, `firebase.json`, `.firebaserc` for `shetisutra-8e901`, and `render.yaml`):
1. **PostgreSQL (Free)**: Create a free database on **Neon.tech** (`0.5 GB` free tier) or **Supabase**.
2. **Redis (Free)**: Create a free serverless Redis instance on **Upstash.com**.
3. **Backend Services on Render (Free)**: Import [render.yaml](render.yaml) on **Render.com** (`runtime: docker`, `plan: free`), adding `DB_*`, `REDIS_*`, `JWT_SECRET`, and `SMTP_*` env vars.
4. **Frontend on Vercel (Free) or Firebase (`shetisutra-8e901`)**:
   - **Vercel**: Import the repo with Root Directory set to `frontend/` (`frontend/vercel.json` automatically proxies `/api/:path*` to your Render Gateway URL).
   - **Firebase App Hosting**: Use `.firebaserc` (`shetisutra-8e901`) + `firebase.json` and run `firebase deploy` after signing in (`firebase login`).

---

## 4. Option C — Instant Free Public HTTPS URL from Your Running Local Docker Stack (Zero Credit Card)
If your production stack is already running locally via `docker compose up -d`, expose it over free TLS using **Cloudflare Tunnel**:
```powershell
winget install Cloudflare.cloudflared
cloudflared tunnel --url http://localhost:80
```
Cloudflare outputs an instant public `https://*.trycloudflare.com` URL directly routed through `nginx` with zero AWS or Azure setup.

---

## 5. Automated PostgreSQL Backups
```bash
docker compose -f docker-compose.prod.yml exec -T postgres pg_dumpall -U "$DB_USER" | gzip > "backup-$(date +%F).sql.gz"
```
