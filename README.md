# ShetiSutra — Smart Agriculture Platform

ShetiSutra is an event-driven, multilingual (`मराठी`, `हिन्दी`, `English`), offline-capable smart farming platform built with Next.js, Java Spring Boot microservices, Python FastAPI + OpenCV, PostgreSQL, Apache Kafka, Redis, JWT, and Docker.

## Architecture & Services

| Service | Tech | Port | Route via Gateway |
| --- | --- | --- | --- |
| `frontend` | Next.js 14, React 18, Tailwind, PWA | `3000` | — |
| `gateway` | Spring Cloud Gateway + JWT filter | `8080` | Entry point |
| `auth-service` | Spring Boot, JPA, PostgreSQL, BCrypt, JWT | `8081` | `/api/auth/**` |
| `advisory-service` | Spring Boot, Redis, Kafka consumer (`disease.detected`) | `8082` | `/api/advisory/**` |
| `weather-service` | Spring Boot, Open-Meteo, Redis, Kafka (`weather.alert`) | `8083` | `/api/weather/**` |
| `irrigation-service` | Spring Boot, Kafka (`irrigation.reading`), IoT sensors | `8084` | `/api/irrigation/**` |
| `marketplace-service` | Spring Boot, Kafka (`marketplace.listing`, `marketplace.order`) | `8085` | `/api/marketplace/**` |
| `finance-service` | Spring Boot, Kafka (`finance.recorded`, `marketplace.order`) | `8086` | `/api/finance/**` |
| `schemes-service` | Spring Boot, Redis, PostgreSQL | `8087` | `/api/schemes/**` |
| `analytics-service` | Spring Boot, Redis, Kafka consumer (all farm topics) | `8088` | `/api/analytics/**` |
| `ai-service` | Python, FastAPI, OpenCV, NumPy, Kafka (`disease.detected`) | `8000` | `/api/disease/**` |

## Running with Docker Compose

```bash
cp .env.example .env
docker compose up --build
```

Then open [http://localhost:3000](http://localhost:3000). A demo farmer account is seeded automatically (`9876543210` / `farmer123`).
