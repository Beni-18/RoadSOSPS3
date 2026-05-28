"""Severity scoring module."""


def score_to_tier(score: float) -> str:
    if score >= 0.85:
        return "critical"
    elif score >= 0.60:
        return "probable"
    elif score >= 0.35:
        return "possible"
    elif score >= 0.20:
        return "noise"
    return "noise"


class SeverityScorer:
    THRESHOLDS = {
        "critical": 0.85,
        "probable": 0.60,
        "possible": 0.35,
        "noise": 0.20,
    }

    def score(self, sensor_data: dict) -> float:
        """Score from sensor snapshot if ML score not available."""
        delta_v = sensor_data.get("delta_v", 0)
        peak_accel = sensor_data.get("peak_accel", 0)
        pre_speed = sensor_data.get("pre_impact_speed", 0)

        # Normalize components
        speed_score = min(pre_speed / 30, 1.0)  # 30 m/s = 108 km/h max
        accel_score = min(peak_accel / (5 * 9.81), 1.0)  # 5g max
        delta_v_score = min(delta_v / 20, 1.0)  # 20 m/s max

        return (accel_score * 0.4 + delta_v_score * 0.4 + speed_score * 0.2)

    def tier(self, score: float) -> str:
        return score_to_tier(score)
