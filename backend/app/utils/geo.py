"""Geospatial utility functions."""
from __future__ import annotations

import math
from typing import Tuple


EARTH_RADIUS_KM = 6371.0


def haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    """Return great-circle distance in km between two WGS84 points."""
    r = EARTH_RADIUS_KM
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lng2 - lng1)
    a = (
        math.sin(dphi / 2) ** 2
        + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2) ** 2
    )
    return 2 * r * math.asin(math.sqrt(a))


def bbox_from_center(
    lat: float, lng: float, radius_km: float
) -> Tuple[float, float, float, float]:
    """Return (south, west, north, east) bounding box for Overpass query."""
    delta_lat = radius_km / EARTH_RADIUS_KM * (180 / math.pi)
    delta_lng = radius_km / (EARTH_RADIUS_KM * math.cos(math.radians(lat))) * (
        180 / math.pi
    )
    return (lat - delta_lat, lng - delta_lng, lat + delta_lat, lng + delta_lng)


def distance_to_eta_minutes(distance_km: float, service_type: str) -> int:
    """Rough ETA estimate when OSRM is unavailable."""
    speeds = {
        "ambulance": 60.0,
        "hospital": 40.0,
        "police": 50.0,
        "fire_station": 45.0,
        "default": 40.0,
    }
    speed = speeds.get(service_type, speeds["default"])
    return max(1, int((distance_km / speed) * 60))


def mask_phone(phone: str) -> str:
    """Return partially masked phone number for bystander display."""
    if len(phone) <= 6:
        return phone
    return phone[:4] + "***" + phone[-4:]
