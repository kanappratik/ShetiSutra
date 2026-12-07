<#
.SYNOPSIS
  ShetiSutra Production Build, Preflight & Staged Rollout Script
#>
$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

Write-Host "1. Validating .env secrets..." -ForegroundColor Cyan
if (-not (Test-Path ".env")) {
  throw "Missing .env file! Copy .env.example to .env and set strong production secrets first."
}
$envText = Get-Content ".env" -Raw
if ($envText -match "JWT_SECRET=shetisutra-dev-secret") {
  Write-Warning "JWT_SECRET is still using the dev default. Rotate JWT_SECRET and DB_PASSWORD before internet exposure!"
}

Write-Host "2. Validating docker-compose.prod.yml..." -ForegroundColor Cyan
docker compose -f docker-compose.prod.yml config --quiet

Write-Host "3. Stopping running stack (keeping volumes safe)..." -ForegroundColor Cyan
docker compose -f docker-compose.prod.yml stop

Write-Host "4. Building services sequentially to protect host RAM..." -ForegroundColor Cyan
$services = @(
  "auth-service", "advisory-service", "weather-service", "irrigation-service",
  "marketplace-service", "finance-service", "schemes-service", "analytics-service",
  "ai-service", "gateway", "frontend"
)
foreach ($svc in $services) {
  Write-Host "   -> Building $svc..." -ForegroundColor Yellow
  docker compose -f docker-compose.prod.yml build $svc
  if ($LASTEXITCODE -ne 0) { throw "Build failed for $svc" }
}

Write-Host "5. Starting data plane (postgres, redis, kafka)..." -ForegroundColor Cyan
docker compose -f docker-compose.prod.yml up -d postgres redis kafka
Start-Sleep -Seconds 10

Write-Host "6. Starting microservices..." -ForegroundColor Cyan
docker compose -f docker-compose.prod.yml up -d auth-service advisory-service weather-service irrigation-service marketplace-service finance-service schemes-service analytics-service ai-service
Start-Sleep -Seconds 15

Write-Host "7. Starting edge tier (gateway, frontend, nginx)..." -ForegroundColor Cyan
docker compose -f docker-compose.prod.yml up -d gateway frontend nginx

Write-Host "8. Verifying live production health endpoint (http://127.0.0.1/nginx-health)..." -ForegroundColor Cyan
for ($i = 0; $i -lt 30; $i++) {
  try {
    $r = Invoke-WebRequest -UseBasicParsing -Uri "http://127.0.0.1/nginx-health" -TimeoutSec 5
    if ($r.StatusCode -eq 200) {
      Write-Host "PRODUCTION STACK LIVE & HEALTHY!" -ForegroundColor Green
      docker compose -f docker-compose.prod.yml ps --format "table {{.Name}}\t{{.Status}}\t{{.Ports}}"
      exit 0
    }
  } catch {}
  Start-Sleep -Seconds 3
}
throw "Production healthcheck timed out."
