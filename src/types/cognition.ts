export type EngineId = `E${string}`;
export type VectorId = 'SPEED' | 'COMPUTE' | 'FLUID_IQ' | 'SOCIAL_MEMORY' | 'EPISTEMIC_LOGIC';
export type SessionMode = 'rated' | 'practice';

export interface CognitiveRating {
  vectorId: VectorId;
  rating: number;
  rd: number;
  volatility: number;
  sessionsCount: number;
  updatedAt: string;
}

export interface EngineState {
  engineId: EngineId;
  vectorId: VectorId;
  currentDifficulty: number;
  engineRating: number;
  engineRd: number;
  engineVolatility: number;
  bestRtBioMs: number | null;
  bestAccuracy: number;
  totalTrials: number;
  updatedAt: string;
}

export interface SessionLog {
  id?: number;
  engineId: EngineId;
  vectorId: VectorId;
  timestamp: string;
  durationSec: number;
  trialsCount: number;
  accuracy: number;
  meanRtRawMs: number;
  meanRtBioMs: number;
  rtStdJitterMs: number;
  difficultyStart: number;
  difficultyEnd: number;
  ratingBefore: number;
  ratingAfter: number;
  brierScore: number | null;
  telemetryJson: string;
}

export interface PersonaCard {
  cardId: string;
  seed: number;
  fullName: string;
  roleMotive: string;
  physicalMarkers: string;
  bioHook: string;
  faceParamsJson: string;
  stability: number;
  difficulty: number;
  elapsedDays: number;
  scheduledDays: number;
  reps: number;
  lapses: number;
  state: number;
  lastReview: string | null;
  nextReview: string;
}

export interface HardwareProfile {
  refreshRateHz: number;
  frameIntervalMs: number;
  inputMatrixLagMs: number;
  audioBaseLatencyMs: number;
  lowSpecMode: boolean;
  calibratedAt: string;
}

export interface DashboardData {
  ratings: CognitiveRating[];
  engines: EngineState[];
  sessions: SessionLog[];
  hardware: HardwareProfile;
  personas: PersonaCard[];
}

export interface SessionResult {
  sessionId: number;
  ratingBefore: number;
  ratingAfter: number;
  engineRatingBefore: number;
  engineRatingAfter: number;
  outcome: number;
  practice?: boolean;
}

export type TelemetryValue = number | string | boolean | number[] | string[] | Record<string, number>;

export interface SessionTelemetryPayload {
  engineId: EngineId;
  vectorId: VectorId;
  startedAt: number;
  endedAt: number;
  durationSec: number;
  trialsCount: number;
  accuracy: number;
  meanRtRawMs: number;
  meanRtBioMs: number;
  rtStdJitterMs: number;
  difficultyStart: number;
  difficultyEnd: number;
  targetRtMs: number;
  brierScore: number | null;
  metrics: Record<string, TelemetryValue>;
  practice?: boolean;
}

export interface CognitiveEngineProps {
  engineId: EngineId;
  difficulty: number;
  lowSpecMode: boolean;
  onComplete: (payload: SessionTelemetryPayload) => void;
  onExit: () => void;
}

export interface EngineDefinition {
  id: EngineId;
  number: number;
  name: string;
  shortName: string;
  vectorId: VectorId;
  category: string;
  description: string;
  trials: string;
}

export const VECTOR_COLORS: Record<VectorId, string> = {
  SPEED: '#06b6d4',
  COMPUTE: '#8b5cf6',
  FLUID_IQ: '#10b981',
  SOCIAL_MEMORY: '#f59e0b',
  EPISTEMIC_LOGIC: '#f43f5e'
};

export function mean(values: ArrayLike<number>): number {
  if (!values.length) return 0;
  let sum = 0;
  for (let i = 0; i < values.length; i++) sum += values[i];
  return sum / values.length;
}

export function std(values: ArrayLike<number>): number {
  if (values.length < 2) return 0;
  const m = mean(values);
  let squared = 0;
  for (let i = 0; i < values.length; i++) squared += (values[i] - m) ** 2;
  return Math.sqrt(squared / (values.length - 1));
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp(t, 0, 1);
}

export function shuffle<T>(items: T[], random: () => number = Math.random): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function payloadAccuracy(correct: number, total: number): number {
  return total > 0 ? correct / total : 0;
}