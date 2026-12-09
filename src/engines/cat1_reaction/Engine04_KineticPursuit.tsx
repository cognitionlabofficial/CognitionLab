import { useEffect, useRef, useState } from 'react';
import type { CognitiveEngineProps } from '../../types/cognition';
import { lerp, mean } from '../../types/cognition';
import { EngineShell } from '../../components/shared/EngineShell';
import { LatencyProfiler, eventTime } from '../../core/LatencyProfiler';
import { createPayload } from '../../core/session';
import { feedbackTone, randomChoice, useDesynchronizedCanvas, useEscape, useKeyboard } from '../engineUtils';

interface Interrupt { key: 'W' | 'A' | 'S' | 'D'; shape: 'circle' | 'triangle' | 'square' | 'diamond'; color: string; start: number; expires: number; answered: boolean; }

export default function Engine04KineticPursuit({ difficulty, onComplete, onExit }: CognitiveEngineProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const cursor = useRef({ x: 450, y: 270, active: false });
  const orb = useRef({ x: 450, y: 270 });
  const runningRef = useRef(false);
  const startTime = useRef(0);
  const lastFrame = useRef(0);
  const lastPaint = useRef(0);
  const timeOnTarget = useRef(0);
  const totalTime = useRef(0);
  const nextInterrupt = useRef(0);
  const interrupt = useRef<Interrupt | null>(null);
  const interruptRts = useRef<number[]>([]);
  const interruptCorrect = useRef(0);
  const interruptTotal = useRef(0);
  const baselineContact = useRef<number[]>([]);
  const postInterruptContact = useRef<number[]>([]);
  const timeLabel = useRef<HTMLSpanElement>(null);
  const [trial, setTrial] = useState(0);
  const [running, setRunning] = useState(false);
  const W = 900, H = 540;
  useDesynchronizedCanvas(canvasRef, W, H);
  useEscape(onExit);

  const positionAt = (seconds: number) => {
    const d = difficulty / 100;
    const speed = lerp(180, 620, d) / 300;
    return {
      x: W / 2 + Math.sin(seconds * 0.73 * speed + 0.4) * 285 + Math.sin(seconds * 1.71 * speed) * 54,
      y: H / 2 + Math.sin(seconds * 1.09 * speed + 1.2) * 165 + Math.cos(seconds * 0.43 * speed) * 42
    };
  };

  const draw = (seconds: number) => {
    const ctx = canvasRef.current?.getContext('2d', { alpha: false, desynchronized: true });
    if (!ctx) return;
    const d = difficulty / 100;
    const radius = lerp(42, 16, d);
    ctx.fillStyle = '#07090e'; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#182032'; ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 60) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 0; y < H; y += 60) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    const { x, y } = orb.current;
    const distance = Math.hypot(cursor.current.x - x, cursor.current.y - y);
    const contact = cursor.current.active && distance <= radius;
    const gradient = ctx.createRadialGradient(x - 5, y - 7, 2, x, y, radius);
    gradient.addColorStop(0, contact ? '#cffafe' : '#67e8f9'); gradient.addColorStop(.5, contact ? '#06b6d4' : '#155e75'); gradient.addColorStop(1, '#0c2635');
    ctx.beginPath(); ctx.arc(x, y, radius, 0, Math.PI * 2); ctx.fillStyle = gradient; ctx.fill();
    ctx.beginPath(); ctx.arc(x, y, radius + 5, 0, Math.PI * 2); ctx.strokeStyle = contact ? '#22d3ee' : '#1e3a4c'; ctx.lineWidth = 1.5; ctx.stroke();
    const current = interrupt.current;
    if (current && !current.answered) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(current.shape === 'diamond' ? Math.PI / 4 : 0); ctx.fillStyle = current.color; ctx.strokeStyle = current.color; ctx.lineWidth = 3;
      const size = radius * 0.42;
      if (current.shape === 'circle') { ctx.beginPath(); ctx.arc(0, 0, size, 0, Math.PI * 2); ctx.fill(); }
      else if (current.shape === 'square' || current.shape === 'diamond') ctx.fillRect(-size * .75, -size * .75, size * 1.5, size * 1.5);
      else { ctx.beginPath(); ctx.moveTo(0, -size); ctx.lineTo(size, size); ctx.lineTo(-size, size); ctx.closePath(); ctx.fill(); }
      ctx.restore();
    }
    if (cursor.current.active) {
      ctx.beginPath(); ctx.arc(cursor.current.x, cursor.current.y, 4, 0, Math.PI * 2); ctx.fillStyle = contact ? '#fff' : '#f43f5e'; ctx.fill();
    }
    ctx.fillStyle = '#475569'; ctx.font = '11px Consolas'; ctx.textAlign = 'left'; ctx.fillText(`TRACKING FIELD · ${(seconds).toFixed(1)}s`, 16, 22);
  };

  const finish = () => {
    runningRef.current = false;
    const pct = totalTime.current > 0 ? timeOnTarget.current / totalTime.current : 0;
    const base = mean(baselineContact.current);
    const post = mean(postInterruptContact.current);
    onComplete(createPayload({
      engineId: 'E04', vectorId: 'SPEED', startedAt: startTime.current, trials: interruptTotal.current, correct: interruptCorrect.current,
      rawRt: interruptRts.current, bioRt: interruptRts.current, difficultyStart: difficulty, difficultyEnd: difficulty,
      targetRtMs: 500,
      metrics: { timeOnTargetPct: pct, interruptRtBioMs: mean(interruptRts.current), dualTaskTrackingDropoffPct: base > 0 ? Math.max(0, (base - post) / base) : 0, interruptsAnswered: interruptCorrect.current }
    }));
  };

  useEffect(() => {
    if (!running) return;
    runningRef.current = true;
    startTime.current = performance.now();
    lastFrame.current = startTime.current;
    nextInterrupt.current = startTime.current + lerp(2800, 900, difficulty / 100);
    let raf = 0;
    const loop = (timestamp: number) => {
      if (!runningRef.current) return;
      const dt = Math.min(50, timestamp - lastFrame.current);
      lastFrame.current = timestamp;
      const elapsed = timestamp - startTime.current;
      const seconds = elapsed / 1000;
      const p = positionAt(seconds);
      orb.current = p;
      const radius = lerp(42, 16, difficulty / 100);
      const contact = cursor.current.active && Math.hypot(cursor.current.x - p.x, cursor.current.y - p.y) <= radius;
      timeOnTarget.current += contact ? dt : 0;
      totalTime.current += dt;
      if (elapsed > 2000 && !interrupt.current) baselineContact.current.push(contact ? 1 : 0);
      if (interrupt.current && !interrupt.current.answered && elapsed - interrupt.current.start < 900) postInterruptContact.current.push(contact ? 1 : 0);
      if (timestamp >= nextInterrupt.current && !interrupt.current) {
        const options = [
          { key: 'W', shape: 'circle', color: '#22d3ee' },
          { key: 'A', shape: 'triangle', color: '#f59e0b' },
          { key: 'S', shape: 'square', color: '#10b981' },
          { key: 'D', shape: 'diamond', color: '#8b5cf6' }
        ] as const;
        const chosen = randomChoice(options);
        interrupt.current = { ...chosen, start: elapsed, expires: timestamp + 750, answered: false };
        interruptTotal.current++;
        setTrial(interruptTotal.current);
      }
      if (interrupt.current && !interrupt.current.answered && timestamp > interrupt.current.expires) {
        feedbackTone(false);
        interrupt.current.answered = true;
        interrupt.current = null;
        nextInterrupt.current = timestamp + lerp(2800, 900, difficulty / 100) * (0.8 + Math.random() * 0.4);
      }
      draw(seconds);
      lastPaint.current = timestamp + LatencyProfiler.getInstance().getSnapshot().frameIntervalMs;
      if (timeLabel.current) timeLabel.current.textContent = `${Math.max(0, 60 - seconds).toFixed(1)}s`;
      if (elapsed >= 60000) { finish(); return; }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { runningRef.current = false; cancelAnimationFrame(raf); };
  }, [running]);

  useKeyboard((event) => {
    const current = interrupt.current;
    if (!current || current.answered) return;
    const key = event.key.toUpperCase();
    if (!['W', 'A', 'S', 'D'].includes(key)) return;
    const correct = key === current.key;
    const { bio } = LatencyProfiler.getInstance().compensate(eventTime(event), lastPaint.current);
    interruptRts.current.push(bio);
    if (correct) interruptCorrect.current++;
    feedbackTone(correct);
    current.answered = true;
    interrupt.current = null;
    nextInterrupt.current = performance.now() + lerp(2800, 900, difficulty / 100) * (0.8 + Math.random() * 0.4);
  }, running);

  const move = (event: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    cursor.current = { x: (event.clientX - rect.left) * W / rect.width, y: (event.clientY - rect.top) * H / rect.height, active: true };
  };

  return (
    <EngineShell title="E04 · Kinetic Pursuit" subtitle="Continuous dual-task tracking · 60 second endurance field" accent="#06b6d4" difficulty={difficulty} trial={trial} totalTrials={Math.max(1, Math.round(60000 / lerp(2800, 900, difficulty / 100)))} onExit={onExit} onStart={() => setRunning(true)}
      hud={<span className="text-cyan-300" ref={timeLabel}>60.0s</span>}>
      {(isRunning) => {
        
        return <div className="h-full flex flex-col items-center justify-center gap-3">
          <canvas ref={canvasRef} onMouseMove={move} onMouseEnter={() => { cursor.current.active = true; }} onMouseLeave={() => { cursor.current.active = false; }} className="rounded border border-grid cursor-none max-w-[96%]" />
          <div className="text-xs font-mono text-slate-500">TRACK THE ORB · CYAN CIRCLE [W] · AMBER TRIANGLE [A] · EMERALD SQUARE [S] · VIOLET DIAMOND [D]</div>
        </div>;
      }}
    </EngineShell>
  );
}
