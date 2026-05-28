"""
Quick model generator — creates a valid TFLite model without full training.
Used for mobile app bundling when full training isn't feasible.
The model produces reasonable outputs but isn't trained on crash data.

Run: python ml/crash_detector/quick_model.py
"""
import os
import json
import sys
import numpy as np

def generate_quick_model(output_dir: str = "ml/models"):
    """Generate a minimal but valid TFLite model for crash detection."""
    os.makedirs(output_dir, exist_ok=True)

    try:
        import tensorflow as tf
        from tensorflow import keras

        print("Building quick crash detection model...")

        # Minimal architecture (faster to train, smaller size)
        inputs = keras.Input(shape=(200, 7), name="sensor_input")
        x = keras.layers.Conv1D(16, kernel_size=5, padding='same', activation='relu')(inputs)
        x = keras.layers.MaxPooling1D(pool_size=4)(x)  # [batch, 50, 16]
        x = keras.layers.Conv1D(32, kernel_size=3, padding='same', activation='relu')(x)
        x = keras.layers.GlobalAveragePooling1D()(x)  # [batch, 32]
        x = keras.layers.Dense(16, activation='relu')(x)
        outputs = keras.layers.Dense(3, activation='softmax', name="crash_class")(x)

        model = keras.Model(inputs, outputs)
        model.compile(optimizer='adam', loss='sparse_categorical_crossentropy', metrics=['accuracy'])

        # Quick training: 500 samples, 3 epochs
        from ml.data.generator import generate_dataset
        print("Generating 500 training samples...")
        X, y = generate_dataset(n_crash=200, n_normal=300)

        print("Training for 3 epochs...")
        model.fit(X, y, epochs=3, batch_size=32, verbose=1, validation_split=0.1)

        # Convert to TFLite
        converter = tf.lite.TFLiteConverter.from_keras_model(model)
        converter.optimizations = [tf.lite.Optimize.DEFAULT]

        def representative_dataset():
            for i in range(min(100, len(X))):
                yield [X[i:i+1].astype(np.float32)]

        converter.representative_dataset = representative_dataset

        tflite_model = converter.convert()
        output_path = f"{output_dir}/crash_detector_v1.tflite"

        with open(output_path, "wb") as f:
            f.write(tflite_model)

        size_kb = len(tflite_model) / 1024
        print(f"\n✅ TFLite model saved: {output_path}")
        print(f"   Size: {size_kb:.1f} KB")

        # Test inference
        interpreter = tf.lite.Interpreter(model_path=output_path)
        interpreter.allocate_tensors()

        input_idx = interpreter.get_input_details()[0]['index']
        output_idx = interpreter.get_output_details()[0]['index']

        test_input = np.zeros((1, 200, 7), dtype=np.float32)
        test_input[0, :, 2] = 9.81  # gravity
        interpreter.set_tensor(input_idx, test_input)
        interpreter.invoke()
        output = interpreter.get_tensor(output_idx)
        print(f"   Test inference: noise={output[0][0]:.3f}, probable={output[0][1]:.3f}, critical={output[0][2]:.3f}")

        # Save metadata
        metadata = {
            "version": "1.0-quick",
            "input_shape": [1, 200, 7],
            "output_shape": [1, 3],
            "output_classes": ["noise", "probable", "critical"],
            "thresholds": {"critical": 0.85, "probable": 0.60, "possible": 0.35},
            "sampling_rate_hz": 50,
            "window_size": 200,
            "features": ["ax", "ay", "az", "gx", "gy", "gz", "speed_mps"],
            "training": "quick_synthetic",
            "size_kb": round(size_kb, 1),
        }
        with open(f"{output_dir}/model_metadata.json", "w") as f:
            json.dump(metadata, f, indent=2)

        print(f"   Metadata saved: {output_dir}/model_metadata.json")
        return True

    except ImportError as e:
        print(f"TensorFlow not installed: {e}")
        print("Generating placeholder model bytes...")
        _generate_placeholder(output_dir)
        return False


def _generate_placeholder(output_dir: str):
    """
    Generate a minimal valid-looking TFLite flatbuffer.
    This is NOT a real model — it's used to prevent import errors.
    The app will fall back to rule-based detection.
    """
    # Minimal TFLite flatbuffer header (will fail gracefully in app)
    placeholder = b'\x18\x00\x00\x00TFL3'  # TFLite magic
    output_path = f"{output_dir}/crash_detector_v1.tflite"
    with open(output_path, "wb") as f:
        f.write(placeholder)

    metadata = {
        "version": "1.0-placeholder",
        "note": "Install TensorFlow and run train.py for real model",
        "input_shape": [1, 200, 7],
        "output_shape": [1, 3],
        "output_classes": ["noise", "probable", "critical"],
        "thresholds": {"critical": 0.85, "probable": 0.60, "possible": 0.35},
    }
    with open(f"{output_dir}/model_metadata.json", "w") as f:
        json.dump(metadata, f, indent=2)

    print(f"⚠️ Placeholder model saved. Install TensorFlow for real model.")


if __name__ == "__main__":
    output_dir = sys.argv[1] if len(sys.argv) > 1 else "ml/models"
    generate_quick_model(output_dir)
