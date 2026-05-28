"""
RoadSOS Feature Extractor

Extracts 11 physics-informed features from a raw [200, 7] IMU window.
This Python implementation is the canonical reference — the TypeScript
mobile version must produce identical numerical output.

Features:
  delta_v            — absolute speed change across window (m/s)
  peak_accel         — max resultant acceleration (m/s²)
  rms_accel          — RMS resultant acceleration (m/s²)
  impact_duration_ms — ms spent above 2g threshold
  dominant_freq      — FFT peak frequency of accel magnitude (Hz)
  pre_impact_speed   — speed at start of window (m/s)
  post_stillness     — stillness score in last 50 samples [0..1]
  impact_axis        — 'frontal' | 'lateral' | 'vertical'
  crash_energy       — ∫|accel| dt (trapezoid rule)
  lateral_g_max      — max |ay| (m/s²)
  vertical_g_max     — max |az| (m/s²)
"""

import numpy as np
from typing import Dict, Union


class FeatureExtractor:
    """
    Stateless feature extractor for IMU crash detection windows.

    Input window shape: [200, 7]
    Columns: [ax, ay, az, gx, gy, gz, speed_mps]
    """

    WINDOW_SIZE: int = 200          # 4 seconds at 50 Hz
    SAMPLE_RATE: int = 50           # Hz
    DT: float = 1.0 / 50           # seconds per sample
    G: float = 9.81                 # m/s² — 1 g
    IMPACT_THRESHOLD_G: float = 2.0 # g — threshold for impact duration
    STILLNESS_TAIL: int = 50        # samples to assess post-event stillness

    def extract(self, raw_window: np.ndarray) -> Dict[str, Union[float, str]]:
        """
        Extract all crash features from a single IMU window.

        Args:
            raw_window: np.ndarray of shape [200, 7], dtype float32 or float64

        Returns:
            dict with 11 named features
        """
        if raw_window.shape != (self.WINDOW_SIZE, 7):
            raise ValueError(
                f"Expected window shape ({self.WINDOW_SIZE}, 7), got {raw_window.shape}"
            )

        accel = raw_window[:, :3]   # ax, ay, az  [200, 3]
        gyro  = raw_window[:, 3:6]  # gx, gy, gz  [200, 3]
        speed = raw_window[:, 6]    # speed_mps   [200]

        return {
            "delta_v":            self._delta_v(speed),
            "peak_accel":         self._peak_accel(accel),
            "rms_accel":          self._rms_accel(accel),
            "impact_duration_ms": self._impact_duration(accel),
            "dominant_freq":      self._fft_peak(accel),
            "pre_impact_speed":   float(speed[0]),
            "post_stillness":     self._stillness_score(accel[-self.STILLNESS_TAIL:]),
            "impact_axis":        self._classify_axis(accel),
            "crash_energy":       self._crash_energy(raw_window),
            "lateral_g_max":      float(np.max(np.abs(accel[:, 1]))),
            "vertical_g_max":     float(np.max(np.abs(accel[:, 2]))),
        }

    # ──────────────────────────────────────────────────────────────────────────
    # Individual feature methods (public for unit testing)
    # ──────────────────────────────────────────────────────────────────────────

    def _delta_v(self, speed: np.ndarray) -> float:
        """Absolute speed change: |v_start − v_end| (m/s)."""
        return float(abs(speed[0] - speed[-1]))

    def _peak_accel(self, accel: np.ndarray) -> float:
        """Maximum resultant (L2) acceleration across the window."""
        return float(np.max(np.linalg.norm(accel, axis=1)))

    def _rms_accel(self, accel: np.ndarray) -> float:
        """Root-mean-square of the resultant acceleration."""
        return float(np.sqrt(np.mean(np.sum(accel ** 2, axis=1))))

    def _impact_duration(self, accel: np.ndarray) -> float:
        """
        Duration in milliseconds where resultant |accel| > 2g (impact zone).
        At 50 Hz, each sample = 20 ms.
        """
        magnitudes = np.linalg.norm(accel, axis=1)
        threshold = self.IMPACT_THRESHOLD_G * self.G
        above_threshold = magnitudes > threshold
        return float(np.sum(above_threshold) * (self.DT * 1000.0))

    def _fft_peak(self, accel: np.ndarray) -> float:
        """
        Dominant frequency in the resultant acceleration signal.
        Uses rfft; DC component (index 0) is skipped.
        """
        magnitude = np.linalg.norm(accel, axis=1)
        fft_coeffs = np.abs(np.fft.rfft(magnitude))
        freqs = np.fft.rfftfreq(len(magnitude), d=self.DT)
        # Skip DC (index 0); find peak in the rest
        peak_idx = int(np.argmax(fft_coeffs[1:])) + 1
        return float(freqs[peak_idx])

    def _stillness_score(self, tail_accel: np.ndarray) -> float:
        """
        Stillness of the last 50 samples.
        Returns 1.0 (perfectly still) → 0.0 (moving).
        std of resultant magnitude normalised by 1g.
        """
        std = float(np.std(np.linalg.norm(tail_accel, axis=1)))
        return float(max(0.0, 1.0 - std / self.G))

    def _classify_axis(self, accel: np.ndarray) -> str:
        """
        Identify which axis had the largest peak absolute acceleration.
        Returns 'frontal' (ax), 'lateral' (ay), or 'vertical' (az).
        """
        peak_per_axis = np.max(np.abs(accel), axis=0)   # [3]
        axis_idx = int(np.argmax(peak_per_axis))
        return ["frontal", "lateral", "vertical"][axis_idx]

    def _crash_energy(self, window: np.ndarray) -> float:
        """
        Integrate resultant acceleration over time using the trapezoid rule.
        Proxy for total kinetic energy transferred during event.
        Units: m/s (i.e. ∫|a| dt).
        """
        accel_mag = np.linalg.norm(window[:, :3], axis=1)
        return float(np.trapz(accel_mag, dx=self.DT))

    # ──────────────────────────────────────────────────────────────────────────
    # Batch extraction
    # ──────────────────────────────────────────────────────────────────────────

    def extract_batch(self, windows: np.ndarray) -> list:
        """
        Extract features from a batch [N, 200, 7].
        Returns a list of N feature dicts.
        """
        if windows.ndim != 3 or windows.shape[1:] != (self.WINDOW_SIZE, 7):
            raise ValueError(
                f"Expected shape (N, {self.WINDOW_SIZE}, 7), got {windows.shape}"
            )
        return [self.extract(windows[i]) for i in range(len(windows))]

    def to_vector(self, features: Dict[str, Union[float, str]]) -> np.ndarray:
        """
        Convert feature dict to a flat numeric vector (10 floats).
        'impact_axis' is one-hot encoded: [frontal, lateral, vertical].
        Output length: 13 (10 numeric + 3 one-hot axis).
        """
        axis_map = {"frontal": [1, 0, 0], "lateral": [0, 1, 0], "vertical": [0, 0, 1]}
        axis_ohe = axis_map.get(features["impact_axis"], [0, 0, 0])

        return np.array([
            features["delta_v"],
            features["peak_accel"],
            features["rms_accel"],
            features["impact_duration_ms"],
            features["dominant_freq"],
            features["pre_impact_speed"],
            features["post_stillness"],
            features["crash_energy"],
            features["lateral_g_max"],
            features["vertical_g_max"],
            *axis_ohe,
        ], dtype=np.float32)


# ──────────────────────────────────────────────────────────────────────────────
# Normalisation statistics (computed from training set)
# Used by the TypeScript port for consistent pre-processing
# ──────────────────────────────────────────────────────────────────────────────

FEATURE_STATS = {
    # mean, std per column in the vector returned by to_vector()
    # These are approximate values calibrated on synthetic data
    "delta_v":            {"mean": 8.5,   "std": 9.0},
    "peak_accel":         {"mean": 32.0,  "std": 50.0},
    "rms_accel":          {"mean": 18.0,  "std": 28.0},
    "impact_duration_ms": {"mean": 120.0, "std": 250.0},
    "dominant_freq":      {"mean": 5.0,   "std": 6.0},
    "pre_impact_speed":   {"mean": 11.0,  "std": 9.0},
    "post_stillness":     {"mean": 0.75,  "std": 0.30},
    "crash_energy":       {"mean": 70.0,  "std": 80.0},
    "lateral_g_max":      {"mean": 12.0,  "std": 25.0},
    "vertical_g_max":     {"mean": 12.0,  "std": 25.0},
}


if __name__ == "__main__":
    import sys, os
    sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
    from data.generator import simulate_frontal_crash, simulate_normal_driving

    extractor = FeatureExtractor()

    crash_window = simulate_frontal_crash(speed_kmh=80)
    normal_window = simulate_normal_driving()

    print("=== CRASH FEATURES ===")
    crash_feats = extractor.extract(crash_window)
    for k, v in crash_feats.items():
        print(f"  {k:25s}: {v}")

    print("\n=== NORMAL FEATURES ===")
    normal_feats = extractor.extract(normal_window)
    for k, v in normal_feats.items():
        print(f"  {k:25s}: {v}")

    print("\n=== VECTOR REPRESENTATION ===")
    vec = extractor.to_vector(crash_feats)
    print(f"  Shape: {vec.shape}, dtype: {vec.dtype}")
    print(f"  Values: {vec}")
    print("✓ Feature extractor OK")
