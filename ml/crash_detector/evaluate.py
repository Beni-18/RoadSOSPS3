"""
RoadSOS Model Evaluation & Benchmarking

Runs comprehensive evaluation on a trained model:
  - Per-class precision, recall, F1
  - Confusion matrix
  - ROC-AUC per class
  - Inference latency benchmark (CPU)
  - TFLite latency benchmark

Usage:
    python -m crash_detector.evaluate --model-path models/crash_detector_v1.tflite
    python -m crash_detector.evaluate --model-path models/crash_detector_v1_keras
"""

import argparse
import json
import os
import sys
import time
from pathlib import Path

import numpy as np

_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(_ROOT))


def evaluate_keras_model(model_path: str, n_samples: int = 2000) -> dict:
    """Full evaluation of a saved Keras model."""
    import tensorflow as tf
    from sklearn.metrics import (
        classification_report, confusion_matrix,
        roc_auc_score, precision_recall_fscore_support,
    )
    from data.generator import generate_dataset

    print(f"Loading Keras model from {model_path} …")
    model = tf.keras.models.load_model(model_path)

    print(f"Generating {n_samples} test samples …")
    n_each = n_samples // 3
    X, y = generate_dataset(
        n_critical=n_each, n_probable=n_each, n_noise=n_each, verbose=False
    )

    y_prob = model.predict(X, batch_size=256, verbose=0)
    y_pred = np.argmax(y_prob, axis=1)

    return _compute_metrics(y, y_pred, y_prob, "Keras")


def evaluate_tflite_model(tflite_path: str, n_samples: int = 500) -> dict:
    """Evaluate a TFLite model including latency benchmark."""
    import tensorflow as tf
    from sklearn.metrics import (
        confusion_matrix, precision_recall_fscore_support,
    )
    from data.generator import generate_dataset

    print(f"Loading TFLite model from {tflite_path} …")
    interpreter = tf.lite.Interpreter(model_path=tflite_path)
    interpreter.allocate_tensors()

    input_details  = interpreter.get_input_details()
    output_details = interpreter.get_output_details()

    print(f"  Input:  {input_details[0]['shape']} dtype={input_details[0]['dtype'].__name__}")
    print(f"  Output: {output_details[0]['shape']} dtype={output_details[0]['dtype'].__name__}")

    n_each = n_samples // 3
    X, y = generate_dataset(
        n_critical=n_each, n_probable=n_each, n_noise=n_each, verbose=False
    )

    # Check if quantised (INT8)
    input_dtype = input_details[0]["dtype"]
    is_int8 = (input_dtype == np.int8)

    def run_inference(window: np.ndarray) -> np.ndarray:
        inp = window[np.newaxis, ...].astype(np.float32)
        if is_int8:
            scale, zero_point = input_details[0]["quantization"]
            inp = (inp / scale + zero_point).astype(np.int8)
        interpreter.set_tensor(input_details[0]["index"], inp)
        interpreter.invoke()
        out = interpreter.get_tensor(output_details[0]["index"])
        if is_int8:
            scale, zero_point = output_details[0]["quantization"]
            out = (out.astype(np.float32) - zero_point) * scale
        return out[0]  # [3]

    # Benchmark latency
    print(f"\nBenchmarking inference latency ({n_samples} runs) …")
    times = []
    y_prob_list = []
    for i in range(len(X)):
        t0 = time.perf_counter()
        prob = run_inference(X[i])
        times.append((time.perf_counter() - t0) * 1000)
        y_prob_list.append(prob)

    y_prob = np.stack(y_prob_list, axis=0)
    y_pred = np.argmax(y_prob, axis=1)

    latency = {
        "mean_ms":   round(float(np.mean(times)), 2),
        "p50_ms":    round(float(np.percentile(times, 50)), 2),
        "p95_ms":    round(float(np.percentile(times, 95)), 2),
        "p99_ms":    round(float(np.percentile(times, 99)), 2),
        "max_ms":    round(float(np.max(times)), 2),
        "meets_15ms_target": bool(np.percentile(times, 95) < 15.0),
    }
    print(f"  Latency: mean={latency['mean_ms']}ms, "
          f"p95={latency['p95_ms']}ms, "
          f"{'✓ <15ms' if latency['meets_15ms_target'] else '✗ >15ms'}")

    # Model file size
    size_bytes = os.path.getsize(tflite_path)
    size_info = {
        "bytes": size_bytes,
        "kb": round(size_bytes / 1024, 1),
        "meets_1mb_target": size_bytes < 1_000_000,
    }
    print(f"  Size: {size_info['kb']} KB "
          f"{'✓ <1MB' if size_info['meets_1mb_target'] else '✗ >1MB'}")

    metrics = _compute_metrics(y, y_pred, y_prob, "TFLite")
    metrics["latency"] = latency
    metrics["model_size"] = size_info
    return metrics


def _compute_metrics(
    y_true: np.ndarray,
    y_pred: np.ndarray,
    y_prob: np.ndarray,
    label: str,
) -> dict:
    """Compute and print standard classification metrics."""
    from sklearn.metrics import (
        classification_report, confusion_matrix,
        roc_auc_score, precision_recall_fscore_support,
    )
    class_names = ["noise", "probable", "critical"]

    precision, recall, f1, support = precision_recall_fscore_support(
        y_true, y_pred, average=None, labels=[0, 1, 2], zero_division=0
    )
    accuracy = float(np.mean(y_pred == y_true))

    # ROC-AUC (one-vs-rest)
    try:
        from sklearn.preprocessing import label_binarize
        y_bin = label_binarize(y_true, classes=[0, 1, 2])
        auc = roc_auc_score(y_bin, y_prob, multi_class="ovr", average="macro")
    except Exception:
        auc = None

    metrics = {"model_type": label, "accuracy": round(accuracy, 4)}
    if auc is not None:
        metrics["roc_auc_macro"] = round(float(auc), 4)

    for i, cls in enumerate(class_names):
        metrics[cls] = {
            "precision": round(float(precision[i]), 4),
            "recall":    round(float(recall[i]),    4),
            "f1":        round(float(f1[i]),        4),
            "support":   int(support[i]),
        }
    metrics["confusion_matrix"] = confusion_matrix(y_true, y_pred).tolist()

    print(f"\n{'='*60}")
    print(f"  {label} Model Evaluation")
    print(f"{'='*60}")
    print(classification_report(y_true, y_pred, target_names=class_names, zero_division=0))
    if auc is not None:
        print(f"ROC-AUC (macro): {auc:.4f}")
    print(f"Confusion matrix:\n{confusion_matrix(y_true, y_pred)}")

    return metrics


def benchmark_feature_extractor(n_runs: int = 1000) -> dict:
    """Measure feature extraction latency."""
    sys.path.insert(0, str(_ROOT))
    from features.extractor import FeatureExtractor
    from data.generator import simulate_frontal_crash

    extractor = FeatureExtractor()
    window = simulate_frontal_crash()

    times = []
    for _ in range(n_runs):
        t0 = time.perf_counter()
        extractor.extract(window)
        times.append((time.perf_counter() - t0) * 1000)

    return {
        "n_runs":  n_runs,
        "mean_ms": round(float(np.mean(times)), 3),
        "p95_ms":  round(float(np.percentile(times, 95)), 3),
        "max_ms":  round(float(np.max(times)), 3),
    }


# ────────────────────────────────────────────────────────────────────────────
# CLI
# ────────────────────────────────────────────────────────────────────────────

def evaluate_model(model_path: str = None, output_json: str = None) -> dict:
    """Public API: evaluate model at path and optionally save results."""
    if model_path is None:
        model_path = str(_ROOT / "models" / "crash_detector_v1.tflite")

    if model_path.endswith(".tflite"):
        metrics = evaluate_tflite_model(model_path)
    else:
        metrics = evaluate_keras_model(model_path)

    print("\n--- Feature extractor latency ---")
    feat_latency = benchmark_feature_extractor()
    print(f"  mean={feat_latency['mean_ms']}ms, p95={feat_latency['p95_ms']}ms")
    metrics["feature_extractor_latency"] = feat_latency

    if output_json:
        with open(output_json, "w") as f:
            json.dump(metrics, f, indent=2)
        print(f"\nMetrics saved → {output_json}")

    return metrics


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Evaluate RoadSOS crash detector")
    parser.add_argument("--model-path", type=str, default=None,
                        help="Path to .tflite or Keras saved model directory")
    parser.add_argument("--output-json", type=str, default=None,
                        help="Save evaluation results to this JSON file")
    parser.add_argument("--n-samples", type=int, default=500)
    args = parser.parse_args()

    metrics = evaluate_model(args.model_path, args.output_json)
    print(f"\n✓ Evaluation complete — accuracy: {metrics.get('accuracy', 'N/A')}")
