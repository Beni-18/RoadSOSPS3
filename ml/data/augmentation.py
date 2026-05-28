"""
RoadSOS Data Augmentation

Applies physics-consistent transformations to IMU windows for training robustness.
All augmentations preserve the physical plausibility of the sensor data.
"""

import numpy as np
from typing import Optional, Tuple


class ImuAugmenter:
    """
    Augmentation pipeline for [N, 200, 7] IMU windows.

    Columns: [ax, ay, az, gx, gy, gz, speed_mps]
    """

    def __init__(
        self,
        noise_std: float = 0.15,
        time_shift_max: int = 20,
        scale_range: Tuple[float, float] = (0.85, 1.15),
        flip_prob: float = 0.3,
        speed_noise_std: float = 0.5,
        seed: Optional[int] = None,
    ):
        self.noise_std = noise_std
        self.time_shift_max = time_shift_max
        self.scale_range = scale_range
        self.flip_prob = flip_prob
        self.speed_noise_std = speed_noise_std
        self.rng = np.random.default_rng(seed)

    # ──────────────────────────────────────────────────────────────────────────
    # Individual transforms
    # ──────────────────────────────────────────────────────────────────────────

    def add_sensor_noise(self, window: np.ndarray) -> np.ndarray:
        """Add Gaussian noise to all IMU channels (not speed)."""
        out = window.copy()
        out[:, :6] += self.rng.normal(0, self.noise_std, (window.shape[0], 6)).astype(np.float32)
        return out

    def time_shift(self, window: np.ndarray) -> np.ndarray:
        """Randomly shift the window in time (circular roll)."""
        shift = self.rng.integers(-self.time_shift_max, self.time_shift_max + 1)
        return np.roll(window, shift, axis=0)

    def amplitude_scale(self, window: np.ndarray) -> np.ndarray:
        """Scale acceleration and gyro channels by a random factor."""
        out = window.copy()
        scale = self.rng.uniform(*self.scale_range)
        out[:, :6] *= scale
        return out

    def axis_flip(self, window: np.ndarray) -> np.ndarray:
        """Randomly negate lateral (Y) axis — mirrors left/right symmetry."""
        out = window.copy()
        if self.rng.random() < self.flip_prob:
            out[:, 1] *= -1   # ay
            out[:, 4] *= -1   # gy
        return out

    def speed_noise(self, window: np.ndarray) -> np.ndarray:
        """Add small Gaussian noise to speed channel."""
        out = window.copy()
        out[:, 6] += self.rng.normal(0, self.speed_noise_std, window.shape[0]).astype(np.float32)
        out[:, 6] = np.clip(out[:, 6], 0, None)
        return out

    def gravity_rotation(self, window: np.ndarray, max_tilt_deg: float = 15.0) -> np.ndarray:
        """
        Simulate phone mounted at a slight tilt by rotating the gravity vector.
        Only applied to accelerometer channels.
        """
        out = window.copy()
        tilt = np.deg2rad(self.rng.uniform(-max_tilt_deg, max_tilt_deg))
        cos_t, sin_t = np.cos(tilt), np.sin(tilt)
        ax, az = out[:, 0].copy(), out[:, 2].copy()
        out[:, 0] = cos_t * ax - sin_t * az
        out[:, 2] = sin_t * ax + cos_t * az
        return out

    def dropout_channels(self, window: np.ndarray, p: float = 0.05) -> np.ndarray:
        """Randomly zero-out individual IMU channels to simulate sensor glitches."""
        out = window.copy()
        mask = self.rng.random(6) > p
        out[:, :6] *= mask.astype(np.float32)
        return out

    def mixup(
        self,
        window_a: np.ndarray,
        window_b: np.ndarray,
        label_a: int,
        label_b: int,
        alpha: float = 0.2,
    ) -> Tuple[np.ndarray, np.ndarray]:
        """
        MixUp augmentation.
        Returns mixed window and one-hot soft label (as float array).
        """
        lam = self.rng.beta(alpha, alpha)
        mixed = lam * window_a + (1 - lam) * window_b
        # Soft label
        label = np.zeros(3, dtype=np.float32)
        label[label_a] += lam
        label[label_b] += (1 - lam)
        return mixed.astype(np.float32), label

    # ──────────────────────────────────────────────────────────────────────────
    # Pipeline
    # ──────────────────────────────────────────────────────────────────────────

    def augment(self, window: np.ndarray, p_each: float = 0.5) -> np.ndarray:
        """
        Apply a randomised subset of augmentations with probability p_each.
        """
        out = window.copy()
        if self.rng.random() < p_each:
            out = self.add_sensor_noise(out)
        if self.rng.random() < p_each:
            out = self.time_shift(out)
        if self.rng.random() < p_each:
            out = self.amplitude_scale(out)
        if self.rng.random() < p_each:
            out = self.axis_flip(out)
        if self.rng.random() < p_each:
            out = self.speed_noise(out)
        if self.rng.random() < p_each * 0.5:
            out = self.gravity_rotation(out)
        if self.rng.random() < p_each * 0.3:
            out = self.dropout_channels(out)
        return out

    def augment_batch(self, X: np.ndarray, p_each: float = 0.5) -> np.ndarray:
        """Augment an entire batch [N, 200, 7]."""
        return np.stack([self.augment(X[i], p_each) for i in range(len(X))], axis=0)


# ──────────────────────────────────────────────────────────────────────────────
# Keras-compatible augmentation layer (optional, used during training)
# ──────────────────────────────────────────────────────────────────────────────

def get_augmentation_fn(augmenter: ImuAugmenter):
    """
    Returns a tf.data-compatible augmentation function.
    Wraps ImuAugmenter.augment as a numpy function for use in map().
    """
    import tensorflow as tf

    def _augment(x, y):
        x_aug = tf.numpy_function(
            func=lambda w: augmenter.augment(w).astype(np.float32),
            inp=[x],
            Tout=tf.float32,
        )
        x_aug.set_shape(x.shape)
        return x_aug, y

    return _augment


if __name__ == "__main__":
    aug = ImuAugmenter(seed=0)
    dummy = np.random.randn(200, 7).astype(np.float32)
    augmented = aug.augment(dummy)
    print(f"Input shape:  {dummy.shape}")
    print(f"Output shape: {augmented.shape}")

    batch = np.random.randn(32, 200, 7).astype(np.float32)
    batch_aug = aug.augment_batch(batch)
    print(f"Batch aug shape: {batch_aug.shape}")
    print("✓ Augmentation OK")
