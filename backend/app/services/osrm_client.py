"""OSRM routing client with haversine fallback."""
from __future__ import annotations

import structlog
import httpx

from app.config import settings
from app.utils.geo import haversine_km, distance_to_eta_minutes

log = structlog.get_logger()


class OSRMClient:
    """Async OSRM client. Falls back to haversine distance if unavailable or unconfigured."""

    TIMEOUT = 3.0  # seconds

    def __init__(self, base_url: str = "") -> None:
        self.base_url = base_url or settings.osrm_base_url

    @property
    def _is_configured(self) -> bool:
        """Return True only if a non-empty OSRM base URL is set."""
        return bool(self.base_url and self.base_url.strip())

    async def get_eta_minutes(
        self,
        origin_lat: float,
        origin_lng: float,
        dest_lat: float,
        dest_lng: float,
        service_type: str = "driving",
    ) -> tuple[float, int]:
        """
        Returns (distance_km, eta_minutes).
        Uses OSRM if configured and available, haversine fallback otherwise.
        """
        if self._is_configured:
            try:
                coords = f"{origin_lng},{origin_lat};{dest_lng},{dest_lat}"
                url = f"{self.base_url}/route/v1/driving/{coords}"
                async with httpx.AsyncClient(timeout=self.TIMEOUT) as client:
                    resp = await client.get(
                        url,
                        params={"overview": "false", "steps": "false"},
                    )
                    if resp.status_code == 200:
                        data = resp.json()
                        route = data["routes"][0]
                        distance_km = round(route["distance"] / 1000, 2)
                        eta_minutes = max(1, int(route["duration"] / 60))
                        return distance_km, eta_minutes
            except Exception as exc:
                log.debug("osrm_unavailable", error=str(exc))

        # Haversine fallback
        distance_km = round(haversine_km(origin_lat, origin_lng, dest_lat, dest_lng), 2)
        eta_minutes = distance_to_eta_minutes(distance_km, service_type)
        return distance_km, eta_minutes

    async def get_batch_etas(
        self,
        origin_lat: float,
        origin_lng: float,
        destinations: list[dict],
    ) -> list[dict]:
        """Enrich a list of service dicts with distance_km and eta_minutes."""
        results = []
        for dest in destinations:
            try:
                dist, eta = await self.get_eta_minutes(
                    origin_lat,
                    origin_lng,
                    dest["lat"],
                    dest["lng"],
                    service_type=dest.get("type", "driving"),
                )
                results.append({**dest, "distance_km": dist, "eta_minutes": eta})
            except Exception as exc:
                # Never crash the batch — fall back to haversine for this destination
                log.warning("osrm_batch_item_failed", error=str(exc))
                dist = round(haversine_km(origin_lat, origin_lng, dest["lat"], dest["lng"]), 2)
                eta = distance_to_eta_minutes(dist, dest.get("type", "driving"))
                results.append({**dest, "distance_km": dist, "eta_minutes": eta})
        return sorted(results, key=lambda x: x["eta_minutes"])
