import { useEffect, useRef, useState } from 'react';
import type { CognitiveEngineProps } from '../../types/cognition';
import { clamp, lerp, payloadAccuracy } from '../../types/cognition';
import { EngineShell } from '../../components/shared/EngineShell';
import { StaircaseController, targetRtForDifficulty } from '../../core/StaircaseController';
import { LatencyProfiler, eventTime } from '../../core/LatencyProfiler';
import { audio } from '../../core/AudioSynthesizer';
import { createPayload } from '../../core/session';
import { SessionTracker, feedbackTone, useDesynchronizedCanvas, useEscape, useKeyboard } from '../engineUtils';

interface Trial { symmetric: boolean; inverted: boolean; vertices: number; flash: number; window: number; epsilon: number; rotation: number; }

export default function Engine01InhibitoryStrobe({ difficulty, onComplete, onExit }: CognitiveEngineProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const tracker = useRef(new SessionTracker());
  const staircase = useRef(new StaircaseController(difficulty));
  const trials = useRef<Trial[]>([]);
  const index = useRef(0);
  const phase = useRef<'idle' | 'waiting' | 'active' | 'done'>('idle');
  const paint = useRef(0);
  const stimulusStart = useRef(0);
  const timer = useRef<number[]>([]);
  const falsePositives = useRef(0);
  const omissions = useRef(0);
  const inversion = useRef({ correct: 0, total: 0 });
  const [trial, setTrial] = useState(0);
  const [running, setRunning] = useState(false);
  const W = 760, H = 480;
  useDesynchronizedCanvas(canvasRef, W, H);
  useEscape(onExit);

  const clearTimers = () => { timer.current.forEach(clearTimeout); timer.current = []; };
  const later = (fn: () => void, ms: number) => { timer.current.push(window.setTimeout(fn, ms)); };

  const drawFixation = () => {
    const ctx = canvasRef.current?.getContext('2d', { alpha: false, desynchronized: true });
    if (!ctx) return;
    ctx.fillStyle = '#07090e'; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#334155'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(W / 2 - 9, H / 2); ctx.lineTo(W / 2 + 9, H / 2); ctx.moveTo(W / 2, H / 2 - 9); ctx.lineTo(W / 2, H / 2 + 9); ctx.stroke();
  };

  const drawStimulus = (config: Trial) => {
    const ctx = canvasRef.current?.getContext('2d', { alpha: false, desynchronized: true });
    if (!ctx) return;
    ctx.fillStyle = '#07090e'; ctx.fillRect(0, 0, W, H);
    if (config.inverted) { ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 8; ctx.strokeRect(5, 5, W - 10, H - 10); }
    const points: [number, number][] = [];
    const pairs = config.vertices / 2;
    for (let i = 0; i < pairs; i++) {
      const y = -118 + (236 * i) / Math.max(1, pairs - 1);
      const x = 78 + 42 * Math.sin(i * 2.31 + config.rotation) + 16 * Math.cos(config.rotation * 2 + i);
      points.push([-Math.abs(x), y], [Math.abs(x), y]);
    }
    points.sort((a, b) => Math.atan2(a[1], a[0]) - Math.atan2(b[1], b[0]));
    if (!config.symmetric) {
      const candidates = points.map((p, i) => ({ p, i })).filter(({ p }) => p[0] > 0);
      candidates.slice(0, 2).forEach(({ i }, n) => { points[i] = [points[i][0] + config.epsilon * (n ? -0.55 : 1), points[i][1] + (n ? config.epsilon * 0.5 : 0)]; });
    }
    ctx.beginPath();
    points.forEach(([x, y], i) => i ? ctx.lineTo(W / 2 + x, H / 2 + y) : ctx.moveTo(W / 2 + x, H / 2 + y));
    ctx.closePath();
    ctx.fillStyle = config.inverted ? 'rgba(245,158,11,.09)' : 'rgba(6,182,212,.09)';
    ctx.strokeStyle = config.inverted ? '#fbbf24' : '#22d3ee';
    ctx.lineWidth = 2.2;
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#64748b'; ctx.font = '11px Consolas'; ctx.textAlign = 'center';
    ctx.fillText(config.inverted ? 'INVERTED RULE' : 'SYMMETRY RULE', W / 2, H - 22);
  };

  const finish = () => {
    phase.current = 'done'; clearTimers();
    const t = tracker.current;
    onComplete(createPayload({
      engineId: 'E01', vectorId: 'SPEED', startedAt: t.startedAt, trials: t.trials, correct: t.correct,
      rawRt: t.raw(), bioRt: t.bio(), difficultyStart: staircase.current.start, difficultyEnd: staircase.current.difficulty,
      targetRtMs: targetRtForDifficulty(staircase.current.difficulty),
      metrics: {
        meanBioRtMs: t.bioRt.length ? t.bioRt.reduce((a, b) => a + b, 0) / t.bioRt.length : 0,
        falsePositiveRate: falsePositives.current / Math.max(1, t.trials),
        omissionRate: omissions.current / Math.max(1, t.trials),
        inversionAccuracy: payloadAccuracy(inversion.current.correct, inversion.current.total)
      }
    }));
  };

  const resolve = (responded: boolean, eventTimestamp?: number) => {
    if (phase.current !== 'active') return;
    const config = trials.current[index.current];
    const go = config.symmetric !== config.inverted;
    const timestamp = eventTimestamp ?? performance.now();
    const { raw, bio } = LatencyProfiler.getInstance().compensate(timestamp, paint.current);
    let correct: boolean;
    if (go) {
      correct = responded;
      if (!responded) omissions.current++;
    } else {
      correct = !responded;
      if (responded) falsePositives.current++;
    }
    tracker.current.record(responded ? raw : config.window, responded ? bio : Math.max(50, config.window - LatencyProfiler.getInstance().getSnapshot().frameIntervalMs * 0.5 - 8), correct);
    if (config.inverted) { inversion.current.total++; if (correct) inversion.current.correct++; }
    staircase.current.record(correct, bio <= targetRtForDifficulty(staircase.current.difficulty));
    feedbackTone(correct);
    phase.current = 'waiting';
    clearTimers();
    index.current++;
    setTrial(index.current);
    if (index.current >= 40) later(finish, 420); else later(() => startTrial(index.current), 420);
  };

  const startTrial = (i: number) => {
    const config = trials.current[i];
    phase.current = 'waiting';
    drawFixation();
    later(() => {
      requestAnimationFrame((timestamp) => {
        drawStimulus(config);
        paint.current = timestamp + LatencyProfiler.getInstance().getSnapshot().frameIntervalMs;
        stimulusStart.current = performance.now();
        phase.current = 'active';
        audio.playStrobeClick();
        later(drawFixation, config.flash);
        later(() => resolve(false), config.window);
      });
    }, 350 + Math.random() * 450);
  };

  useEffect(() => {
    if (!running) return;
    const d = staircase.current.difficulty;
    trials.current = Array.from({ length: 40 }, () => {
      const symmetric = Math.random() < 0.65;
      return {
        symmetric,
        inverted: d > 25 && Math.random() < 0.20,
        vertices: 8 + 2 * Math.floor(Math.random() * 5),
        flash: lerp(280, 65, d / 100),
        window: lerp(650, 210, d / 100),
        epsilon: lerp(35, 6, d / 100),
        rotation: Math.random() * Math.PI * 2
      };
    });
    tracker.current.reset();
    index.current = 0;
    startTrial(0);
    return clearTimers;
  }, [running]);

  useKeyboard((event) => {
    if (event.code === 'Space' && phase.current === 'active') { event.preventDefault(); resolve(true, eventTime(event)); }
  }, running);

  return (
    <EngineShell title="E01 · Inhibitory Strobe" subtitle="Symmetry discrimination · inversion flare protocol" accent="#06b6d4" difficulty={staircase.current.difficulty} trial={trial} totalTrials={40} onExit={onExit} onStart={() => setRunning(true)}>
      {(isRunning) => {
        
        return <div className="h-full flex flex-col items-center justify-center gap-4">
          <canvas ref={canvasRef} className="rounded border border-grid max-w-[95%]" />
          <div className="text-xs font-mono text-slate-500">SPACE = GO · WITHHOLD = NO-GO · AMBER INVERTS THE RULE</div>
        </div>;
      }}
    </EngineShell>
  );
}
