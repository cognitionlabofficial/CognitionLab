import type { DashboardData, EngineId } from '../types/cognition';

export interface WorkoutStage {
  id: number;
  title: string;
  purpose: string;
  durationMin: number;
  engineIds: EngineId[];
}

export class WorkoutOrchestrator {
  static build(data: DashboardData): WorkoutStage[] {
    const speed = data.engines.filter((e) => e.vectorId === 'SPEED').sort((a, b) => b.engineRd - a.engineRd);
    const compute = data.engines.filter((e) => e.vectorId === 'COMPUTE').sort((a, b) => b.engineRd - a.engineRd);
    const fluid = data.ratings.find((r) => r.vectorId === 'FLUID_IQ');
    const epistemic = data.ratings.find((r) => r.vectorId === 'EPISTEMIC_LOGIC');
    const lowest = (fluid?.rating ?? 1500) <= (epistemic?.rating ?? 1500) ? 'E07' : 'E13';
    const cooldown = (epistemic?.rd ?? 350) >= 180 ? 'E20' : 'E14';
    return [
      { id: 1, title: 'Neural Primer', purpose: 'Ocular saccades and prefrontal inhibition', durationMin: 3, engineIds: [speed[0]?.engineId ?? 'E01'] },
      { id: 2, title: 'Social Consolidation', purpose: 'FSRS persona retrieval and affect recognition', durationMin: 3, engineIds: ['E09', 'E10'] },
      { id: 3, title: 'Working Memory Lift', purpose: 'Peak-threshold multimodal binding', durationMin: 6, engineIds: ['E05', compute.find((e) => e.engineId === 'E06')?.engineId ?? 'E06'] },
      { id: 4, title: 'Fluid & Strategic Depth', purpose: 'Relational abstraction and adversarial search', durationMin: 5, engineIds: [lowest] },
      { id: 5, title: 'Epistemic Cooldown', purpose: 'Probability calibration and metacognitive resolution', durationMin: 3, engineIds: [cooldown] }
    ];
  }
}
