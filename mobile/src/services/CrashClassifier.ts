/**
 * CrashClassifier — wraps the TFLite model for crash detection.
 * Falls back to rule-based detection if TFLite is unavailable.
 *
 * Input:  [N, 7] array — [ax, ay, az, gx, gy, gz, speed_mps]
 * Output: score in [0, 1] — probability of crash
 */

// Try to import TFLite — gracefully degrade if not available
let tflite: { run: (input: number[][][]) => Promise<number[][]> } | null = null;
let modelLoaded = false;

async function loadModel(): Promise<void> {
  if (modelLoaded) return;
  try {
    // Dynamic import to avoid hard crash if module missing
    const TFLite = await import('react-native-fast-tflite');
    // Model is bundled in assets
    tflite = await (TFLite as any).loadTensorflowModel({
      model: require('../../assets/models/crash_detector_v1.tflite'),
    });
    modelLoaded = true;
    if (__DEV__) console.log('[CrashClassifier] TFLite model loaded');
  } catch (err) {
    // Rule-based fallback is the active path — TFLite deferred (see DECISIONS.md DL-ML-01)
    if (__DEV__) console.warn('[CrashClassifier] TFLite not available, using rule-based fallback:', err);
    modelLoaded = true; // Mark loaded so we don't keep retrying
  }
}

// Pre-warm model on app startup — catch is handled inside loadModel's try/catch
loadModel().catch(() => {});

class CrashClassifierClass {
  async predict(window: number[][]): Promise<number> {
    // Pad or trim window to exactly 200 samples
    const padded = this.padWindow(window, 200);

    if (tflite) {
      try {
        const result = await tflite.run([padded]);
        // Output: [[p_noise, p_probable, p_critical]]
        const [pNoise, pProbable, pCritical] = result[0];
        // Return combined crash score (weighted)
        return pCritical + pProbable * 0.5;
      } catch (err) {
        console.warn('[CrashClassifier] Inference error, using fallback');
        return this.ruleBasedScore(window);
      }
    } else {
      return this.ruleBasedScore(window);
    }
  }

  private padWindow(window: number[][], targetLen: number): number[][] {
    if (window.length >= targetLen) {
      return window.slice(window.length - targetLen);
    }
    // Pad with zeros at start
    const padding = new Array(targetLen - window.length).fill([0, 0, 9.81, 0, 0, 0, 0]);
    return [...padding, ...window];
  }

  private ruleBasedScore(window: number[][]): number {
    if (window.length < 10) return 0;

    // Calculate acceleration magnitude for each sample
    const magnitudes = window.map(sample => {
      const [ax, ay, az] = sample;
      return Math.sqrt(ax * ax + ay * ay + az * az);
    });

    const maxMag = Math.max(...magnitudes);
    const avgMag = magnitudes.reduce((a, b) => a + b, 0) / magnitudes.length;
    const gravity = 9.81;

    // Speed change
    const speeds = window.map(s => s[6] || 0);
    const deltaV = Math.abs(speeds[0] - speeds[speeds.length - 1]);

    // Scoring: combine peak acceleration and speed change
    // Normalize peak against 5g threshold
    const peakScore = Math.min(maxMag / (5 * gravity), 1.0);
    // Normalize delta-v against 20 m/s threshold
    const deltaVScore = Math.min(deltaV / 20, 1.0);

    // Stillness score: last 25% of window
    const tailStart = Math.floor(window.length * 0.75);
    const tailMags = magnitudes.slice(tailStart);
    const tailStd = this.std(tailMags);
    const stillnessScore = Math.max(0, 1 - tailStd / gravity);

    // Combined score
    const score = (peakScore * 0.4 + deltaVScore * 0.4 + stillnessScore * 0.2);

    return Math.min(score, 1.0);
  }

  private std(values: number[]): number {
    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    const variance = values.reduce((a, b) => a + (b - mean) ** 2, 0) / values.length;
    return Math.sqrt(variance);
  }

  async initialize(): Promise<void> {
    await loadModel();
  }
}

export const CrashClassifier = new CrashClassifierClass();
