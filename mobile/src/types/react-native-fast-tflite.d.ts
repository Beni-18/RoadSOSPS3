/**
 * react-native-fast-tflite.d.ts
 *
 * Type declarations for react-native-fast-tflite.
 * This package is NOT installed (see DECISIONS.md DL-ML-01).
 * The CrashClassifier.ts uses a dynamic import that will fail at runtime,
 * which is handled gracefully by the try/catch fallback to rule-based detection.
 *
 * These declarations allow TypeScript to compile without errors while the
 * package remains absent from package.json.
 */
declare module 'react-native-fast-tflite' {
  interface TFLiteModel {
    run(input: number[][][]): Promise<number[][]>;
  }

  export function loadTensorflowModel(options: {
    model: number | { uri: string };
  }): Promise<TFLiteModel>;
}
