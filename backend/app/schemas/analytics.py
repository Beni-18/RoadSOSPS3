from pydantic import BaseModel
from typing import List


class TimeDataPoint(BaseModel):
    date: str
    count: int


class SeverityDistribution(BaseModel):
    critical: int = 0
    high: int = 0
    probable: int = 0
    possible: int = 0
    false_positive: int = 0


class DispatchTimeTrend(BaseModel):
    date: str
    avg_seconds: float


class HourlyData(BaseModel):
    hour: int
    count: int


class RoadTypeData(BaseModel):
    road_type: str
    count: int


class PersonalAnalytics(BaseModel):
    total_incidents: int = 0
    incidents_this_month: int = 0
    avg_dispatch_seconds: float = 0.0
    safety_score: float = 100.0
    incidents_over_time: List[TimeDataPoint] = []
    severity_distribution: SeverityDistribution = SeverityDistribution()
    dispatch_time_trend: List[DispatchTimeTrend] = []
    incidents_by_hour: List[HourlyData] = []
    incidents_by_road_type: List[RoadTypeData] = []
    total_driving_hours: float = 0.0
    total_distance_km: float = 0.0
    false_positive_count: int = 0
