"""Severity scorer — maps sensor snapshot to severity tier."""
from __future__ import annotations

from typing import Optional


TIER_THRESHOLDS = {
    "critical": 0.85,
    "high": 0.60,
    "probable": 0.35,
    "possible": 0.20,
}


def score_to_tier(score: float) -> str:
    """Map a 0–1 ML severity score to a named tier."""
    if score >= TIER_THRESHOLDS["critical"]:
        return "critical"
    elif score >= TIER_THRESHOLDS["high"]:
        return "high"
    elif score >= TIER_THRESHOLDS["probable"]:
        return "probable"
    elif score >= TIER_THRESHOLDS["possible"]:
        return "possible"
    return "noise"


def compute_severity(
    score: Optional[float] = None,
    delta_v: Optional[float] = None,
    pre_impact_speed: Optional[float] = None,
) -> tuple[float, str]:
    """
    Compute severity score from available signals.
    If ML score is provided, use it directly.
    Otherwise derive a heuristic score from sensor data.
    """
    if score is not None:
        return round(score, 4), score_to_tier(score)

    # Heuristic fallback from raw sensor values
    derived = 0.0
    if delta_v is not None:
        # delta_v > 30 km/h strongly suggests crash
        derived = min(1.0, delta_v / 30.0) * 0.7
    if pre_impact_speed is not None:
        speed_factor = min(1.0, pre_impact_speed / 100.0) * 0.3
        derived = min(1.0, derived + speed_factor)

    return round(derived, 4), score_to_tier(derived)
