import type { CognitiveRating, EngineState, HardwareProfile, PersonaCard, SessionLog, SessionResult } from '../types/cognition';

const SCALE = 173.7178;
const TAU = 0.5;
const EPSILON = 1e-6;
const W = [0.4872, 1.4003, 3.7145, 13.8206, 5.1618, 1.2298, 0.8975, 0.031, 1.6474, 0.1367, 1.0461, 2.1072, 0.0793, 0.3246, 1.587, 0.2272, 2.8755];

export function updateGlicko2(rating: number, rd: number, volatility: number, opponentRating: number, opponentRd: number, score: number): [number, number, number] {
  const mu = (rating - 1500) / SCALE;
  const phi = rd / SCALE;
  const sigma = Math.max(0.01, Math.min(0.2, volatility));
  const oppMu = (opponentRating - 1500) / SCALE;
  const oppPhi = opponentRd / SCALE;
  const g = 1 / Math.sqrt(1 + 3 * oppPhi * oppPhi / (Math.PI * Math.PI));
  const e = 1 / (1 + Math.exp(-g * (mu - oppMu)));
  const variance = 1 / (g * g * e * (1 - e));
  const delta = variance * g * (Math.max(0, Math.min(1, score)) - e);
  const a = Math.log(sigma * sigma);
  const f = (x: number) => {
    const ex = Math.exp(x);
    return ex * (delta * delta - phi * phi - variance - ex) / (2 * (phi * phi + variance + ex) ** 2) - (x - a) / (TAU * TAU);
  };
  let lower = a;
  let upper: number;
  if (delta * delta > phi * phi + variance) upper = Math.log(delta * delta - phi * phi - variance);
  else {
    let k = 1;
    while (f(a - k * TAU) < 0 && k < 100) k++;
    upper = a - k * TAU;
  }
  let fLower = f(lower);
  let fUpper = f(upper);
  let iterations = 0;
  while (Math.abs(upper - lower) > EPSILON && iterations++ < 100) {
    const next = lower + (lower - upper) * fLower / (fUpper - fLower);
    const fNext = f(next);
    if (fNext * fUpper < 0) { lower = upper; fLower = fUpper; }
    else fLower *= 0.5;
    upper = next;
    fUpper = fNext;
  }
  const nextSigma = Math.exp(lower / 2);
  const phiStar = Math.sqrt(phi * phi + nextSigma * nextSigma);
  const nextPhi = 1 / Math.sqrt(1 / (phiStar * phiStar) + 1 / variance);
  const nextMu = mu + nextPhi * nextPhi * g * (Math.max(0, Math.min(1, score)) - e);
  return [nextMu * SCALE + 1500, nextPhi * SCALE, nextSigma];
}

export function sessionOutcome(accuracy: number, meanRtBioMs: number, targetRtMs: number): number {
  const ratio = Math.max(0, Math.min(1.25, targetRtMs / Math.max(50, meanRtBioMs)));
  let outcome = 0.72 * Math.max(0, Math.min(1, accuracy)) + 0.28 * ratio / 1.25;
  if (accuracy < 0.55) outcome = Math.min(outcome, 0.30);
  return Math.max(0, Math.min(1, outcome));
}

export function retrievability(elapsedDays: number, stability: number): number {
  return stability <= 0 ? 0 : (1 + (19 / 81) * Math.max(0, elapsedDays) / stability) ** -0.5;
}

export function nextInterval(stability: number): number {
  return Math.max(1, Math.round((81 / 19) * stability * (0.9 ** -2 - 1)));
}

export function reviewFsrs(card: PersonaCard, grade: number, elapsedDays: number): PersonaCard {
  grade = Math.max(1, Math.min(4, Math.round(grade)));
  let stability: number;
  let difficulty: number;
  if (card.reps === 0 || card.stability <= 0) {
    stability = Math.max(0.1, W[grade - 1]);
    difficulty = Math.max(1, Math.min(10, W[4] - (grade - 3) * W[5]));
  } else {
    const r = retrievability(elapsedDays, card.stability);
    const linear = card.difficulty - W[6] * (grade - 3);
    difficulty = Math.max(1, Math.min(10, W[7] * W[4] + (1 - W[7]) * linear));
    if (grade === 1) {
      stability = W[11] * card.difficulty ** -W[12] * ((card.stability + 1) ** W[13] - 1) * Math.exp((1 - r) * W[14]);
    } else {
      const hardPenalty = grade === 2 ? W[15] : 1;
      const easyBonus = grade === 4 ? W[16] : 1;
      stability = card.stability * (1 + Math.exp(W[8]) * (11 - card.difficulty) * card.stability ** -W[9] * (Math.exp((1 - r) * W[10]) - 1) * hardPenalty * easyBonus);
    }
    stability = Math.max(0.05, stability);
  }
  const scheduledDays = grade === 1 ? 1 : nextInterval(stability);
  const now = new Date();
  return {
    ...card,
    stability,
    difficulty,
    elapsedDays,
    scheduledDays,
    reps: card.reps + 1,
    lapses: card.lapses + (grade === 1 ? 1 : 0),
    state: grade === 1 ? 3 : card.reps === 0 ? 1 : 2,
    lastReview: now.toISOString(),
    nextReview: new Date(now.getTime() + scheduledDays * 86400000).toISOString()
  };
}

export const VECTOR_BY_ENGINE: Record<string, EngineState['vectorId']> = {
  E01: 'SPEED', E02: 'SPEED', E03: 'SPEED', E04: 'SPEED', E05: 'COMPUTE', E06: 'COMPUTE', E07: 'FLUID_IQ', E08: 'COMPUTE',
  E09: 'SOCIAL_MEMORY', E10: 'SOCIAL_MEMORY', E11: 'SOCIAL_MEMORY', E12: 'SOCIAL_MEMORY', E13: 'EPISTEMIC_LOGIC',
  E14: 'EPISTEMIC_LOGIC', E15: 'EPISTEMIC_LOGIC', E16: 'EPISTEMIC_LOGIC', E17: 'SPEED', E18: 'COMPUTE', E19: 'FLUID_IQ', E20: 'EPISTEMIC_LOGIC'
};

export function seedRatings(): CognitiveRating[] {
  const now = new Date().toISOString();
  return (['SPEED', 'COMPUTE', 'FLUID_IQ', 'SOCIAL_MEMORY', 'EPISTEMIC_LOGIC'] as const).map((vectorId) => ({ vectorId, rating: 1500, rd: 350, volatility: 0.06, sessionsCount: 0, updatedAt: now }));
}

export function seedEngines(): EngineState[] {
  const now = new Date().toISOString();
  return Object.entries(VECTOR_BY_ENGINE).map(([engineId, vectorId]) => ({ engineId: engineId as EngineState['engineId'], vectorId, currentDifficulty: 10, engineRating: 1500, engineRd: 350, engineVolatility: 0.06, bestRtBioMs: null, bestAccuracy: 0, totalTrials: 0, updatedAt: now }));
}

export function defaultHardware(): HardwareProfile {
  return { refreshRateHz: 60, frameIntervalMs: 16.67, inputMatrixLagMs: 8, audioBaseLatencyMs: 15, lowSpecMode: true, calibratedAt: new Date().toISOString() };
}

export function applyLocalSession(engines: EngineState[], ratings: CognitiveRating[], sessions: SessionLog[], session: SessionLog, targetRtMs: number, practice = false): { engines: EngineState[]; ratings: CognitiveRating[]; sessions: SessionLog[]; result: SessionResult } {
  const engine = engines.find((e) => e.engineId === session.engineId)!;
  const vector = ratings.find((r) => r.vectorId === session.vectorId)!;
  const avgDifficulty = (session.difficultyStart + session.difficultyEnd) / 2;
  const outcome = sessionOutcome(session.accuracy, session.meanRtBioMs, targetRtMs);
  const nextEngine = practice
    ? [engine.engineRating, engine.engineRd, engine.engineVolatility]
    : updateGlicko2(engine.engineRating, engine.engineRd, engine.engineVolatility, 1000 + avgDifficulty * 18, 65, outcome);
  const nextVector = practice
    ? [vector.rating, vector.rd, vector.volatility]
    : updateGlicko2(vector.rating, vector.rd, vector.volatility, 1000 + avgDifficulty * 18, 65, outcome);
  const now = new Date().toISOString();
  const nextEngines = engines.map((e) => e.engineId === engine.engineId ? { ...e, currentDifficulty: Math.max(1, Math.min(100, session.difficultyEnd)), engineRating: nextEngine[0], engineRd: nextEngine[1], engineVolatility: nextEngine[2], bestRtBioMs: e.bestRtBioMs == null ? session.meanRtBioMs : Math.min(e.bestRtBioMs, session.meanRtBioMs), bestAccuracy: Math.max(e.bestAccuracy, session.accuracy), totalTrials: e.totalTrials + session.trialsCount, updatedAt: now } : e);
  const nextRatings = practice ? ratings : ratings.map((r) => r.vectorId === vector.vectorId ? { ...r, rating: nextVector[0], rd: nextVector[1], volatility: nextVector[2], sessionsCount: r.sessionsCount + 1, updatedAt: now } : r);
  const id = (sessions[sessions.length - 1]?.id ?? 0) + 1;
  const stored = { ...session, id, ratingBefore: vector.rating, ratingAfter: nextVector[0] };
  return {
    engines: nextEngines,
    ratings: nextRatings,
    sessions: [...sessions, stored].slice(-500),
    result: { sessionId: id, ratingBefore: vector.rating, ratingAfter: nextVector[0], engineRatingBefore: engine.engineRating, engineRatingAfter: nextEngine[0], outcome, practice }
  };
}
