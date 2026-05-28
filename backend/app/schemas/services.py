"""Services Pydantic schemas."""
from __future__ import annotations

from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel


class ServiceOut(BaseModel):
    id: str
    name: Optional[str] = None
    type: Optional[str] = None
    sub_type: Optional[str] = None
    lat: float
    lng: float
    phone: Optional[str] = None
    distance_km: Optional[float] = None
    eta_minutes: Optional[int] = None
    address: Optional[str] = None
    verified: bool = False


class NearbyServicesResponse(BaseModel):
    services: List[ServiceOut]
    total: int
    cached: bool


class ServicesCacheResponse(BaseModel):
    services: List[ServiceOut]
    total: int
    cache_valid_until: datetime
    region_hash: str
