"""
CNN-LSTM crash detection model.
Input: [batch, 200, 7] IMU windows
Output: [batch, 3] — [p_noise, p_probable, p_critical]
"""
import numpy as np

try:
    import tensorflow as tf
    from tensorflow import keras
    TF_AVAILABLE = True
except ImportError:
    TF_AVAILABLE = False
    print("TensorFlow not available — model architecture defined but not compiled")


def build_model(input_shape=(200, 7), num_classes=3):
    if not TF_AVAILABLE:
        raise RuntimeError("TensorFlow required to build model")

    inputs = keras.Input(shape=input_shape, name="sensor_input")

    # Conv1D block 1: capture local patterns (impact spikes)
    x = keras.layers.Conv1D(32, kernel_size=5, padding='same', activation='relu')(inputs)
    x = keras.layers.BatchNormalization()(x)
    x = keras.layers.MaxPooling1D(pool_size=2)(x)  # [batch, 100, 32]

    # Conv1D block 2: higher-level patterns
    x = keras.layers.Conv1D(64, kernel_size=3, padding='same', activation='relu')(x)
    x = keras.layers.BatchNormalization()(x)
    x = keras.layers.MaxPooling1D(pool_size=2)(x)  # [batch, 50, 64]

    # LSTM: capture temporal sequence (pre-impact speed → impact → post-stillness)
    x = keras.layers.LSTM(64, return_sequences=False)(x)
    x = keras.layers.Dropout(0.3)(x)

    # Classification head
    x = keras.layers.Dense(32, activation='relu')(x)
    x = keras.layers.Dropout(0.2)(x)
    outputs = keras.layers.Dense(num_classes, activation='softmax', name="crash_class")(x)

    model = keras.Model(inputs, outputs, name="CrashDetector_v1")
    return model


def compile_model(model, learning_rate=1e-3):
    model.compile(
        optimizer=keras.optimizers.Adam(learning_rate=learning_rate),
        loss='sparse_categorical_crossentropy',
        metrics=['accuracy'],
    )
    return model


# Alias for external consumers
build_crash_detector_model = build_model


if __name__ == "__main__":
    if TF_AVAILABLE:
        m = build_model()
        m.summary()
        print(f"\nTotal parameters: {m.count_params():,}")
