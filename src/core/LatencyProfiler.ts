import type { HardwareProfile } from '../types/cognition';

export interface LatencySnapshot {
  refreshRateHz: number;
  frameIntervalMs: number;
  loopJitterMs: number;
  audioLatencyMs: number;
  inputMatrixLagMs: number;
  samples: number[];
}

export class LatencyProfiler {
  private static instance: LatencyProfiler | null = null;
  private snapshot: LatencySnapshot = {
    refreshRateHz: 60,
    frameIntervalMs: 16.6667,
    loopJitterMs: 0,
    audioLatencyMs: 15,
    inputMatrixLagMs: 8,
    samples: []
  };
  private measuring: Promise<LatencySnapshot> | null = null;

  static getInstance(): LatencyProfiler {
    return this.instance ??= new LatencyProfiler();
  }

  getSnapshot(): LatencySnapshot {
    return this.snapshot;
  }

  setInputMatrixLag(ms: number): void {
    this.snapshot.inputMatrixLagMs = Math.max(0, Math.min(50, ms));
  }

  setAudioLatency(ms: number): void {
    this.snapshot.audioLatencyMs = Math.max(0, ms);
  }

  async measure(frames = 120): Promise<LatencySnapshot> {
    if (this.measuring) return this.measuring;
    this.measuring = new Promise((resolve) => {
      const samples: number[] = [];
      let previous = 0;
      const tick = (timestamp: number) => {
        if (previous > 0) samples.push(timestamp - previous);
        previous = timestamp;
        if (samples.length >= frames) {
          const sorted = [...samples].sort((a, b) => a - b);
          const median = sorted[Math.floor(sorted.length / 2)] || 16.6667;
          const avg = samples.reduce((a, b) => a + b, 0) / samples.length;
          const jitter = Math.sqrt(samples.reduce((s, v) => s + (v - avg) ** 2, 0) / samples.length);
          this.snapshot = {
            ...this.snapshot,
            frameIntervalMs: median,
            refreshRateHz: 1000 / median,
            loopJitterMs: jitter,
            samples: samples.slice()
          };
          this.measuring = null;
          resolve(this.snapshot);
          return;
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    return this.measuring;
  }

  compensate(eventTimestamp: number, paintTimestamp: number): { raw: number; bio: number; compensation: number } {
    const raw = Math.max(0, eventTimestamp - paintTimestamp);
    const compensation = this.snapshot.frameIntervalMs * 0.5 + this.snapshot.inputMatrixLagMs;
    return { raw, bio: Math.max(50, raw - compensation), compensation };
  }

  toProfile(lowSpecMode: boolean): HardwareProfile {
    return {
      refreshRateHz: this.snapshot.refreshRateHz,
      frameIntervalMs: this.snapshot.frameIntervalMs,
      inputMatrixLagMs: this.snapshot.inputMatrixLagMs,
      audioBaseLatencyMs: this.snapshot.audioLatencyMs,
      lowSpecMode,
      calibratedAt: new Date().toISOString()
    };
  }
}

export function eventTime(event: Event): number {
  return event.timeStamp > 0 ? event.timeStamp : performance.now();
}

export function postPaintTimestamp(frameTimestamp: number): number {
  return frameTimestamp + LatencyProfiler.getInstance().getSnapshot().frameIntervalMs;
}
