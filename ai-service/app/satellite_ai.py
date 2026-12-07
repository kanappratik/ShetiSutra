from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
import threading
import time
from typing import Any

import httpx

_CACHE_LOCK = threading.Lock()
_TELEMETRY_CACHE: dict[tuple[float, float], tuple[float, dict[str, Any]]] = {}
_CACHE_TTL_SECONDS = 300.0


def _fetch_stac(lat: float, lon: float) -> tuple[list[dict], str]:
    now = datetime.now(timezone.utc)
    start_date = (now - timedelta(days=45)).strftime("%Y-%m-%dT00:00:00Z")
    end_date = now.strftime("%Y-%m-%dT23:59:59Z")
    scenes: list[dict] = []
    stac_status = "External Satellite API (Element84 Sentinel-2 STAC)"
    try:
        payload = {
            "collections": ["sentinel-2-l2a"],
            "intersects": {"type": "Point", "coordinates": [float(lon), float(lat)]},
            "datetime": f"{start_date}/{end_date}",
            "limit": 4,
            "sortby": [{"field": "properties.datetime", "direction": "desc"}],
        }
        with httpx.Client(timeout=4.0) as client:
            resp = client.post("https://earth-search.aws.element84.com/v1/search", json=payload)
            if resp.status_code == 200:
                features = resp.json().get("features", [])
                for feat in features:
                    props = feat.get("properties", {})
                    scenes.append(
                        {
                            "sceneId": feat.get("id"),
                            "acquiredAt": str(props.get("datetime", ""))[:10],
                            "cloudCoverPct": round(float(props.get("eo:cloud_cover", 0.0)), 1),
                            "platform": props.get("platform", "sentinel-2"),
                        }
                    )
            else:
                stac_status = f"Satellite STAC HTTP {resp.status_code}"
    except Exception:
        stac_status = "Satellite STAC Unavailable Offline — Using Local Scans & Weather Telemetry"
    return scenes, stac_status


def _fetch_open_meteo(lat: float, lon: float) -> tuple[dict[str, Any], str]:
    telemetry: dict[str, Any] = {}
    meteo_status = "External Weather/Soil Telemetry (Open-Meteo)"
    try:
        url = (
            f"https://api.open-meteo.com/v1/forecast?latitude={lat}&longitude={lon}"
            "&current=temperature_2m,relative_humidity_2m,wind_speed_10m,precipitation"
            "&daily=et0_fao_evapotranspiration,precipitation_sum,temperature_2m_max"
            "&hourly=soil_moisture_0_to_7cm&forecast_days=5&timezone=auto"
        )
        with httpx.Client(timeout=4.0) as client:
            r = client.get(url)
            if r.status_code == 200:
                data = r.json()
                curr = data.get("current", {})
                daily = data.get("daily", {})
                hourly_sm = [v for v in data.get("hourly", {}).get("soil_moisture_0_to_7cm", []) if v is not None]
                telemetry = {
                    "tempC": curr.get("temperature_2m"),
                    "humidityPct": curr.get("relative_humidity_2m"),
                    "windKmh": curr.get("wind_speed_10m"),
                    "rainMmToday": (daily.get("precipitation_sum") or [0.0])[0],
                    "et0MmPerDay": (daily.get("et0_fao_evapotranspiration") or [4.5])[0],
                    "tempMax": (daily.get("temperature_2m_max") or [31.0])[0],
                    "surfaceSoilMoistureVwc": round(hourly_sm[0], 3) if hourly_sm else None,
                }
            else:
                meteo_status = f"Weather Telemetry HTTP {r.status_code}"
    except Exception:
        meteo_status = "Weather/Soil Telemetry Unavailable Offline"
    return telemetry, meteo_status


def fetch_satellite_and_telemetry(
    lat: float,
    lon: float,
    crop: str = "onion",
    drone_scans: list[dict] | None = None,
) -> dict[str, Any]:
    """Query Sentinel-2 STAC + Open-Meteo ET0 & soil moisture concurrently with 5-min geo cache."""
    cache_key = (round(float(lat), 2), round(float(lon), 2))
    now_ts = time.monotonic()

    cached_entry: dict[str, Any] | None = None
    with _CACHE_LOCK:
        hit = _TELEMETRY_CACHE.get(cache_key)
        if hit and (now_ts - hit[0]) < _CACHE_TTL_SECONDS:
            cached_entry = hit[1]

    if cached_entry is not None:
        scenes = cached_entry["sentinel2Scenes"]
        stac_status = cached_entry["satelliteSource"]
        telemetry = dict(cached_entry["telemetry"])
        meteo_status = cached_entry["telemetrySource"]
    else:
        with ThreadPoolExecutor(max_workers=2) as pool:
            f_stac = pool.submit(_fetch_stac, lat, lon)
            f_meteo = pool.submit(_fetch_open_meteo, lat, lon)
            scenes, stac_status = f_stac.result()
            telemetry, meteo_status = f_meteo.result()

        with _CACHE_LOCK:
            _TELEMETRY_CACHE[cache_key] = (
                now_ts,
                {
                    "sentinel2Scenes": scenes,
                    "satelliteSource": stac_status,
                    "telemetry": dict(telemetry),
                    "telemetrySource": meteo_status,
                },
            )

    latest_drone_ndvi = None
    if drone_scans:
        latest_drone_ndvi = drone_scans[0].get("estimatedNdvi")

    stress_flag = "Low"
    if telemetry.get("tempMax") and float(telemetry["tempMax"]) >= 37:
        stress_flag = "Thermal Heat Stress Watch"
    elif telemetry.get("surfaceSoilMoistureVwc") is not None and float(telemetry["surfaceSoilMoistureVwc"]) < 0.14:
        stress_flag = "Topsoil Dryness Stress"

    return {
        "crop": crop,
        "coordinates": {"latitude": lat, "longitude": lon},
        "satelliteSource": stac_status,
        "telemetrySource": meteo_status,
        "sentinel2Scenes": scenes,
        "telemetry": telemetry,
        "measuredDroneNdvi": latest_drone_ndvi,
        "vegetationHealthNote": (
            f"Latest drone CV NDVI = {latest_drone_ndvi}"
            if latest_drone_ndvi is not None
            else "Upload a field drone/top-view photo in Vision AI to compute plot NDVI alongside Sentinel-2 pass dates."
        ),
        "cropStressStatus": stress_flag,
    }
