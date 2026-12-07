# ShetiSutra — Smart Farming Companion

ShetiSutra is an event-driven, multilingual (`मराठी`, `हिन्दी`, `English`), offline-capable smart farming platform built for Indian farmers using Next.js, Java Spring Boot microservices, Python FastAPI + OpenCV + Tesseract OCR, PostgreSQL, Apache Kafka, Redis, JWT, and Docker.

## Architecture & Services

| Service | Tech | Port | Route via Gateway |
| --- | --- | --- | --- |
| `frontend` | Next.js 14, React 18, Tailwind, PWA | `3000` | — |
| `gateway` | Spring Cloud Gateway + JWT filter | `8080` | Entry point (`/api/health`) |
| `auth-service` | Spring Boot, JPA, PostgreSQL, BCrypt, JWT | `8081` | `/api/auth/**` |
| `advisory-service` | Spring Boot, Redis, Kafka (`disease.detected`), `@Scheduled` | `8082` | `/api/advisory/**` |
| `weather-service` | Spring Boot, Open-Meteo, Redis, Kafka (`weather.alert`) | `8083` | `/api/weather/**` |
| `irrigation-service` | Spring Boot, Kafka (`irrigation.reading`), optional IoT | `8084` | `/api/irrigation/**` |
| `marketplace-service` | Spring Boot, Kafka, optional AGMARKNET (`DATA_GOV_API_KEY`) | `8085` | `/api/marketplace/**` |
| `finance-service` | Spring Boot, Kafka (`finance.recorded`, `marketplace.order`) | `8086` | `/api/finance/**` |
| `schemes-service` | Spring Boot, Redis, PostgreSQL | `8087` | `/api/schemes/**` |
| `analytics-service` | Spring Boot, Redis, Kafka consumer (all farm topics) | `8088` | `/api/analytics/**` |
| `ai-service` | Python, FastAPI, OpenCV, Tesseract OCR, Kafka | `8000` | `/api/disease/**` |

## Upgraded Capabilities
- **Phase 1–3 Core Modules**: Real DB-backed Dashboard (zero fabricated scores), Disease AI with live camera + symptoms/causes/prevention + low-confidence alert + downloadable report, Personalized Advisory (location, soil, weather, soil test), Weather (current + 7-day + rain probability + humidity + wind + spray window), Irrigation (stage-aware, water logs & savings, works without IoT sensors), Market Intelligence (AGMARKNET hook + verified local mandi logs + transport cost calculator), Finance (auto-categorization, crop-wise ledger, cost/acre, Receipt OCR), Government Schemes (eligibility, documents, instructions, deadlines), Analytics (real event-driven charts), GPS Boundary Polygon & Geodesic Acreage Calculator, Offline Sync Queue with error reporting, and Marathi/Hindi/English Voice Assistant.
- **Phase 4 Intelligent Features**: Automatic Farm Activity Planner, Smart Crop & Rotation Recommender, Soil Health Card OCR & Evaluation, Harvest Window Prediction, Receipt OCR Scanner, Personalized Agricultural Knowledge Assistant, and Printable Farm PDF Report Generator.

## Running with Docker Compose

1. Copy `.env.example` to `.env`:
   ```powershell
   Copy-Item .env.example .env
   ```
   *(Optional: set `DATA_GOV_API_KEY` from `data.gov.in` to enable live AGMARKNET mandi feeds.)*

2. Ensure Docker Desktop is running, then build and start:
   ```powershell
   docker compose up -d --build
   ```

3. Open [http://localhost:3000](http://localhost:3000). A demo farmer account is seeded automatically (`9876543210` / `farmer123`).

## External Integration Notes
- **AGMARKNET Live Mandi Prices**: Requires `DATA_GOV_API_KEY` in `.env`; without it, Market Intelligence clearly indicates external API integration is required and uses only farmer-recorded mandi entries.
- **IoT Sensors & Drone Hardware**: Physical sensor nodes and drone flight controllers are optional/not connected; irrigation planning and aerial RGB vigor analysis work via uploaded photos and farm records.
