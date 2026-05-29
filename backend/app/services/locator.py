"""
Services locator — finds nearby emergency services.

Strategy (in priority order):
  1. PostGIS spatial query via ST_DWithin (when db session provided)
  2. OSM Overpass API → OSRM ETA enrichment
  3. Hardcoded fallback seed services
"""
import asyncio
import math
import hashlib
import json
from typing import List, Dict, Optional

import httpx
import structlog
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings

log = structlog.get_logger()

# Try importing geoalchemy2 to check PostGIS availability at module level
try:
    from geoalchemy2.functions import ST_DWithin, ST_MakePoint, ST_SetSRID
    HAS_POSTGIS = True
except ImportError:
    HAS_POSTGIS = False

OSM_SERVICE_QUERIES = {
    'hospital': '["amenity"="hospital"]',
    'police': '["amenity"="police"]',
    'ambulance': '["emergency"="ambulance_station"]',
    'fire': '["amenity"="fire_station"]',
    'pharmacy': '["amenity"="pharmacy"]',
    'fuel': '["amenity"="fuel"]',
    'towing': '["emergency"="towing"]',
}

SEVERITY_PRIORITY = {
    'critical': ['hospital', 'ambulance', 'police'],
    'probable': ['hospital', 'ambulance', 'police', 'pharmacy'],
    'possible': ['hospital', 'police', 'pharmacy'],
    'noise': ['hospital'],
}


def haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    R = 6371.0
    d_lat = math.radians(lat2 - lat1)
    d_lng = math.radians(lng2 - lng1)
    a = (math.sin(d_lat / 2) ** 2
         + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2))
         * math.sin(d_lng / 2) ** 2)
    return R * 2 * math.asin(math.sqrt(a))


class ServicesLocator:
    async def get_nearby_services(
        self,
        lat: float,
        lng: float,
        severity: str = "critical",
        radius_km: float = 25,
        db: Optional[AsyncSession] = None,
    ) -> List[Dict]:
        """Fetch and rank emergency services by ETA or distance.

        If a database session is provided and PostGIS geometry columns exist,
        uses ST_DWithin for efficient spatial queries.  Otherwise falls back
        to the Overpass API + haversine distance approach.
        """
        service_types = SEVERITY_PRIORITY.get(severity, ['hospital', 'ambulance', 'police'])

        # ── Strategy 1: PostGIS spatial query ─────────────────────────
        if db is not None and HAS_POSTGIS:
            try:
                services = await self._query_postgis(db, lat, lng, radius_km, service_types)
                if services:
                    log.info("postgis_spatial_query", count=len(services))
                    return await self._rank_services(lat, lng, services)
            except Exception as e:
                log.warning("PostGIS query failed, falling back to Overpass", error=str(e))

        # ── Strategy 2: Overpass API ──────────────────────────────────
        try:
            services = await self._query_overpass(lat, lng, radius_km, service_types)
        except Exception as e:
            log.warning("Overpass query failed", error=str(e))
            services = self._get_fallback_services(lat, lng)

        return await self._rank_services(lat, lng, services)

    async def _rank_services(
        self, lat: float, lng: float, services: List[Dict]
    ) -> List[Dict]:
        """Calculate distances, add ETA, sort, and return top 10."""
        for svc in services:
            svc['distance_km'] = haversine_km(lat, lng, svc['lat'], svc['lng'])

        services = await self._add_eta(lat, lng, services)
        services.sort(key=lambda s: s.get('eta_minutes', s.get('distance_km', 99) * 2))
        return services[:10]

    # ── PostGIS spatial query ─────────────────────────────────────────
    async def _query_postgis(
        self,
        db: AsyncSession,
        lat: float,
        lng: float,
        radius_km: float,
        service_types: List[str],
    ) -> List[Dict]:
        """Query emergency_services using ST_DWithin on the geom column."""
        radius_m = radius_km * 1000

        # Build type filter
        type_placeholders = ", ".join([f":type_{i}" for i in range(len(service_types))])

        query = text(f"""
            SELECT id, name, type, sub_type, lat, lng, phone, address,
                   country_code, verified,
                   ST_Distance(
                       geom::geography,
                       ST_SetSRID(ST_MakePoint(:lng, :lat), 4326)::geography
                   ) AS distance_m
            FROM emergency_services
            WHERE geom IS NOT NULL
              AND type IN ({type_placeholders})
              AND ST_DWithin(
                  geom::geography,
                  ST_SetSRID(ST_MakePoint(:lng, :lat), 4326)::geography,
                  :radius_m
              )
            ORDER BY distance_m
            LIMIT 20
        """)

        params = {"lat": lat, "lng": lng, "radius_m": radius_m}
        for i, stype in enumerate(service_types):
            params[f"type_{i}"] = stype

        result = await db.execute(query, params)
        rows = result.fetchall()

        services = []
        for row in rows:
            services.append({
                "id": row.id,
                "name": row.name,
                "type": row.type,
                "lat": row.lat,
                "lng": row.lng,
                "phone": row.phone,
                "address": row.address,
                "verified": row.verified,
                "distance_km": (row.distance_m or 0) / 1000,
            })

        return services

    # ── Overpass API query ────────────────────────────────────────────
    async def _query_overpass(
        self, lat: float, lng: float, radius_km: float, service_types: List[str]
    ) -> List[Dict]:
        radius_m = int(radius_km * 1000)
        bbox = f"{lat - radius_km/111},{lng - radius_km/111},{lat + radius_km/111},{lng + radius_km/111}"

        # Build Overpass QL query
        union_parts = []
        for svc_type in service_types:
            query_filter = OSM_SERVICE_QUERIES.get(svc_type, '')
            if query_filter:
                union_parts.append(f'node{query_filter}(around:{radius_m},{lat},{lng});')
                union_parts.append(f'way{query_filter}(around:{radius_m},{lat},{lng});')

        if not union_parts:
            return []

        overpass_query = f"""
[out:json][timeout:10];
(
  {''.join(union_parts)}
);
out center 30;
"""

        async with httpx.AsyncClient(timeout=12.0) as client:
            resp = await client.post(
                settings.OVERPASS_API_URL,
                content=overpass_query,
                headers={"Content-Type": "text/plain"},
            )
            resp.raise_for_status()
            data = resp.json()

        services = []
        for element in data.get("elements", []):
            tags = element.get("tags", {})
            name = tags.get("name") or tags.get("name:en") or "Emergency Service"

            # Get coordinates
            if element["type"] == "way" and "center" in element:
                lat_s = element["center"]["lat"]
                lng_s = element["center"]["lon"]
            elif element["type"] == "node":
                lat_s = element.get("lat", lat)
                lng_s = element.get("lon", lng)
            else:
                continue

            # Classify type
            amenity = tags.get("amenity", "")
            emergency = tags.get("emergency", "")
            svc_type = (
                "hospital" if amenity == "hospital" else
                "police" if amenity == "police" else
                "ambulance" if emergency == "ambulance_station" else
                "fire" if amenity == "fire_station" else
                "pharmacy" if amenity == "pharmacy" else
                "fuel" if amenity == "fuel" else
                "other"
            )

            svc_id = f"osm-{element['type'][0]}{element['id']}"
            services.append({
                "id": svc_id,
                "name": name,
                "type": svc_type,
                "lat": lat_s,
                "lng": lng_s,
                "phone": tags.get("phone") or tags.get("contact:phone"),
                "address": tags.get("addr:street"),
                "verified": False,
            })

        return services

    async def _add_eta(self, orig_lat: float, orig_lng: float, services: List[Dict]) -> List[Dict]:
        """Add ETA via OSRM routing (best effort, timeout 3s)."""
        if not services:
            return services

        # Only do top 5 to avoid timeout
        top = services[:5]
        rest = services[5:]

        try:
            destinations = ";".join([f"{s['lng']},{s['lat']}" for s in top])
            url = (
                f"{settings.OSRM_BASE_URL}/table/v1/driving/"
                f"{orig_lng},{orig_lat};{destinations}"
                f"?sources=0&annotations=duration"
            )

            async with httpx.AsyncClient(timeout=3.0) as client:
                resp = await client.get(url)
                if resp.status_code == 200:
                    data = resp.json()
                    durations = data.get("durations", [[]])[0]
                    for i, svc in enumerate(top):
                        if i + 1 < len(durations) and durations[i + 1]:
                            svc["eta_minutes"] = max(1, round(durations[i + 1] / 60))

        except Exception as e:
            log.debug("OSRM unavailable, using distance ranking", error=str(e))
            # Estimate: 30 km/h average speed in emergency
            for svc in top:
                if "distance_km" in svc:
                    svc["eta_minutes"] = max(1, round(svc["distance_km"] / 30 * 60))

        return top + rest

    def _get_fallback_services(self, lat: float, lng: float) -> List[Dict]:
        """Return seed services when Overpass is unavailable."""
        return [
            {
                "id": "fallback-hospital-1",
                "name": "Nearest Hospital",
                "type": "hospital",
                "lat": lat + 0.01,
                "lng": lng + 0.01,
                "phone": "108",
                "address": "Emergency services",
                "verified": False,
            },
            {
                "id": "fallback-police-1",
                "name": "Police Control Room",
                "type": "police",
                "lat": lat - 0.01,
                "lng": lng - 0.01,
                "phone": "100",
                "address": "Police",
                "verified": False,
            },
        ]

