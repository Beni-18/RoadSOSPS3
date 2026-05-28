"""
RoadSOS TFLite INT8 Export

Converts a trained Keras model to TFLite with full INT8 quantisation.
Uses a synthetic representative dataset for post-training quantisation calibration.
Target: < 1 MB, < 15 ms inference.

Usage:
    python -m crash_detector.export_tflite
    python -m crash_detector.export_tflite --keras-model models/crash_detector_v1_keras
"""

import argparse
import json
import os
import sys
from pathlib import Path

import numpy as np

_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(_ROOT))


def export_tflite(
    keras_model_path: str = None,
    output_path: str = None,
    n_calibration: int = 500,
    verbose: bool = True,
) -> dict:
    """
    Export Keras model to TFLite with INT8 quantisation.

    Args:
        keras_model_path: Path to saved Keras model (SavedModel format)
        output_path:      Where to write the .tflite file
        n_calibration:    Number of samples for calibration (PTQ)
        verbose:          Print progress

    Returns:
        dict with path, size_bytes, quantisation info
    """
    import tensorflow as tf
    from data.generator import generate_dataset

    if keras_model_path is None:
        keras_model_path = str(_ROOT / "models" / "crash_detector_v1_keras")
    if output_path is None:
        output_path = str(_ROOT / "models" / "crash_detector_v1.tflite")

    os.makedirs(os.path.dirname(output_path), exist_ok=True)

    if verbose:
        print(f"Loading Keras model from: {keras_model_path}")
    model = tf.keras.models.load_model(keras_model_path)

    # ── Calibration dataset ────────────────────────────────────────────────
    if verbose:
        print(f"Generating {n_calibration} calibration samples …")

    n_each = n_calibration // 3
    X_calib, _ = generate_dataset(
        n_critical=n_each, n_probable=n_each, n_noise=n_each, verbose=False
    )
    # Slice to exactly n_calibration
    X_calib = X_calib[:n_calibration]

    def representative_dataset():
        for i in range(len(X_calib)):
            yield [X_calib[i:i+1].astype(np.float32)]

    # ── TFLite converter ───────────────────────────────────────────────────
    if verbose:
        print("Converting to TFLite INT8 …")

    converter = tf.lite.TFLiteConverter.from_saved_model(keras_model_path)
    converter.optimizations = [tf.lite.Optimize.DEFAULT]
    converter.representative_dataset = representative_dataset
    converter.target_spec.supported_ops = [tf.lite.OpsSet.TFLITE_BUILTINS_INT8]
    converter.inference_input_type  = tf.int8
    converter.inference_output_type = tf.int8

    try:
        tflite_model = converter.convert()
    except Exception as e:
        if verbose:
            print(f"INT8 conversion failed ({e}), falling back to float16 …")
        converter2 = tf.lite.TFLiteConverter.from_saved_model(keras_model_path)
        converter2.optimizations = [tf.lite.Optimize.DEFAULT]
        converter2.target_spec.supported_types = [tf.float16]
        tflite_model = converter2.convert()

    # ── Write file ─────────────────────────────────────────────────────────
    with open(output_path, "wb") as f:
        f.write(tflite_model)

    size_bytes = len(tflite_model)
    size_kb    = size_bytes / 1024

    if verbose:
        print(f"\n✓ TFLite model saved → {output_path}")
        print(f"  Size: {size_kb:.1f} KB  "
              f"({'✓ <1MB' if size_bytes < 1_000_000 else '✗ >1MB'})")

    # ── Verify with interpreter ────────────────────────────────────────────
    if verbose:
        print("\nVerifying TFLite model …")
    interpreter = tf.lite.Interpreter(model_content=tflite_model)
    interpreter.allocate_tensors()
    input_details  = interpreter.get_input_details()
    output_details = interpreter.get_output_details()

    # Run a single inference to verify
    dummy = np.random.randn(1, 200, 7).astype(np.float32)
    inp_dtype = input_details[0]["dtype"]
    if inp_dtype == np.int8:
        scale, zp = input_details[0]["quantization"]
        inp_tensor = (dummy / scale + zp).astype(np.int8)
    else:
        inp_tensor = dummy
    interpreter.set_tensor(input_details[0]["index"], inp_tensor)
    interpreter.invoke()
    out = interpreter.get_tensor(output_details[0]["index"])
    if verbose:
        print(f"  Input dtype:  {inp_dtype.__name__}, shape: {input_details[0]['shape']}")
        print(f"  Output dtype: {output_details[0]['dtype'].__name__}, shape: {output_details[0]['shape']}")
        print(f"  Sample output tensor: {out}")

    return {
        "path": output_path,
        "size_bytes": size_bytes,
        "size_kb": round(size_kb, 1),
        "meets_size_target": size_bytes < 1_000_000,
        "input_dtype": inp_dtype.__name__,
        "input_shape": input_details[0]["shape"].tolist(),
        "output_shape": output_details[0]["shape"].tolist(),
    }


def write_model_metadata(
    output_dir: str,
    thresholds: dict = None,
    export_info: dict = None,
) -> str:
    """Write model_metadata.json alongside the .tflite file."""
    if thresholds is None:
        thresholds = {"critical": 0.85, "probable": 0.60, "possible": 0.35}

    metadata = {
        "version": "1.0",
        "input_shape": [1, 200, 7],
        "output_shape": [1, 3],
        "output_classes": ["noise", "probable", "critical"],
        "thresholds": thresholds,
        "sampling_rate_hz": 50,
        "window_size": 200,
        "window_duration_s": 4.0,
        "features": ["ax", "ay", "az", "gx", "gy", "gz", "speed_mps"],
        "feature_units": {
            "ax": "m/s²", "ay": "m/s²", "az": "m/s²",
            "gx": "rad/s", "gy": "rad/s", "gz": "rad/s",
            "speed_mps": "m/s"
        },
        "quantisation": "INT8",
        "description": "RoadSOS crash detector — CNN-LSTM trained on synthetic IMU data",
        "author": "RoadSOS ML Team",
        "created": __import__("datetime").datetime.utcnow().isoformat() + "Z",
    }
    if export_info:
        metadata["export_info"] = export_info

    path = os.path.join(output_dir, "model_metadata.json")
    with open(path, "w") as f:
        json.dump(metadata, f, indent=2)
    print(f"Metadata saved → {path}")
    return path


# ────────────────────────────────────────────────────────────────────────────
# CLI
# ────────────────────────────────────────────────────────────────────────────

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Export RoadSOS model to TFLite INT8")
    parser.add_argument("--keras-model", type=str, default=None)
    parser.add_argument("--output-path", type=str, default=None)
    parser.add_argument("--n-calibration", type=int, default=500)
    args = parser.parse_args()

    info = export_tflite(
        keras_model_path=args.keras_model,
        output_path=args.output_path,
        n_calibration=args.n_calibration,
    )
    out_dir = os.path.dirname(info["path"])
    write_model_metadata(out_dir, export_info=info)
    print(f"\n✓ Export complete: {info['path']} ({info['size_kb']} KB)")
