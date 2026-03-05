import type { HandLandmarkerResult } from '@mediapipe/tasks-vision';

export interface HitEvent {
  hand: string;
  screenX: number; // [0,1] mirrored screen space
  screenY: number; // [0,1]
  velocity: number;
}

const WRIST = 0;

// Wrist sits ~0.14 units above the fingertips in normalized screen space.
// Zones are calibrated to fingertip Y, so offset the lookup downward.
const WRIST_Y_OFFSET = 0.14;

interface HandState {
  yHistory: number[];
  lastHitTime: number;
}

export class HitDetector {
  private hands: Record<string, HandState> = {};
  private velocityThreshold = 0.017;
  private readonly cooldownMs = 120;
  private readonly historySize = 6;

  onHit: ((event: HitEvent) => void) | null = null;

  setSensitivity(value: number): void {
    // value 1–10: threshold 0.030 (firm swing needed) → 0.004 (gentle tap)
    this.velocityThreshold = 0.030 - (value / 10) * 0.026;
  }

  update(results: HandLandmarkerResult): void {
    if (!results.landmarks?.length) return;

    const now = Date.now();

    results.landmarks.forEach((landmarks, i) => {
      const label = results.handedness[i]?.[0]?.categoryName ?? `hand${i}`;

      if (!this.hands[label]) {
        this.hands[label] = { yHistory: [], lastHitTime: 0 };
      }

      const state = this.hands[label];
      const wrist = landmarks[WRIST];

      state.yHistory.push(wrist.y);
      if (state.yHistory.length > this.historySize) state.yHistory.shift();

      if (now - state.lastHitTime <= this.cooldownMs) return;

      const hist = state.yHistory;
      if (hist.length < 4) return;

      // Build velocity array from position history
      const vels: number[] = [];
      for (let k = 1; k < hist.length; k++) vels.push(hist[k] - hist[k - 1]);

      // Peak downward velocity across the window (excluding latest frame)
      const peakVel = Math.max(...vels.slice(0, -1));
      const currVel = vels[vels.length - 1];

      // Hit: a strong downward peak recently, now decelerating significantly
      if (peakVel > this.velocityThreshold && currVel < peakVel * 0.65) {
        state.lastHitTime = now;
        this.onHit?.({
          hand: label,
          screenX: 1 - wrist.x,
          screenY: wrist.y + WRIST_Y_OFFSET, // shift down to match fingertip-calibrated zones
          velocity: peakVel,
        });
      }
    });
  }

  reset(): void {
    this.hands = {};
  }
}
