import { useEffect, useRef, useState } from 'react';
import type { CognitiveEngineProps, TelemetryValue } from '../../types/cognition';
import { clamp, lerp } from '../../types/cognition';
import { EngineShell } from '../../components/shared/EngineShell';
import { StaircaseController, targetRtForDifficulty } from '../../core/StaircaseController';
import { LatencyProfiler, eventTime } from '../../core/LatencyProfiler';
import { audio } from '../../core/AudioSynthesizer';
import { createPayload } from '../../core/session';
import { feedbackTone, randomChoice, useEscape, useKeyboard } from '../engineUtils';

type Channel = 'position' | 'letter' | 'glyph' | 'pan';
interface Stimulus { position: number; letter: string; glyph: number; color: string; pan: -1 | 0 | 1; matches: Record<Channel, boolean>; }
const LETTERS = ['C', 'H', 'K', 'L', 'Q', 'R', 'S', 'T'];
const COLORS = ['#06b6d4', '#f59e0b', '#10b981', '#f43f5e'];
const KEYS: Record<string, Channel> = { a: 'position', l: 'letter', f: 'glyph', j: 'pan' };

function inverseNormal(p: number): number {
  const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239];
  const b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572];
  const c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
  const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
  const plow = 0.02425, phigh = 1 - plow;
  if (p < plow) { const q = Math.sqrt(-2 * Math.log(p)); return (((((c[0]*q+c[1])*q+c[2])*q+c[3])*q+c[4])*q+c[5]) / ((((d[0]*q+d[1])*q+d[2])*q+d[3])*q+1); }
  if (p > phigh) { const q = Math.sqrt(-2 * Math.log(1-p)); return -(((((c[0]*q+c[1])*q+c[2])*q+c[3])*q+c[4])*q+c[5]) / ((((d[0]*q+d[1])*q+d[2])*q+d[3])*q+1); }
  const q = p - .5, r = q*q;
  return (((((a[0]*r+a[1])*r+a[2])*r+a[3])*r+a[4])*r+a[5])*q / (((((b[0]*r+b[1])*r+b[2])*r+b[3])*r+b[4])*r+1);
}

export default function Engine05QuadModalNBack({ difficulty, onComplete, onExit }: CognitiveEngineProps) {
  const staircase = useRef(new StaircaseController(difficulty));
  const n = Math.max(1, Math.floor(1 + difficulty / 18));
  const channels = useRef<Channel[]>(['position', 'letter', ...(difficulty >= 25 ? ['glyph' as const] : []), ...(difficulty >= 50 ? ['pan' as const] : [])]);
  const history = useRef<Stimulus[]>([]);
  const current = useRef<Stimulus | null>(null);
  const responses = useRef<Partial<Record<Channel, { pressed: boolean; raw: number; bio: number }>>>({});
  const stats = useRef<Record<Channel, { hits: number; misses: number; falseAlarms: number; correctRejections: number; correct: number; total: number }>>({ position: { hits:0,misses:0,falseAlarms:0,correctRejections:0,correct:0,total:0 }, letter: { hits:0,misses:0,falseAlarms:0,correctRejections:0,correct:0,total:0 }, glyph: { hits:0,misses:0,falseAlarms:0,correctRejections:0,correct:0,total:0 }, pan: { hits:0,misses:0,falseAlarms:0,correctRejections:0,correct:0,total:0 } });
  const rawRts = useRef<number[]>([]), bioRts = useRef<number[]>([]);
  const paint = useRef(0);
  const correctTotal = useRef(0), total = useRef(0);
  const [running, setRunning] = useState(false);
  const [step, setStep] = useState(0);
  const [stimulus, setStimulus] = useState<Stimulus | null>(null);
  const [flash, setFlash] = useState(false);
  const totalSteps = 20 + n;
  useEscape(onExit);

  const generate = (index: number): Stimulus => {
    const h = history.current;
    const next: Stimulus = { position: Math.floor(Math.random()*9), letter: randomChoice(LETTERS), glyph: Math.floor(Math.random()*4), color: randomChoice(COLORS), pan: randomChoice([-1,0,1] as const), matches: { position:false,letter:false,glyph:false,pan:false } };
    if (index >= n) {
      const previous = h[index - n];
      for (const channel of channels.current) {
        const match = Math.random() < 0.30;
        next.matches[channel] = match;
        if (match) {
          if (channel === 'position') next.position = previous.position;
          if (channel === 'letter') next.letter = previous.letter;
          if (channel === 'glyph') { next.glyph = previous.glyph; next.color = previous.color; }
          if (channel === 'pan') next.pan = previous.pan;
        } else if (channel === 'position' && next.position === previous.position) next.position = (next.position + 1 + Math.floor(Math.random()*8)) % 9;
        else if (channel === 'letter' && next.letter === previous.letter) next.letter = LETTERS[(LETTERS.indexOf(next.letter)+1)%LETTERS.length];
        else if (channel === 'glyph' && next.glyph === previous.glyph && next.color === previous.color) next.glyph = (next.glyph+1)%4;
        else if (channel === 'pan' && next.pan === previous.pan) next.pan = previous.pan === -1 ? 0 : -1;
      }
    }
    return next;
  };

  const evaluateStep = () => {
    const s = current.current;
    if (!s) return;
    for (const channel of channels.current) {
      const response = responses.current[channel];
      const pressed = response?.pressed ?? false;
      const match = s.matches[channel];
      const correct = pressed === match;
      const stat = stats.current[channel];
      if (match && pressed) stat.hits++; else if (match) stat.misses++; else if (pressed) stat.falseAlarms++; else stat.correctRejections++;
      stat.total++; if (correct) { stat.correct++; correctTotal.current++; }
      total.current++;
      if (response?.pressed) { rawRts.current.push(response.raw); bioRts.current.push(response.bio); }
      staircase.current.record(correct, (response?.bio ?? 9999) <= targetRtForDifficulty(staircase.current.difficulty));
    }
  };

  const finish = () => {
    const channelAccuracyMap: Record<string, number> = {};
    let hitRate = 0, faRate = 0, active = 0;
    for (const channel of channels.current) {
      const s = stats.current[channel];
      channelAccuracyMap[channel] = s.total ? s.correct/s.total : 0;
      hitRate += (s.hits + .5) / Math.max(1, s.hits + s.misses + 1);
      faRate += (s.falseAlarms + .5) / Math.max(1, s.falseAlarms + s.correctRejections + 1);
      active++;
    }
    const dPrime = inverseNormal(clamp(hitRate/active, .01, .99)) - inverseNormal(clamp(faRate/active, .01, .99));
    onComplete(createPayload({
      engineId: 'E05', vectorId: 'COMPUTE', startedAt: startTime.current, trials: total.current, correct: correctTotal.current,
      rawRt: rawRts.current, bioRt: bioRts.current, difficultyStart: staircase.current.start, difficultyEnd: staircase.current.difficulty,
      targetRtMs: targetRtForDifficulty(staircase.current.difficulty),
      metrics: { nBackLevel: n, dPrimeSensitivity: dPrime, channelAccuracyMap: channelAccuracyMap as Record<string, number>, activeChannels: active }
    }));
  };
  const startTime = useRef(performance.now());

  useEffect(() => {
    if (!running) return;
    startTime.current = performance.now();
    const stepMs = lerp(2800, 1800, (difficulty % 20) / 20);
    let cancelled = false;
    let timer = 0;
    const runStep = (index: number) => {
      if (cancelled) return;
      if (index >= totalSteps) { finish(); return; }
      const next = generate(index);
      history.current.push(next);
      current.current = next;
      responses.current = {};
      setStimulus(next); setStep(index + 1); setFlash(true);
      if (channels.current.includes('letter')) audio.speakPhoneme(next.letter);
      if (channels.current.includes('pan')) audio.playSpatialTone(next.pan, 420);
      requestAnimationFrame((ts) => { paint.current = ts + LatencyProfiler.getInstance().getSnapshot().frameIntervalMs; });
      window.setTimeout(() => setFlash(false), Math.min(500, stepMs * .3));
      timer = window.setTimeout(() => { evaluateStep(); runStep(index + 1); }, stepMs);
    };
    runStep(0);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [running]);

  useKeyboard((event) => {
    const channel = KEYS[event.key.toLowerCase()];
    if (!channel || !channels.current.includes(channel) || responses.current[channel]) return;
    const { raw, bio } = LatencyProfiler.getInstance().compensate(eventTime(event), paint.current);
    responses.current[channel] = { pressed: true, raw, bio };
    feedbackTone(true);
  }, running);

  return (
    <EngineShell title={`E05 · Quad-Modal ${n}-Back`} subtitle="Position [A] · phoneme [L] · glyph [F] · stereo pan [J]" accent="#8b5cf6" difficulty={staircase.current.difficulty} trial={step} totalTrials={totalSteps} onExit={onExit} onStart={() => setRunning(true)}>
      {(isRunning) => {
        
        return <div className="h-full flex flex-col items-center justify-center gap-6">
          <div className={`grid grid-cols-3 gap-2 p-3 rounded-xl border border-grid bg-panel transition-opacity ${flash ? 'opacity-100' : 'opacity-75'}`}>
            {Array.from({length:9}, (_,i) => <div key={i} className={`w-24 h-24 rounded-lg border flex items-center justify-center ${stimulus?.position === i ? 'bg-violet-500/25 border-violet-400' : 'bg-void border-grid'}`}>
              {stimulus?.position === i && channels.current.includes('glyph') && <Glyph index={stimulus.glyph} color={stimulus.color} />}
            </div>)}
          </div>
          <div className="flex gap-3">
            {channels.current.map((channel) => <div key={channel} className="px-4 py-2 rounded border border-grid bg-panel text-xs font-mono text-slate-400"><span className="text-violet-300">[{channel === 'position' ? 'A' : channel === 'letter' ? 'L' : channel === 'glyph' ? 'F' : 'J'}]</span> {channel.toUpperCase()}</div>)}
          </div>
          <div className="text-[11px] text-slate-600 font-mono">PRESS ONLY WHEN THE CHANNEL MATCHES {n} STEPS AGO</div>
        </div>;
      }}
    </EngineShell>
  );
}

function Glyph({ index, color }: { index: number; color: string }) {
  return <svg width="56" height="56" viewBox="0 0 56 56">{index === 0 ? <circle cx="28" cy="28" r="18" fill={color}/> : index === 1 ? <rect x="11" y="11" width="34" height="34" rx="3" fill={color}/> : index === 2 ? <path d="M28 5 51 45H5Z" fill={color}/> : <path d="M28 4 36 20 54 28 36 36 28 52 20 36 2 28 20 20Z" fill={color}/>}</svg>;
}
