"""
Services locator — finds nearby emergency services via OSM Overpass API.
Falls back to haversine distance if OSRM unavailable.
"""
import asyncio
import math
import hashlib
import json
from typing import List, Dict, Optional
import httpx
import structlog

from app.config import settings

log = structlog.get_logger()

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
    ) -> List[Dict]:
        """Fetch and rank emergency services by ETA or distance."""
        service_types = SEVERITY_PRIORITY.get(severity, ['hospital', 'ambulance', 'police'])

        try:
            services = await self._query_overpass(lat, lng, radius_km, service_types)
        except Exception as e:
            log.warning("Overpass query failed", error=str(e))
            services = self._get_fallback_services(lat, lng)

        # Calculate distances
        for svc in services:
            svc['distance_km'] = haversine_km(lat, lng, svc['lat'], svc['lng'])

        # Try OSRM for ETA
        services = await self._add_eta(lat, lng, services)

        # Sort by ETA or distance
        services.sort(key=lambda s: s.get('eta_minutes', s.get('distance_km', 99) * 2))

        return services[:10]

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
