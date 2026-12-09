import { useEffect, useRef, type RefObject } from 'react';
import type { CognitiveEngineProps } from '../types/cognition';

export function useKeyboard(handler: (event: KeyboardEvent) => void, enabled = true): void {
  const handlerRef = useRef(handler);
  handlerRef.current = handler;
  useEffect(() => {
    if (!enabled) return;
    const listener = (event: KeyboardEvent) => handlerRef.current(event);
    window.addEventListener('keydown', listener, { passive: false });
    return () => window.removeEventListener('keydown', listener);
  }, [enabled]);
}

export function useDesynchronizedCanvas(ref: RefObject<HTMLCanvasElement | null>, width: number, height: number): void {
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    const ctx = canvas.getContext('2d', { alpha: false, desynchronized: true });
    ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
  }, [ref, width, height]);
}

export function useEscape(onExit: () => void): void {
  useKeyboard((event) => { if (event.key === 'Escape') onExit(); });
}

export class SessionTracker {
  readonly rawRt = new Float64Array(4096);
  readonly bioRt = new Float64Array(4096);
  sampleCount = 0;
  correct = 0;
  trials = 0;
  startedAt = performance.now();

  record(raw: number, bio: number, correct: boolean): void {
    if (this.sampleCount < this.rawRt.length) {
      this.rawRt[this.sampleCount] = raw;
      this.bioRt[this.sampleCount] = bio;
      this.sampleCount++;
    }
    this.trials++;
    if (correct) this.correct++;
  }

  raw(): Float64Array { return this.rawRt.subarray(0, this.sampleCount); }
  bio(): Float64Array { return this.bioRt.subarray(0, this.sampleCount); }

  reset(): void {
    this.rawRt.fill(0);
    this.bioRt.fill(0);
    this.sampleCount = 0;
    this.correct = 0;
    this.trials = 0;
    this.startedAt = performance.now();
  }
}

export function randomChoice<T>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

export function sampleWithoutReplacement<T>(items: readonly T[], count: number): T[] {
  const copy = [...items];
  const result: T[] = [];
  while (copy.length && result.length < count) result.push(copy.splice(Math.floor(Math.random() * copy.length), 1)[0]);
  return result;
}

export function feedbackTone(correct: boolean): void {
  void import('../core/AudioSynthesizer').then(({ audio }) => correct ? audio.playHitTone() : audio.playErrorTone());
}

export type EngineComponent = (props: CognitiveEngineProps) => JSX.Element;
