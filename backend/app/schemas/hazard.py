"""Hazard Pydantic schemas."""
from __future__ import annotations

from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel


class HazardOut(BaseModel):
    id: str
    type: Optional[str] = None
    lat: Optional[float] = None
    lng: Optional[float] = None
    severity: int = 1
    reported_count: int = 1
    expires_at: Optional[datetime] = None


class HazardReport(BaseModel):
    type: str  # pothole | animal | accident | waterlogging
    lat: float
    lng: float
    severity: int = 1


class HazardReportResponse(BaseModel):
    hazard_id: str
    expires_at: datetime


class HazardsResponse(BaseModel):
    hazards: List[HazardOut]
