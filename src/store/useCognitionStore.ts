import { create } from 'zustand';
import type { DashboardData, EngineId, SessionMode, SessionResult, SessionTelemetryPayload } from '../types/cognition';
import { loadDashboard, saveSession } from '../core/persistence';

interface CognitionStore {
  data: DashboardData | null;
  loading: boolean;
  activeEngine: EngineId | null;
  activeEnginePractice: boolean;
  lastResult: SessionResult | null;
  lastPayload: SessionTelemetryPayload | null;
  workoutQueue: EngineId[];
  refresh: () => Promise<void>;
  startEngine: (id: EngineId, mode?: SessionMode) => void;
  startWorkout: (queue: EngineId[]) => void;
  exitEngine: () => void;
  completeEngine: (payload: SessionTelemetryPayload) => Promise<SessionResult>;
  clearResult: () => void;
}

export const useCognitionStore = create<CognitionStore>((set, get) => ({
  data: null,
  loading: true,
  activeEngine: null,
  activeEnginePractice: false,
  lastResult: null,
  lastPayload: null,
  workoutQueue: [],
  refresh: async () => {
    set({ loading: true });
    const data = await loadDashboard();
    set({ data, loading: false });
  },
  startEngine: (id, mode = 'rated') => set({ activeEngine: id, activeEnginePractice: mode === 'practice', lastResult: null, lastPayload: null }),
  startWorkout: (queue) => set({ workoutQueue: queue.slice(1), activeEngine: queue[0] ?? null, activeEnginePractice: false, lastResult: null, lastPayload: null }),
  exitEngine: () => set({ activeEngine: null, activeEnginePractice: false, workoutQueue: [], lastResult: null, lastPayload: null }),
  completeEngine: async (payload) => {
    const practice = get().activeEnginePractice;
    const result = await saveSession(payload, practice);
    const markedPayload = { ...payload, practice };
    set({ lastResult: result, lastPayload: markedPayload, activeEngine: null, activeEnginePractice: false });
    await get().refresh();
    return result;
  },
  clearResult: () => {
    const queue = get().workoutQueue;
    if (queue.length) set({ workoutQueue: queue.slice(1), activeEngine: queue[0], activeEnginePractice: false, lastResult: null, lastPayload: null });
    else set({ lastResult: null, lastPayload: null, activeEngine: null, activeEnginePractice: false });
  }
}));
