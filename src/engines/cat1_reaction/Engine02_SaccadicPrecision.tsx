import { useEffect, useRef, useState } from 'react';
import type { CognitiveEngineProps } from '../../types/cognition';
import { lerp } from '../../types/cognition';
import { EngineShell } from '../../components/shared/EngineShell';
import { StaircaseController, targetRtForDifficulty } from '../../core/StaircaseController';
import { LatencyProfiler, eventTime } from '../../core/LatencyProfiler';
import { createPayload } from '../../core/session';
import { SessionTracker, feedbackTone, useDesynchronizedCanvas, useEscape } from '../engineUtils';

interface Point { x: number; y: number; }
interface Target { x: number; y: number; r: number; decoys: Point[]; spawn: number; ideal: number; }

export default function Engine02SaccadicPrecision({ difficulty, onComplete, onExit }: CognitiveEngineProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const tracker = useRef(new SessionTracker());
  const staircase = useRef(new StaircaseController(difficulty));
  const target = useRef<Target | null>(null);
  const previous = useRef<Point>({ x: 450, y: 270 });
  const pathLength = useRef(0);
  const lastMouse = useRef<Point | null>(null);
  const paint = useRef(0);
  const overshoots = useRef<number[]>([]);
  const efficiencies = useRef<number[]>([]);
  const throughputs = useRef<number[]>([]);
  const [trial, setTrial] = useState(0);
  const [running, setRunning] = useState(false);
  const W = 900, H = 540;
  useDesynchronizedCanvas(canvasRef, W, H);
  useEscape(onExit);

  const draw = () => {
    const ctx = canvasRef.current?.getContext('2d', { alpha: false, desynchronized: true });
    const t = target.current;
    if (!ctx) return;
    ctx.fillStyle = '#07090e'; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#111a29'; ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 45) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 0; y < H; y += 45) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    if (!t) return;
    for (const decoy of t.decoys) {
      ctx.beginPath(); ctx.arc(decoy.x, decoy.y, t.r + 3, 0, Math.PI * 2); ctx.strokeStyle = '#f43f5e'; ctx.lineWidth = 2; ctx.stroke();
      ctx.beginPath(); ctx.arc(decoy.x, decoy.y, 3, 0, Math.PI * 2); ctx.fillStyle = '#f43f5e'; ctx.fill();
    }
    const gradient = ctx.createRadialGradient(t.x - t.r * .3, t.y - t.r * .3, 1, t.x, t.y, t.r);
    gradient.addColorStop(0, '#a5f3fc'); gradient.addColorStop(.25, '#06b6d4'); gradient.addColorStop(1, '#155e75');
    ctx.beginPath(); ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2); ctx.fillStyle = gradient; ctx.fill();
    ctx.beginPath(); ctx.arc(t.x, t.y, 2.2, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill();
  };

  const spawn = () => {
    if (tracker.current.trials >= 45) {
      finish(); return;
    }
    const d = staircase.current.difficulty;
    const radius = lerp(36, 6, d / 100);
    let x = previous.current.x, y = previous.current.y;
    let bestDistance = -1;
    for (let attempt = 0; attempt < 120; attempt++) {
      const nx = 55 + Math.random() * (W - 110), ny = 55 + Math.random() * (H - 110);
      const distance = Math.hypot(nx - previous.current.x, ny - previous.current.y);
      if (distance > bestDistance) { bestDistance = distance; x = nx; y = ny; }
      if (distance >= 200) { x = nx; y = ny; break; }
    }
    const decoys: Point[] = [];
    if (d > 20) {
      const count = Math.min(3, 1 + Math.floor(d / 35));
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const distance = radius + 35 + Math.random() * 55;
        decoys.push({ x: Math.max(25, Math.min(W - 25, x + Math.cos(angle) * distance)), y: Math.max(25, Math.min(H - 25, y + Math.sin(angle) * distance)) });
      }
    }
    const ideal = Math.hypot(x - previous.current.x, y - previous.current.y);
    target.current = { x, y, r: radius, decoys, spawn: performance.now(), ideal };
    previous.current = { x, y };
    pathLength.current = 0;
    lastMouse.current = null;
    draw();
    requestAnimationFrame((ts) => { paint.current = ts + LatencyProfiler.getInstance().getSnapshot().frameIntervalMs; });
  };

  const finish = () => {
    const t = tracker.current;
    target.current = null; draw();
    onComplete(createPayload({
      engineId: 'E02', vectorId: 'SPEED', startedAt: t.startedAt, trials: t.trials, correct: t.correct,
      rawRt: t.raw(), bioRt: t.bio(), difficultyStart: staircase.current.start, difficultyEnd: staircase.current.difficulty,
      targetRtMs: targetRtForDifficulty(staircase.current.difficulty),
      metrics: {
        meanTimeToTargetMs: t.bioRt.length ? t.bioRt.reduce((a, b) => a + b, 0) / t.bioRt.length : 0,
        pathEfficiencyRatio: efficiencies.current.length ? efficiencies.current.reduce((a, b) => a + b, 0) / efficiencies.current.length : 0,
        overshootPixelsAvg: overshoots.current.length ? overshoots.current.reduce((a, b) => a + b, 0) / overshoots.current.length : 0,
        fittsThroughputBitsPerSec: throughputs.current.length ? throughputs.current.reduce((a, b) => a + b, 0) / throughputs.current.length : 0
      }
    }));
  };

  const click = (event: React.MouseEvent<HTMLCanvasElement>) => {
    const t = target.current;
    if (!t || !running) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - rect.left) * W / rect.width;
    const y = (event.clientY - rect.top) * H / rect.height;
    const distance = Math.hypot(x - t.x, y - t.y);
    const decoyHit = t.decoys.some((d) => Math.hypot(x - d.x, y - d.y) <= t.r + 5);
    const hit = distance <= t.r && !decoyHit;
    const { raw, bio } = LatencyProfiler.getInstance().compensate(eventTime(event.nativeEvent), paint.current);
    tracker.current.record(raw, bio, hit);
    overshoots.current.push(Math.max(0, distance - t.r));
    efficiencies.current.push(t.ideal / Math.max(t.ideal, pathLength.current));
    if (hit) {
      const id = Math.log2((2 * Math.max(1, t.ideal)) / t.r);
      throughputs.current.push(id / Math.max(0.05, bio / 1000));
    }
    staircase.current.record(hit, bio <= targetRtForDifficulty(staircase.current.difficulty));
    feedbackTone(hit);
    setTrial(tracker.current.trials);
    target.current = null;
    window.setTimeout(spawn, 120);
  };

  const move = (event: React.MouseEvent<HTMLCanvasElement>) => {
    if (!target.current || !running) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const point = { x: (event.clientX - rect.left) * W / rect.width, y: (event.clientY - rect.top) * H / rect.height };
    if (lastMouse.current) pathLength.current += Math.hypot(point.x - lastMouse.current.x, point.y - lastMouse.current.y);
    lastMouse.current = point;
  };

  useEffect(() => { if (running) { tracker.current.reset(); spawn(); } }, [running]);

  return (
    <EngineShell title="E02 · Saccadic Precision" subtitle="Fitts’s-law targeting · trajectory and overshoot telemetry" accent="#06b6d4" difficulty={staircase.current.difficulty} trial={trial} totalTrials={45} onExit={onExit} onStart={() => setRunning(true)}>
      {(isRunning) => {
        
        return <div className="h-full flex flex-col items-center justify-center gap-3">
          <canvas ref={canvasRef} onClick={click} onMouseMove={move} className="rounded border border-grid cursor-crosshair max-w-[96%]" />
          <div className="text-xs font-mono text-slate-500">ACQUIRE THE CYAN TARGET · RED RINGS ARE INHIBITORY DECOYS</div>
        </div>;
      }}
    </EngineShell>
  );
}
