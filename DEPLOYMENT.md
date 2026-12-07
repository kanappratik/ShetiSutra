# ShetiSutra Deployment Guide — Local Docker + Vercel (Frontend) + Render (Backend)

ShetiSutra runs identically in **Local Docker** and in **Free Managed Cloud (Vercel + Render + Neon + Upstash)** with zero AWS or Azure dependencies.

---

## 1. Local Docker Deployment (Already Working Out-of-the-Box)
```powershell
cd d:\ShetiSutra
cp .env.example .env
# Set ADMIN_EMAIL, SMTP_USERNAME, SMTP_PASSWORD (Gmail 16-char App Password), and JWT_SECRET in .env
docker compose up -d --build
```
- **App URL**: `http://localhost:80` (same-origin Next.js SSR + `/api/*` via Nginx -> Gateway x2 -> Services)
- **Admin Console (`/admin`)**: Sign in with the registered account whose email matches `ADMIN_EMAIL` (defaults to `SMTP_USERNAME`). Admins can inspect uploaded docs/data, mark users verified, or remove users with an automatic audit email sent directly to the Admin's own inbox.

---

## 2. Deploy Backend + Databases on Render (Free Tier)
1. **Free PostgreSQL (Neon.tech or Supabase)**:
   - Create databases `shetisutra_auth` (and `shetisutra_advisory`, `shetisutra_weather`, `shetisutra_irrigation`, `shetisutra_market`, `shetisutra_finance`, `shetisutra_schemes`, `shetisutra_analytics`, `shetisutra_ai` on your Postgres host).
2. **Free Redis (Upstash.com)**:
   - Copy `REDIS_HOST`, `REDIS_PORT`, `REDIS_PASSWORD` (`REDIS_SSL=true`).
3. **Push to GitHub & Import Blueprint (`render.yaml`) on Render**:
   - Connect your GitHub repository in **Render Dashboard -> Blueprints -> New Blueprint Instance** (`render.yaml`).
   - Fill the prompted secret environment variables:
     - `JWT_SECRET` (same 32+ char key across all services)
     - `DB_HOST`, `DB_USER`, `DB_PASSWORD`, `DB_PARAMS=?sslmode=require`
     - `REDIS_HOST`, `REDIS_PORT`, `REDIS_PASSWORD`, `REDIS_SSL=true`
     - `ADMIN_EMAIL`, `SMTP_USERNAME`, `SMTP_PASSWORD`, `SMTP_FROM`
     - Service URLs in `shetisutra-gateway` (`AUTH_SERVICE_URL=https://shetisutra-auth-service.onrender.com`, `AI_SERVICE_URL=https://shetisutra-ai-service.onrender.com`, plus any additional microservices deployed with `--build-arg MODULE=<service>`).
   - For domain services that include Kafka (`advisory`, `analytics`, `finance`), set `KAFKA_ENABLED=false` on Render Free Tier so they boot cleanly without a Kafka broker.

---

## 3. Deploy Frontend on Vercel (Hobby Free Tier)
1. Import the same GitHub repository in **Vercel -> Add New Project**.
2. Set **Root Directory** to `frontend` (uses [frontend/vercel.json](frontend/vercel.json) + [frontend/next.config.mjs](frontend/next.config.mjs)).
3. Add **one** Environment Variable in Vercel Project Settings -> Environment Variables:
   - `INTERNAL_GATEWAY_URL` = `https://<your-render-gateway-service>.onrender.com`
   *(Next.js server rewrites automatically proxy `/api/:path*` to your Render Gateway with zero CORS issues — or set `NEXT_PUBLIC_API_URL` if calling Gateway directly.)*
4. Click **Deploy**.
   Every request works cleanly across both `http://localhost:80` (local) and `https://<your-app>.vercel.app` (deployed)!
