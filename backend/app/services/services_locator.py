"""Emergency services locator — OSM Overpass + Redis cache."""
from __future__ import annotations

import hashlib
import json
from typing import Any, Dict, List, Optional

import httpx
import redis.asyncio as aioredis
import structlog

from app.config import settings
from app.services.osrm_client import OSRMClient
from app.utils.geo import bbox_from_center, haversine_km

log = structlog.get_logger()

CACHE_TTL_SECONDS = 3600  # 1 hour

OSM_TAGS = {
    "hospital": 'amenity"="hospital',
    "ambulance": 'emergency"="ambulance_station',
    "police": 'amenity"="police',
    "fire_station": 'amenity"="fire_station',
    "pharmacy": 'amenity"="pharmacy',
}

# Overpass Turbo query template
OVERPASS_QUERY = """
[out:json][timeout:25];
(
  node["amenity"="hospital"]({south},{west},{north},{east});
  way["amenity"="hospital"]({south},{west},{north},{east});
  node["amenity"="police"]({south},{west},{north},{east});
  node["amenity"="fire_station"]({south},{west},{north},{east});
  node["emergency"="ambulance_station"]({south},{west},{north},{east});
);
out center tags;
"""


def _cache_key(lat: float, lng: float, radius_km: float) -> str:
    raw = f"services:{lat:.3f}:{lng:.3f}:{radius_km}"
    return f"svc:{hashlib.md5(raw.encode()).hexdigest()[:12]}"


def _region_hash(lat: float, lng: float, radius_km: float) -> str:
    raw = f"{lat:.3f}:{lng:.3f}:{radius_km}"
    return "sha256-" + hashlib.sha256(raw.encode()).hexdigest()[:16]


def _osm_element_to_service(element: Dict[str, Any]) -> Optional[Dict[str, Any]]:
    tags = element.get("tags", {})
    lat = element.get("lat") or (element.get("center") or {}).get("lat")
    lng = element.get("lon") or (element.get("center") or {}).get("lon")
    if lat is None or lng is None:
        return None

    amenity = tags.get("amenity", "")
    emergency = tags.get("emergency", "")
    if "hospital" in amenity:
        svc_type = "hospital"
    elif "police" in amenity:
        svc_type = "police"
    elif "fire_station" in amenity:
        svc_type = "fire_station"
    elif "ambulance_station" in emergency:
        svc_type = "ambulance"
    else:
        svc_type = "other"

    return {
        "id": f"osm-{element.get('type', 'node')}-{element['id']}",
        "name": tags.get("name") or tags.get("operator") or svc_type.title(),
        "type": svc_type,
        "sub_type": tags.get("healthcare:speciality") or tags.get("emergency"),
        "lat": lat,
        "lng": lng,
        "phone": tags.get("phone") or tags.get("contact:phone"),
        "address": tags.get("addr:full")
        or ", ".join(
            filter(None, [tags.get("addr:street"), tags.get("addr:city")])
        )
        or None,
        "verified": False,
        "distance_km": None,
        "eta_minutes": None,
    }


class ServicesLocator:
    def __init__(
        self,
        redis: aioredis.Redis,
        osrm: Optional[OSRMClient] = None,
    ) -> None:
        self.redis = redis
        self.osrm = osrm or OSRMClient()

    async def get_nearby(
        self,
        lat: float,
        lng: float,
        radius_km: float = 25.0,
        types: Optional[List[str]] = None,
    ) -> tuple[List[Dict[str, Any]], bool]:
        """
        Return (services, cached) sorted by ETA.
        Tries Redis cache first, then Overpass API.
        """
        key = _cache_key(lat, lng, radius_km)
        cached_raw = await self.redis.get(key)
        if cached_raw:
            services = json.loads(cached_raw)
            if types:
                services = [s for s in services if s["type"] in types]
            return services, True

        services = await self._fetch_from_overpass(lat, lng, radius_km)
        services = await self.osrm.get_batch_etas(lat, lng, services)

        # Store full list in cache
        await self.redis.setex(key, CACHE_TTL_SECONDS, json.dumps(services))

        if types:
            services = [s for s in services if s["type"] in types]

        return services, False

    async def _fetch_from_overpass(
        self, lat: float, lng: float, radius_km: float
    ) -> List[Dict[str, Any]]:
        south, west, north, east = bbox_from_center(lat, lng, radius_km)
        query = OVERPASS_QUERY.format(
            south=south, west=west, north=north, east=east
        )
        try:
            async with httpx.AsyncClient(timeout=25.0) as client:
                resp = await client.post(settings.overpass_url, data={"data": query})
                if resp.status_code == 200:
                    data = resp.json()
                    services = []
                    for element in data.get("elements", []):
                        svc = _osm_element_to_service(element)
                        if svc:
                            dist = haversine_km(lat, lng, svc["lat"], svc["lng"])
                            if dist <= radius_km:
                                svc["distance_km"] = round(dist, 2)
                                services.append(svc)
                    return services
        except Exception as exc:
            log.warning("overpass_unavailable", error=str(exc))

        return []

    async def get_cache_dump(
        self, lat: float, lng: float, radius_km: float = 100.0
    ) -> tuple[List[Dict[str, Any]], str]:
        """Return full service dump for offline caching."""
        services, _ = await self.get_nearby(lat, lng, radius_km)
        region_hash = _region_hash(lat, lng, radius_km)
        return services, region_hash
