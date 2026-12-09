import type { SessionTelemetryPayload, TelemetryValue } from '../types/cognition';
import { mean, std } from '../types/cognition';

export function createPayload(args: {
  engineId: SessionTelemetryPayload['engineId'];
  vectorId: SessionTelemetryPayload['vectorId'];
  startedAt: number;
  trials: number;
  correct: number;
  rawRt: ArrayLike<number>;
  bioRt: ArrayLike<number>;
  difficultyStart: number;
  difficultyEnd: number;
  targetRtMs: number;
  brierScore?: number | null;
  metrics?: Record<string, TelemetryValue>;
}): SessionTelemetryPayload {
  const endedAt = performance.now();
  return {
    engineId: args.engineId,
    vectorId: args.vectorId,
    startedAt: args.startedAt,
    endedAt,
    durationSec: Math.max(0.001, (endedAt - args.startedAt) / 1000),
    trialsCount: args.trials,
    accuracy: args.trials ? args.correct / args.trials : 0,
    meanRtRawMs: mean(args.rawRt),
    meanRtBioMs: mean(args.bioRt),
    rtStdJitterMs: std(args.bioRt),
    difficultyStart: args.difficultyStart,
    difficultyEnd: args.difficultyEnd,
    targetRtMs: args.targetRtMs,
    brierScore: args.brierScore ?? null,
    metrics: args.metrics ?? {}
  };
}

export function formatMs(value: number): string {
  return `${value.toFixed(value < 100 ? 1 : 0)} ms`;
}

export function formatPercent(value: number): string {
  return `${(value * 100).toFixed(1)}%`;
}
