import { useEffect, useRef, useState } from 'react';
import type { CognitiveEngineProps } from '../../types/cognition';
import { lerp, mean } from '../../types/cognition';
import { EngineShell } from '../../components/shared/EngineShell';
import { StaircaseController, targetRtForDifficulty } from '../../core/StaircaseController';
import { LatencyProfiler, eventTime } from '../../core/LatencyProfiler';
import { audio } from '../../core/AudioSynthesizer';
import { createPayload } from '../../core/session';
import { SessionTracker, feedbackTone, randomChoice, useEscape, useKeyboard } from '../engineUtils';

interface Trial { digit: number; letter: string; quadrant: number; switchTrial: boolean; iti: number; }
const VOWELS = ['A', 'E', 'I', 'O', 'U'];
const LETTERS = 'AEIOUBCDFGJKLMNPQRSTVWXYZ'.split('');

export default function Engine03TaskSwitching({ difficulty, onComplete, onExit }: CognitiveEngineProps) {
  const staircase = useRef(new StaircaseController(difficulty));
  const tracker = useRef(new SessionTracker());
  const trials = useRef<Trial[]>([]);
  const index = useRef(0);
  const current = useRef<Trial | null>(null);
  const paint = useRef(0);
  const phase = useRef<'idle' | 'stimulus' | 'feedback'>('idle');
  const repeatRt = useRef<number[]>([]);
  const switchRt = useRef<number[]>([]);
  const timeout = useRef<number[]>([]);
  const [trial, setTrial] = useState(0);
  const [running, setRunning] = useState(false);
  const [display, setDisplay] = useState<Trial | null>(null);
  const [feedback, setFeedback] = useState<'hit' | 'miss' | null>(null);
  useEscape(onExit);

  const later = (fn: () => void, ms: number) => { timeout.current.push(window.setTimeout(fn, ms)); };
  const clear = () => { timeout.current.forEach(clearTimeout); timeout.current = []; };

  const startTrial = (i: number) => {
    const config = trials.current[i];
    current.current = config;
    setFeedback(null);
    phase.current = 'feedback';
    later(() => {
      setDisplay(config);
      requestAnimationFrame((ts) => { paint.current = ts + LatencyProfiler.getInstance().getSnapshot().frameIntervalMs; });
      phase.current = 'stimulus';
      if (staircase.current.difficulty > 50 && Math.random() < 0.5) {
        audio.speakPhoneme(Math.random() < 0.5 ? (config.digit % 2 ? 'ODD' : 'EVEN') : (VOWELS.includes(config.letter) ? 'VOWEL' : 'CONSONANT'));
      }
      later(() => resolve(null), 2200);
    }, config.iti);
  };

  const resolve = (key: 'left' | 'right' | null, timestamp?: number) => {
    if (phase.current !== 'stimulus' || !current.current) return;
    const config = current.current;
    phase.current = 'feedback';
    clear();
    const top = config.quadrant <= 2;
    const expected = top ? (config.digit % 2 === 0 ? 'left' : 'right') : (VOWELS.includes(config.letter) ? 'left' : 'right');
    const correct = key === expected;
    const { raw, bio } = LatencyProfiler.getInstance().compensate(timestamp ?? performance.now(), paint.current);
    tracker.current.record(raw, key ? bio : 2200, correct);
    if (key) (config.switchTrial ? switchRt : repeatRt).current.push(bio);
    staircase.current.record(correct, bio <= targetRtForDifficulty(staircase.current.difficulty));
    feedbackTone(correct);
    setFeedback(correct ? 'hit' : 'miss');
    index.current++;
    setTrial(index.current);
    later(() => {
      setDisplay(null);
      if (index.current >= 40) finish(); else startTrial(index.current);
    }, 280);
  };

  const finish = () => {
    const t = tracker.current;
    const repeat = mean(repeatRt.current), switchMean = mean(switchRt.current);
    onComplete(createPayload({
      engineId: 'E03', vectorId: 'SPEED', startedAt: t.startedAt, trials: t.trials, correct: t.correct,
      rawRt: t.raw(), bioRt: t.bio(), difficultyStart: staircase.current.start, difficultyEnd: staircase.current.difficulty,
      targetRtMs: targetRtForDifficulty(staircase.current.difficulty),
      metrics: { repeatMeanRtMs: repeat, switchMeanRtMs: switchMean, switchCostDeltaMs: switchMean - repeat }
    }));
  };

  useEffect(() => {
    if (!running) return;
    let previousQuadrant = Math.floor(Math.random() * 4) + 1;
    trials.current = Array.from({ length: 40 }, (_, i) => {
      const switchTrial = i > 0 && Math.random() < 0.5;
      const quadrant = switchTrial ? (previousQuadrant % 4) + 1 : previousQuadrant;
      previousQuadrant = quadrant;
      return { digit: 1 + Math.floor(Math.random() * 9), letter: randomChoice(LETTERS), quadrant, switchTrial, iti: lerp(500, 80, staircase.current.difficulty / 100) * (0.8 + Math.random() * 0.4) };
    });
    tracker.current.reset();
    startTrial(0);
    return clear;
  }, [running]);

  useKeyboard((event) => {
    const key = event.key.toLowerCase();
    if (key === 'a') { event.preventDefault(); resolve('left', eventTime(event)); }
    if (key === 'd') { event.preventDefault(); resolve('right', eventTime(event)); }
  }, running);

  const top = (display?.quadrant ?? 1) <= 2;
  const leftLabel = top ? 'EVEN' : 'VOWEL';
  const rightLabel = top ? 'ODD' : 'CONSONANT';
  return (
    <EngineShell title="E03 · Executive Task-Switching" subtitle="Quadrant-cued context shifting · repeat/switch cost" accent="#06b6d4" difficulty={staircase.current.difficulty} trial={trial} totalTrials={40} onExit={onExit} onStart={() => setRunning(true)}>
      {(isRunning) => {
        
        return <div className="h-full p-6 flex flex-col">
          <div className="grid grid-cols-2 grid-rows-2 gap-3 flex-1 min-h-0">
            {[1, 2, 3, 4].map((q) => {
              const active = display?.quadrant === q;
              const isTop = q <= 2;
              return <div key={q} className={`relative rounded-lg border flex items-center justify-center transition-colors duration-75 ${active ? (isTop ? 'border-cyan-400 bg-cyan-400/10' : 'border-fuchsia-400 bg-fuchsia-400/10') : 'border-grid bg-panel/40'}`}>
                <span className="absolute top-3 left-3 text-[10px] font-mono text-slate-600">Q{q} · {isTop ? 'NUMBER / CYAN' : 'LETTER / MAGENTA'}</span>
                {active && <div className={`text-7xl font-mono tracking-wider ${feedback === 'hit' ? 'text-emerald-300' : feedback === 'miss' ? 'text-rose-400' : 'text-white'}`}>{display.digit}{display.letter}</div>}
              </div>;
            })}
          </div>
          <div className="h-16 flex items-center justify-center gap-10 font-mono text-sm">
            <span className="text-slate-400"><kbd className="rounded border border-grid bg-void px-2 py-1 text-cyan-300">A</kbd> {leftLabel}</span><span className="text-slate-600">|</span><span className="text-slate-400">{rightLabel} <kbd className="rounded border border-grid bg-void px-2 py-1 text-cyan-300">D</kbd></span>
          </div>
        </div>;
      }}
    </EngineShell>
  );
}
