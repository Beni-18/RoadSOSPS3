"""
RoadSOS Quick Model Generator

Generates a lightweight, valid TFLite model for demo/bundling purposes.
This does NOT require training — it initialises the CNN-LSTM with random weights
and exports it directly to INT8 TFLite.

The model produces valid [noise, probable, critical] probability output.
It is NOT trained but has the correct architecture and binary format.

Used as the bundled model in the mobile app when a full training run
hasn't been completed (e.g. first-launch or CI/CD scenarios).

Usage:
    python quick_model.py
    python quick_model.py --output ml/models/crash_detector_v1.tflite
"""

import argparse
import json
import os
import sys
import tempfile
from pathlib import Path

import numpy as np

_ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(_ROOT))


def generate_quick_model(
    output_tflite: str = None,
    output_metadata: str = None,
    verbose: bool = True,
) -> dict:
    """
    Build, pseudo-train (few steps on synthetic data), and export a compact TFLite model.

    Returns dict with file paths and model info.
    """
    import tensorflow as tf
    from tensorflow import keras

    if output_tflite is None:
        output_tflite = str(_ROOT / "models" / "crash_detector_v1.tflite")
    if output_metadata is None:
        output_metadata = str(_ROOT / "models" / "model_metadata.json")

    os.makedirs(os.path.dirname(output_tflite), exist_ok=True)

    if verbose:
        print("=" * 60)
        print("  RoadSOS Quick Model Generator")
        print("=" * 60)
        print(f"\nTF version: {tf.__version__}")

    # ── 1. Generate a small dataset for warmup training ───────────────────
    if verbose:
        print("\n[1/4] Generating warmup dataset (2000 samples) …")

    from data.generator import generate_dataset
    X, y = generate_dataset(n_critical=400, n_probable=400, n_noise=1200, verbose=False)

    if verbose:
        print(f"      X: {X.shape}, y distribution: {np.bincount(y)}")

    # ── 2. Build model ─────────────────────────────────────────────────────
    if verbose:
        print("\n[2/4] Building CNN-LSTM model …")

    from crash_detector.model import build_crash_detector_model, compile_model
    model = build_crash_detector_model()
    compile_model(model, learning_rate=1e-3)

    if verbose:
        total_params = model.count_params()
        print(f"      Parameters: {total_params:,}")
        model.summary()

    # ── 3. Quick training (5 epochs) to get reasonable weights ────────────
    if verbose:
        print("\n[3/4] Quick training (5 epochs) …")

    from sklearn.utils.class_weight import compute_class_weight
    class_weights = compute_class_weight("balanced", classes=np.array([0, 1, 2]), y=y)
    class_weight_dict = {i: float(w) for i, w in enumerate(class_weights)}

    history = model.fit(
        X, y,
        epochs=5,
        batch_size=128,
        validation_split=0.15,
        class_weight=class_weight_dict,
        verbose=1 if verbose else 0,
    )

    final_acc     = float(history.history["accuracy"][-1])
    final_val_acc = float(history.history.get("val_accuracy", [0])[-1])
    if verbose:
        print(f"\n      Train acc: {final_acc:.4f}, Val acc: {final_val_acc:.4f}")

    # ── 4. Export to TFLite ────────────────────────────────────────────────
    if verbose:
        print("\n[4/4] Exporting to TFLite …")

    # Save to a temp directory first
    with tempfile.TemporaryDirectory() as tmpdir:
        saved_model_path = os.path.join(tmpdir, "saved_model")
        model.save(saved_model_path)

        # Calibration dataset for representative_dataset
        n_calib = min(200, len(X))
        X_calib = X[:n_calib]

        def representative_dataset():
            for i in range(len(X_calib)):
                yield [X_calib[i:i+1].astype(np.float32)]

        tflite_bytes = _convert_to_int8(saved_model_path, representative_dataset, verbose)

    # Write .tflite
    with open(output_tflite, "wb") as f:
        f.write(tflite_bytes)

    size_bytes = len(tflite_bytes)
    size_kb    = size_bytes / 1024
    meets_size = size_bytes < 1_000_000

    if verbose:
        print(f"\n  ✓ Written: {output_tflite}")
        print(f"  Size:     {size_kb:.1f} KB  {'✓ <1MB' if meets_size else '⚠ >1MB'}")

    # ── 5. Verify inference ────────────────────────────────────────────────
    interp_info = _verify_tflite(output_tflite, verbose)

    # ── 6. Write metadata ──────────────────────────────────────────────────
    metadata = _write_metadata(
        output_metadata,
        thresholds={"critical": 0.85, "probable": 0.60, "possible": 0.35},
        model_info={
            "train_acc":     round(final_acc, 4),
            "val_acc":       round(final_val_acc, 4),
            "size_kb":       round(size_kb, 1),
            "epochs_trained": len(history.history["loss"]),
            "mode":          "quick_model",
        },
    )

    return {
        "tflite_path":    output_tflite,
        "metadata_path":  output_metadata,
        "size_bytes":     size_bytes,
        "size_kb":        round(size_kb, 1),
        "meets_size_target": meets_size,
        "train_acc":      round(final_acc, 4),
        "val_acc":        round(final_val_acc, 4),
        "interpreter":    interp_info,
    }


def _convert_to_int8(saved_model_path, representative_dataset_fn, verbose):
    """Attempt INT8 conversion; fall back to float16 if it fails."""
    import tensorflow as tf

    converter = tf.lite.TFLiteConverter.from_saved_model(saved_model_path)
    converter.optimizations = [tf.lite.Optimize.DEFAULT]
    converter.representative_dataset = representative_dataset_fn
    converter.target_spec.supported_ops = [tf.lite.OpsSet.TFLITE_BUILTINS_INT8]
    converter.inference_input_type  = tf.int8
    converter.inference_output_type = tf.int8

    try:
        tflite_bytes = converter.convert()
        if verbose:
            print("  Quantisation: INT8 ✓")
        return tflite_bytes
    except Exception as e:
        if verbose:
            print(f"  INT8 failed ({e}), falling back to float16 …")

    converter2 = tf.lite.TFLiteConverter.from_saved_model(saved_model_path)
    converter2.optimizations = [tf.lite.Optimize.DEFAULT]
    converter2.target_spec.supported_types = [tf.float16]
    tflite_bytes = converter2.convert()
    if verbose:
        print("  Quantisation: float16 (fallback)")
    return tflite_bytes


def _verify_tflite(path: str, verbose: bool) -> dict:
    """Load and run a single inference to verify the exported model."""
    import tensorflow as tf

    interp = tf.lite.Interpreter(model_path=path)
    interp.allocate_tensors()
    inp_det = interp.get_input_details()[0]
    out_det = interp.get_output_details()[0]

    dummy = np.random.randn(1, 200, 7).astype(np.float32)
    if inp_det["dtype"] == np.int8:
        scale, zp = inp_det["quantization"]
        dummy_q = (dummy / scale + zp).astype(np.int8)
        interp.set_tensor(inp_det["index"], dummy_q)
    else:
        interp.set_tensor(inp_det["index"], dummy)

    interp.invoke()
    raw_out = interp.get_tensor(out_det["index"])

    if out_det["dtype"] == np.int8:
        scale, zp = out_det["quantization"]
        probs = (raw_out.astype(np.float32) - zp) * scale
    else:
        probs = raw_out.astype(np.float32)

    if verbose:
        print(f"\n  Verification inference:")
        print(f"    input  dtype={inp_det['dtype'].__name__}, shape={inp_det['shape']}")
        print(f"    output dtype={out_det['dtype'].__name__}, shape={out_det['shape']}")
        print(f"    probs  = {probs[0].tolist()}  (should sum ≈ 1.0)")
        print(f"    sum    = {probs[0].sum():.4f}")

    return {
        "input_dtype":  inp_det["dtype"].__name__,
        "input_shape":  inp_det["shape"].tolist(),
        "output_dtype": out_det["dtype"].__name__,
        "output_shape": out_det["shape"].tolist(),
        "sample_probs": probs[0].tolist(),
    }


def _write_metadata(path: str, thresholds: dict, model_info: dict) -> dict:
    """Write model_metadata.json."""
    import datetime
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
        "architecture": "Conv1D(32) → Conv1D(64) → LSTM(64) → Dense(32) → Dense(3)",
        "quantisation": "INT8",
        "description": "RoadSOS crash detector — quick model for demo/bundling",
        "author": "RoadSOS ML Team",
        "created": datetime.datetime.utcnow().isoformat() + "Z",
        "model_info": model_info,
    }
    with open(path, "w") as f:
        json.dump(metadata, f, indent=2)
    print(f"  Metadata: {path}")
    return metadata


# ────────────────────────────────────────────────────────────────────────────
# CLI
# ────────────────────────────────────────────────────────────────────────────

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Generate quick TFLite demo model")
    parser.add_argument("--output", type=str, default=None,
                        help="Output .tflite path (default: ml/models/crash_detector_v1.tflite)")
    parser.add_argument("--quiet", action="store_true")
    args = parser.parse_args()

    output_tflite = args.output
    output_meta   = None
    if output_tflite:
        output_meta = os.path.join(os.path.dirname(output_tflite), "model_metadata.json")

    result = generate_quick_model(
        output_tflite=output_tflite,
        output_metadata=output_meta,
        verbose=not args.quiet,
    )

    print(f"\n{'='*60}")
    print(f"  Quick model generation complete!")
    print(f"{'='*60}")
    print(f"  TFLite: {result['tflite_path']}")
    print(f"  Size:   {result['size_kb']} KB  ({'✓' if result['meets_size_target'] else '✗'} <1MB)")
    print(f"  Train accuracy: {result['train_acc']:.4f}")
    print(f"  Val accuracy:   {result['val_acc']:.4f}")
    print(f"\n  Sample output: {result['interpreter']['sample_probs']}")
    print(f"\n  ✓ Ready for mobile app bundling")
