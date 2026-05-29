"""
Synthetic crash data generator for ML training.
Generates realistic [200, 7] sensor windows for 8 event types.
"""
import numpy as np
from typing import Tuple


def _base_window(speed_mps: float = 15.0) -> np.ndarray:
    """Generate a baseline normal driving window."""
    window = np.zeros((200, 7))
    # Normal driving: ~1g vertical + noise
    window[:, 2] = 9.81 + np.random.normal(0, 0.3, 200)  # az (gravity)
    window[:, 0] = np.random.normal(0, 0.5, 200)  # ax (forward)
    window[:, 1] = np.random.normal(0, 0.3, 200)  # ay (lateral)
    window[:, 3:6] = np.random.normal(0, 0.05, (200, 3))  # gyro
    window[:, 6] = speed_mps + np.random.normal(0, 0.2, 200)  # speed
    return window


def simulate_frontal_crash(speed_kmh: float = 60.0, noise: float = 0.1) -> np.ndarray:
    """High-speed frontal impact: spike in ax, speed drops to 0."""
    speed_mps = speed_kmh / 3.6
    window = _base_window(speed_mps)
    impact_at = 150  # Impact at sample 150 (3 seconds in)
    duration = 8  # ~160ms impact duration

    # Impact pulse (half-sine)
    for i in range(duration):
        t = i / duration * np.pi
        impulse = np.sin(t) * (speed_mps * 4.0)  # Strong deceleration
        window[impact_at + i, 0] -= impulse  # ax spike (deceleration)
        window[impact_at + i, 2] += np.sin(t) * 2.0  # az perturbation

    # Speed decays to 0 after impact
    window[impact_at:, 6] = np.maximum(0, speed_mps - np.linspace(0, speed_mps, 200 - impact_at))

    # Post-impact stillness
    window[impact_at + duration:, 0] = np.random.normal(0, 0.2, 200 - impact_at - duration)
    window[impact_at + duration:, 6] = 0.0

    return window + np.random.normal(0, noise, (200, 7))


def simulate_side_impact(speed_kmh: float = 40.0, noise: float = 0.1) -> np.ndarray:
    """Lateral impact: spike in ay."""
    speed_mps = speed_kmh / 3.6
    window = _base_window(speed_mps)
    impact_at = 140
    duration = 6

    for i in range(duration):
        t = i / duration * np.pi
        impulse = np.sin(t) * (speed_mps * 3.0)
        window[impact_at + i, 1] += impulse  # ay lateral spike

    window[impact_at:, 6] = np.maximum(0, speed_mps - np.linspace(0, speed_mps, 200 - impact_at))
    return window + np.random.normal(0, noise, (200, 7))


def simulate_rollover(initial_speed_kmh: float = 80.0, noise: float = 0.1) -> np.ndarray:
    """High-energy rollover: all axes spike, gyro very high."""
    speed_mps = initial_speed_kmh / 3.6
    window = _base_window(speed_mps)
    start = 120

    for i in range(60):
        t = i / 60.0
        roll_freq = 2 * np.pi * 1.5 * t  # ~1.5 Hz roll
        window[start + i, 0] = np.sin(roll_freq) * speed_mps * 2
        window[start + i, 1] = np.cos(roll_freq) * speed_mps * 2
        window[start + i, 2] = np.sin(roll_freq + 0.5) * 15 + 9.81
        window[start + i, 3] = np.sin(roll_freq) * 5.0  # gx high
        window[start + i, 4] = np.cos(roll_freq) * 5.0  # gy high
        window[start + i, 6] = speed_mps * max(0, 1 - t * 2)  # speed decays

    return window + np.random.normal(0, noise, (200, 7))


def simulate_rear_end(impact_speed_kmh: float = 30.0, noise: float = 0.1) -> np.ndarray:
    """Rear-end collision: positive ax spike (being hit from behind)."""
    speed_mps = impact_speed_kmh / 3.6
    window = _base_window(0)  # Was stationary
    impact_at = 155
    duration = 5

    for i in range(duration):
        t = i / duration * np.pi
        window[impact_at + i, 0] += np.sin(t) * speed_mps * 3.0

    return window + np.random.normal(0, noise, (200, 7))


def simulate_phone_drop(height_m: float = 1.0, surface: str = 'hard', noise: float = 0.05) -> np.ndarray:
    """Phone drop: single high-az spike, speed was 0."""
    window = _base_window(0)  # Stationary
    impact_at = 180
    # Fall acceleration then sudden stop
    impact_g = np.sqrt(2 * 9.81 * height_m) / 0.02 * (1.5 if surface == 'hard' else 0.6)

    window[impact_at, 2] = impact_g  # Single spike
    window[:impact_at, 2] = 0  # Free fall (weightless)

    return window + np.random.normal(0, noise, (200, 7))


def simulate_speed_bump(vehicle_speed_kmh: float = 40.0, noise: float = 0.05) -> np.ndarray:
    """Speed bump: moderate az spike, speed maintained."""
    speed_mps = vehicle_speed_kmh / 3.6
    window = _base_window(speed_mps)
    impact_at = 150
    duration = 4

    for i in range(duration):
        t = i / duration * np.pi
        window[impact_at + i, 2] = 9.81 + np.sin(t) * 3.5  # ~0.35g bump

    return window + np.random.normal(0, noise, (200, 7))


def simulate_hard_brake(initial_speed: float = 60.0, decel_g: float = 0.8, noise: float = 0.05) -> np.ndarray:
    """Hard braking: sustained ax deceleration."""
    speed_mps = initial_speed / 3.6
    window = _base_window(speed_mps)
    brake_start = 100
    brake_samples = min(int(speed_mps / (decel_g * 9.81 / 50)), 100)

    for i in range(brake_samples):
        window[brake_start + i, 0] = -decel_g * 9.81  # Sustained decel
        window[brake_start + i, 6] = max(0, speed_mps - (decel_g * 9.81 * i / 50))

    return window + np.random.normal(0, noise, (200, 7))


def simulate_normal_driving(duration_s: float = 4.0, avg_speed_kmh: float = 40.0, noise: float = 0.05) -> np.ndarray:
    """Normal driving: gravity + small variations."""
    return _base_window(avg_speed_kmh / 3.6) + np.random.normal(0, noise, (200, 7))


def generate_dataset(
    n_crash: int = 5000,
    n_normal: int = 15000,
    *,
    n_critical: int = None,
    n_probable: int = None,
    n_noise: int = None,
    verbose: bool = False,
    **kwargs,
) -> Tuple[np.ndarray, np.ndarray]:
    """
    Generate training dataset.
    Labels: 0=normal/noise, 1=probable, 2=critical

    Supports two calling conventions:
      - Old: generate_dataset(n_crash=5000, n_normal=15000)
      - New: generate_dataset(n_critical=400, n_probable=400, n_noise=1200)

    When new-style args are provided they take priority:
      n_crash  = n_critical + n_probable
      n_normal = n_noise
    """
    if any(v is not None for v in (n_critical, n_probable, n_noise)):
        n_critical = n_critical or 0
        n_probable = n_probable or 0
        n_noise = n_noise or 0
        n_crash = n_critical + n_probable
        n_normal = n_noise

    if verbose:
        print(f"Generating dataset: {n_crash} crash + {n_normal} normal events …")
    samples = []
    labels = []

    crash_generators = [
        (simulate_frontal_crash, 2, {'speed_kmh': 60}),
        (simulate_frontal_crash, 2, {'speed_kmh': 40}),
        (simulate_side_impact, 2, {'speed_kmh': 40}),
        (simulate_rollover, 2, {'initial_speed_kmh': 80}),
        (simulate_rear_end, 2, {'impact_speed_kmh': 30}),
        (simulate_frontal_crash, 1, {'speed_kmh': 25}),
        (simulate_side_impact, 1, {'speed_kmh': 25}),
    ]

    non_crash_generators = [
        (simulate_phone_drop, 0, {'height_m': 1.0, 'surface': 'hard'}),
        (simulate_phone_drop, 0, {'height_m': 0.5, 'surface': 'carpet'}),
        (simulate_speed_bump, 0, {'vehicle_speed_kmh': 40}),
        (simulate_hard_brake, 0, {'initial_speed': 60}),
        (simulate_normal_driving, 0, {'avg_speed_kmh': 40}),
        (simulate_normal_driving, 0, {'avg_speed_kmh': 20}),
    ]

    # Generate crash events
    per_type = n_crash // len(crash_generators)
    for gen_fn, label, kwargs in crash_generators:
        for _ in range(per_type):
            noise = np.random.uniform(0.05, 0.2)
            w = gen_fn(**kwargs, noise=noise)
            samples.append(w)
            labels.append(label)

    # Generate normal events
    per_type_normal = n_normal // len(non_crash_generators)
    for gen_fn, label, kwargs in non_crash_generators:
        for _ in range(per_type_normal):
            noise = np.random.uniform(0.02, 0.1)
            w = gen_fn(**kwargs, noise=noise)
            samples.append(w)
            labels.append(label)

    X = np.array(samples, dtype=np.float32)
    y = np.array(labels, dtype=np.int32)

    # Shuffle
    idx = np.random.permutation(len(X))
    return X[idx], y[idx]
