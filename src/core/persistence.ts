import type { DashboardData, HardwareProfile, PersonaCard, SessionLog, SessionResult, SessionTelemetryPayload } from '../types/cognition';
import { applyLocalSession, defaultHardware, reviewFsrs, seedEngines, seedRatings } from './MathModels';

const KEY = 'cognition-lab-2:database:v1';
const isTauri = () => typeof window !== 'undefined' && ('__TAURI_INTERNALS__' in window || '__TAURI__' in window);

async function invoke<T>(command: string, args?: Record<string, unknown>): Promise<T> {
  const { invoke: tauriInvoke } = await import('@tauri-apps/api/core');
  return tauriInvoke<T>(command, args);
}

function readLocal(): DashboardData {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw) as DashboardData;
  } catch { /* corrupted storage is reinitialized below */ }
  return { ratings: seedRatings(), engines: seedEngines(), sessions: [], hardware: defaultHardware(), personas: [] };
}

function writeLocal(data: DashboardData): void {
  localStorage.setItem(KEY, JSON.stringify(data));
}

export async function loadDashboard(): Promise<DashboardData> {
  if (isTauri()) return invoke<DashboardData>('get_dashboard_data');
  const data = readLocal();
  writeLocal(data);
  return data;
}

export function telemetryToSession(payload: SessionTelemetryPayload, practice = false): SessionLog {
  return {
    engineId: payload.engineId,
    vectorId: payload.vectorId,
    timestamp: new Date(payload.endedAt).toISOString(),
    durationSec: payload.durationSec,
    trialsCount: payload.trialsCount,
    accuracy: payload.accuracy,
    meanRtRawMs: payload.meanRtRawMs,
    meanRtBioMs: payload.meanRtBioMs,
    rtStdJitterMs: payload.rtStdJitterMs,
    difficultyStart: payload.difficultyStart,
    difficultyEnd: payload.difficultyEnd,
    ratingBefore: 0,
    ratingAfter: 0,
    brierScore: payload.brierScore,
    telemetryJson: JSON.stringify({ ...payload.metrics, sessionMode: practice ? 'practice' : 'rated' })
  };
}

export async function saveSession(payload: SessionTelemetryPayload, practice = false): Promise<SessionResult> {
  const session = telemetryToSession(payload, practice);
  if (isTauri()) {
    const result = await invoke<SessionResult>('save_session', { session, targetRtMs: payload.targetRtMs, practice });
    return { ...result, practice };
  }
  const data = readLocal();
  const updated = applyLocalSession(data.engines, data.ratings, data.sessions, session, payload.targetRtMs, practice);
  writeLocal({ ...data, engines: updated.engines, ratings: updated.ratings, sessions: updated.sessions });
  return updated.result;
}

export async function savePersona(persona: PersonaCard): Promise<void> {
  if (isTauri()) return invoke<void>('upsert_persona', { persona });
  const data = readLocal();
  const index = data.personas.findIndex((p) => p.cardId === persona.cardId);
  if (index >= 0) data.personas[index] = persona; else data.personas.push(persona);
  writeLocal(data);
}

export async function reviewPersona(cardId: string, grade: number, elapsedDays: number): Promise<PersonaCard> {
  if (isTauri()) return invoke<PersonaCard>('review_persona', { input: { cardId, grade, elapsedDays } });
  const data = readLocal();
  const index = data.personas.findIndex((p) => p.cardId === cardId);
  if (index < 0) throw new Error('Persona card not found');
  const next = reviewFsrs(data.personas[index], grade, elapsedDays);
  data.personas[index] = next;
  writeLocal(data);
  return next;
}

export async function saveHardware(profile: HardwareProfile): Promise<void> {
  if (isTauri()) return invoke<void>('save_hardware_profile', { profile });
  const data = readLocal();
  data.hardware = profile;
  writeLocal(data);
}

export function resetLocalData(): void {
  localStorage.removeItem(KEY);
}
