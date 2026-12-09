import type { EngineDefinition, EngineId } from '../types/cognition';

export const ENGINES: EngineDefinition[] = [
  { id: 'E01', number: 1, name: 'Inhibitory Strobe', shortName: 'Strobe', vectorId: 'SPEED', category: 'Reaction & Motor', description: 'Bilateral symmetry discrimination with rule-inversion traps.', trials: '40 trials' },
  { id: 'E02', number: 2, name: 'Saccadic Precision', shortName: 'Saccade', vectorId: 'SPEED', category: 'Reaction & Motor', description: 'Fitts’s-law micro-targeting, trajectory efficiency and decoy inhibition.', trials: '45 targets' },
  { id: 'E03', number: 3, name: 'Executive Task-Switching', shortName: 'Switch', vectorId: 'SPEED', category: 'Reaction & Motor', description: 'Quadrant-cued number/letter context shifts and bivalent conflict.', trials: '40 trials' },
  { id: 'E04', number: 4, name: 'Kinetic Pursuit', shortName: 'Pursuit', vectorId: 'SPEED', category: 'Reaction & Motor', description: 'Continuous Lissajous tracking with left-hand interrupt binding.', trials: '60 seconds' },
  { id: 'E05', number: 5, name: 'Quad-Modal N-Back', shortName: 'N-Back', vectorId: 'COMPUTE', category: 'Working Memory & Gf', description: 'Position, phoneme, glyph and stereo-pan working memory.', trials: '20 + N steps' },
  { id: 'E06', number: 6, name: 'Mental Register Machine', shortName: 'Registers', vectorId: 'COMPUTE', category: 'Working Memory & Gf', description: 'Execute hidden register transformations and report exact state.', trials: '12 sequences' },
  { id: 'E07', number: 7, name: 'Relational Matrices', shortName: 'Matrices', vectorId: 'FLUID_IQ', category: 'Working Memory & Gf', description: 'Procedural Raven-style rules including Boolean segment logic.', trials: '12 matrices' },
  { id: 'E08', number: 8, name: 'Complex Span', shortName: 'Span', vectorId: 'COMPUTE', category: 'Working Memory & Gf', description: 'Interleaved equation verification and transformed token recall.', trials: '10 spans' },
  { id: 'E09', number: 9, name: 'Persona Encoding', shortName: 'Personas', vectorId: 'SOCIAL_MEMORY', category: 'Social & Descriptive', description: 'FSRS-scheduled identity, motive and forensic-marker binding.', trials: 'Cohort + review' },
  { id: 'E10', number: 10, name: 'FACS Micro-Expression Flash', shortName: 'FACS Flash', vectorId: 'SOCIAL_MEMORY', category: 'Social & Descriptive', description: 'Sub-second seven-state facial action unit recognition.', trials: '25 flashes' },
  { id: 'E11', number: 11, name: 'Social Topology', shortName: 'Topology', vectorId: 'SOCIAL_MEMORY', category: 'Social & Descriptive', description: 'Directed incentive graphs, leverage paths and betrayal risk.', trials: '10 graphs' },
  { id: 'E12', number: 12, name: 'Forensic Scene', shortName: 'Forensics', vectorId: 'SOCIAL_MEMORY', category: 'Social & Descriptive', description: 'Brief tactical scene exposure and physical-detail inference.', trials: '10 scenes' },
  { id: 'E13', number: 13, name: 'Minimax Search', shortName: 'Minimax', vectorId: 'EPISTEMIC_LOGIC', category: 'Strategy & Epistemics', description: 'Optimal adversarial search and exact expectiminimax values.', trials: '12 trees' },
  { id: 'E14', number: 14, name: 'Bayesian Updating', shortName: 'Bayes', vectorId: 'EPISTEMIC_LOGIC', category: 'Strategy & Epistemics', description: 'Base-rate integration and sequential sensor evidence updates.', trials: '10 scenarios' },
  { id: 'E15', number: 15, name: 'Fallacy Interrogator', shortName: 'Fallacies', vectorId: 'EPISTEMIC_LOGIC', category: 'Strategy & Epistemics', description: 'Formal validity under belief conflict and informal fallacy taxonomy.', trials: '20 arguments' },
  { id: 'E16', number: 16, name: 'First-Principles Diagnostics', shortName: 'Root Cause', vectorId: 'EPISTEMIC_LOGIC', category: 'Strategy & Epistemics', description: 'Probe-limited causal DAG fault isolation under uncertainty.', trials: '8 systems' },
  { id: 'E17', number: 17, name: 'UFOV 360', shortName: 'UFOV', vectorId: 'SPEED', category: 'Perception & Meta', description: 'Single-frame divided attention across eight peripheral spokes.', trials: '25 flashes' },
  { id: 'E18', number: 18, name: 'Subitizing Overclock', shortName: 'Subitize', vectorId: 'COMPUTE', category: 'Perception & Meta', description: 'Area-controlled tachistoscopic enumeration and subset counting.', trials: '25 flashes' },
  { id: 'E19', number: 19, name: 'Spatial Rotation & Fold', shortName: 'Spatial', vectorId: 'FLUID_IQ', category: 'Perception & Meta', description: 'Chiral voxel rotation and cube-net folding discrimination.', trials: '15 puzzles' },
  { id: 'E20', number: 20, name: 'Brier Wagering', shortName: 'Wagering', vectorId: 'EPISTEMIC_LOGIC', category: 'Perception & Meta', description: 'Binary decisions under uncertainty with calibrated confidence wagers.', trials: '20 forks' }
];

export const getEngine = (id: EngineId): EngineDefinition => ENGINES.find((e) => e.id === id) ?? ENGINES[0];