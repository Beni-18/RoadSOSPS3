"""
Tests for services: severity scoring, tier classification, locator haversine.
Matches: backend/app/services/severity.py + backend/app/services/locator.py
"""
import pytest
from app.services.severity import SeverityScorer, score_to_tier
from app.services.locator import haversine_km


# ── score_to_tier standalone function ─────────────────────────────────────────

class TestScoreToTier:
    """Test the score_to_tier function thresholds."""

    def test_critical_high(self):
        assert score_to_tier(1.0) == "critical"

    def test_critical_boundary(self):
        assert score_to_tier(0.85) == "critical"

    def test_probable_high(self):
        assert score_to_tier(0.84) == "probable"

    def test_probable_boundary(self):
        assert score_to_tier(0.60) == "probable"

    def test_possible_high(self):
        assert score_to_tier(0.59) == "possible"

    def test_possible_boundary(self):
        assert score_to_tier(0.35) == "possible"

    def test_noise_high(self):
        assert score_to_tier(0.34) == "noise"

    def test_noise_boundary(self):
        assert score_to_tier(0.20) == "noise"

    def test_noise_below_threshold(self):
        assert score_to_tier(0.19) == "noise"

    def test_noise_zero(self):
        assert score_to_tier(0.0) == "noise"


# ── SeverityScorer class ─────────────────────────────────────────────────────

class TestSeverityScorer:
    """Test the SeverityScorer.score() method with sensor data."""

    def setup_method(self):
        self.scorer = SeverityScorer()

    def test_high_impact_critical(self):
        """High acceleration + delta_v + speed → critical score (≥0.85)."""
        sensor_data = {
            "delta_v": 20,        # max delta_v normalization
            "peak_accel": 49.05,  # 5g = 5 * 9.81
            "pre_impact_speed": 30,  # max speed normalization
        }
        score = self.scorer.score(sensor_data)
        assert score >= 0.85
        assert self.scorer.tier(score) == "critical"

    def test_medium_impact_probable(self):
        """Medium sensor readings → probable tier."""
        sensor_data = {
            "delta_v": 12,
            "peak_accel": 29.43,  # 3g
            "pre_impact_speed": 18,
        }
        score = self.scorer.score(sensor_data)
        assert 0.60 <= score < 0.85
        assert self.scorer.tier(score) == "probable"

    def test_low_impact_possible(self):
        """Low-moderate readings → possible tier."""
        sensor_data = {
            "delta_v": 8,
            "peak_accel": 19.62,  # 2g
            "pre_impact_speed": 12,
        }
        score = self.scorer.score(sensor_data)
        assert 0.35 <= score < 0.60
        assert self.scorer.tier(score) == "possible"

    def test_minimal_noise(self):
        """Very low readings → noise tier."""
        sensor_data = {
            "delta_v": 2,
            "peak_accel": 4.905,  # 0.5g
            "pre_impact_speed": 5,
        }
        score = self.scorer.score(sensor_data)
        assert score < 0.35
        assert self.scorer.tier(score) == "noise"

    def test_zero_readings(self):
        """All zeros → 0 score, noise tier."""
        sensor_data = {"delta_v": 0, "peak_accel": 0, "pre_impact_speed": 0}
        score = self.scorer.score(sensor_data)
        assert score == 0.0
        assert self.scorer.tier(score) == "noise"

    def test_empty_dict(self):
        """Empty dict → 0 score (defaults to 0 for missing keys)."""
        score = self.scorer.score({})
        assert score == 0.0

    def test_clamped_at_max(self):
        """Values exceeding max thresholds → clamped to 1.0 per component."""
        sensor_data = {
            "delta_v": 100,       # Way above 20 max
            "peak_accel": 200,    # Way above 5g
            "pre_impact_speed": 100,  # Way above 30 m/s
        }
        score = self.scorer.score(sensor_data)
        assert score == pytest.approx(1.0)

    def test_score_formula_weights(self):
        """Verify the 40/40/20 weighting: accel * 0.4 + delta_v * 0.4 + speed * 0.2."""
        # Only peak_accel at half max → 0.5 * 0.4 = 0.2
        score = self.scorer.score({"peak_accel": 24.525, "delta_v": 0, "pre_impact_speed": 0})
        assert score == pytest.approx(0.2, abs=0.01)

        # Only delta_v at half max → 0.5 * 0.4 = 0.2
        score = self.scorer.score({"peak_accel": 0, "delta_v": 10, "pre_impact_speed": 0})
        assert score == pytest.approx(0.2, abs=0.01)

        # Only speed at half max → 0.5 * 0.2 = 0.1
        score = self.scorer.score({"peak_accel": 0, "delta_v": 0, "pre_impact_speed": 15})
        assert score == pytest.approx(0.1, abs=0.01)


# ── Haversine distance (from locator.py) ──────────────────────────────────────

class TestHaversine:
    """Test haversine_km distance calculation."""

    def test_same_point_zero(self):
        """Same coordinates → 0 km."""
        assert haversine_km(13.0, 80.0, 13.0, 80.0) == 0.0

    def test_chennai_to_bangalore(self):
        """Chennai (13.08, 80.27) → Bangalore (12.97, 77.59) ≈ 290 km."""
        d = haversine_km(13.08, 80.27, 12.97, 77.59)
        assert 280 < d < 310

    def test_short_distance(self):
        """Two nearby points (~1 km apart)."""
        d = haversine_km(13.0827, 80.2707, 13.0917, 80.2707)
        assert 0.5 < d < 2.0

    def test_symmetric(self):
        """haversine(A, B) == haversine(B, A)."""
        d1 = haversine_km(13.0, 80.0, 14.0, 81.0)
        d2 = haversine_km(14.0, 81.0, 13.0, 80.0)
        assert d1 == pytest.approx(d2, abs=0.001)
