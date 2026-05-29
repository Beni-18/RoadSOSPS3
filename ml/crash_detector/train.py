"""
Training script for crash detection model.
Run: python -m crash_detector.train
"""
import os
import json
import sys
from pathlib import Path

try:
    import numpy as np
    import tensorflow as tf
    from tensorflow import keras
    TF_AVAILABLE = True
except ImportError:
    TF_AVAILABLE = False

_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(_ROOT))

from data.generator import generate_dataset
from crash_detector.model import build_model, compile_model


def train(
    n_crash: int = 5000,
    n_normal: int = 15000,
    epochs: int = 20,
    output_dir: str = "ml/models",
):
    if not TF_AVAILABLE:
        print("TensorFlow not available. Using quick_model.py instead.")
        return

    print(f"Generating dataset: {n_crash} crash + {n_normal} normal events...")
    X, y = generate_dataset(n_crash, n_normal)
    print(f"Dataset: {X.shape}, labels distribution: {dict(zip(*np.unique(y, return_counts=True)))}")

    # Split
    split = int(len(X) * 0.85)
    X_train, X_val = X[:split], X[split:]
    y_train, y_val = y[:split], y[split:]

    # Class weights (crash events are rarer in real world)
    class_counts = np.bincount(y_train)
    total = len(y_train)
    class_weights = {i: total / (len(class_counts) * c) for i, c in enumerate(class_counts)}
    print(f"Class weights: {class_weights}")

    # Build and compile
    model = build_model()
    model = compile_model(model)
    model.summary()

    # Callbacks
    callbacks = [
        keras.callbacks.EarlyStopping(
            monitor='val_accuracy', patience=5, restore_best_weights=True
        ),
        keras.callbacks.ReduceLROnPlateau(
            monitor='val_loss', factor=0.5, patience=3, min_lr=1e-5
        ),
    ]

    # Train
    history = model.fit(
        X_train, y_train,
        validation_data=(X_val, y_val),
        epochs=epochs,
        batch_size=64,
        class_weight=class_weights,
        callbacks=callbacks,
        verbose=1,
    )

    # Evaluate
    val_loss, val_acc = model.evaluate(X_val, y_val, verbose=0)
    print(f"\nValidation accuracy: {val_acc:.4f}")

    # Per-class metrics
    from sklearn.metrics import classification_report
    y_pred = np.argmax(model.predict(X_val), axis=1)
    print(classification_report(y_val, y_pred,
                               target_names=['noise', 'probable', 'critical']))

    # Export to TFLite
    os.makedirs(output_dir, exist_ok=True)
    export_tflite(model, X_train[:200], output_dir)

    # Save metadata
    metadata = {
        "version": "1.0",
        "input_shape": [1, 200, 7],
        "output_shape": [1, 3],
        "output_classes": ["noise", "probable", "critical"],
        "thresholds": {"critical": 0.85, "probable": 0.60, "possible": 0.35},
        "sampling_rate_hz": 50,
        "window_size": 200,
        "features": ["ax", "ay", "az", "gx", "gy", "gz", "speed_mps"],
        "val_accuracy": float(val_acc),
    }
    with open(f"{output_dir}/model_metadata.json", "w") as f:
        json.dump(metadata, f, indent=2)

    print(f"\nModel exported to {output_dir}/crash_detector_v1.tflite")
    return history


def export_tflite(model, calibration_data: "np.ndarray", output_dir: str):
    """Export model to INT8 quantized TFLite."""
    converter = tf.lite.TFLiteConverter.from_keras_model(model)
    converter.optimizations = [tf.lite.Optimize.DEFAULT]

    # INT8 quantization
    def representative_dataset():
        for i in range(min(200, len(calibration_data))):
            yield [calibration_data[i:i+1].astype(np.float32)]

    converter.representative_dataset = representative_dataset
    converter.target_spec.supported_ops = [tf.lite.OpsSet.TFLITE_BUILTINS_INT8]
    converter.inference_input_type = tf.float32
    converter.inference_output_type = tf.float32

    tflite_model = converter.convert()
    output_path = f"{output_dir}/crash_detector_v1.tflite"

    with open(output_path, "wb") as f:
        f.write(tflite_model)

    size_kb = len(tflite_model) / 1024
    print(f"TFLite model size: {size_kb:.1f} KB (target: < 1024 KB)")

    if size_kb > 1024:
        print("⚠️ Model exceeds 1MB target. Consider reducing LSTM units or Conv filters.")
    else:
        print(f"✅ Model size OK: {size_kb:.1f} KB")


# Alias for package-level import
train_model = train


if __name__ == "__main__":
    train()
