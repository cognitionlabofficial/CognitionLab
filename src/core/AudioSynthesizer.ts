import { LatencyProfiler } from './LatencyProfiler';

export class AudioSynthesizer {
  private static instance: AudioSynthesizer | null = null;
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private drone: { left: OscillatorNode; right: OscillatorNode; gain: GainNode } | null = null;

  static getInstance(): AudioSynthesizer {
    return this.instance ??= new AudioSynthesizer();
  }

  private ensure(): AudioContext {
    if (!this.ctx) {
      this.ctx = new AudioContext({ latencyHint: 'interactive' });
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.72;
      this.master.connect(this.ctx.destination);
      const measured = ((this.ctx.baseLatency || 0) + (this.ctx.outputLatency || 0)) * 1000;
      LatencyProfiler.getInstance().setAudioLatency(measured);
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    return this.ctx;
  }

  private envelope(gain: GainNode, start: number, peak: number, duration: number): void {
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), start + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  }

  playHitTone(): void {
    const ctx = this.ensure();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.exponentialRampToValueAtTime(1320, now + 0.045);
    this.envelope(gain, now, 0.2, 0.05);
    osc.connect(gain).connect(this.master!);
    osc.start(now);
    osc.stop(now + 0.052);
  }

  playErrorTone(): void {
    const ctx = this.ensure();
    const now = ctx.currentTime;
    const gain = ctx.createGain();
    this.envelope(gain, now, 0.13, 0.11);
    gain.connect(this.master!);
    for (const frequency of [140, 148]) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = frequency;
      osc.connect(gain);
      osc.start(now);
      osc.stop(now + 0.115);
    }
  }

  playStrobeClick(): void {
    const ctx = this.ensure();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.value = 2000;
    this.envelope(gain, now, 0.12, 0.008);
    osc.connect(gain).connect(this.master!);
    osc.start(now);
    osc.stop(now + 0.01);
  }

  playSpatialTone(pan: -1 | 0 | 1, frequency: number): void {
    const ctx = this.ensure();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const panner = ctx.createStereoPanner();
    osc.type = 'sine';
    osc.frequency.value = frequency;
    panner.pan.value = pan;
    this.envelope(gain, now, 0.19, 0.22);
    osc.connect(gain).connect(panner).connect(this.master!);
    osc.start(now);
    osc.stop(now + 0.23);
  }

  speakPhoneme(letter: string): void {
    if ('speechSynthesis' in window && window.speechSynthesis.getVoices().length > 0) {
      const utterance = new SpeechSynthesisUtterance(letter);
      utterance.rate = 1.8;
      utterance.pitch = 1;
      utterance.volume = 0.8;
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(utterance);
      return;
    }
    const ctx = this.ensure();
    const now = ctx.currentTime;
    const formants: Record<string, [number, number]> = {
      A: [730, 1090], E: [530, 1840], I: [390, 1990], O: [570, 840], U: [440, 1020],
      C: [300, 2200], H: [500, 1700], K: [350, 2400], L: [380, 1300], Q: [450, 900],
      R: [420, 1250], S: [320, 2600], T: [360, 2500]
    };
    const [f1, f2] = formants[letter.toUpperCase()] ?? [500, 1500];
    for (const [index, frequency] of [f1, f2].entries()) {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.value = frequency;
      filter.type = 'bandpass';
      filter.frequency.value = frequency;
      filter.Q.value = 4 + index;
      this.envelope(gain, now, 0.11 / (index + 1), 0.14);
      osc.connect(filter).connect(gain).connect(this.master!);
      osc.start(now);
      osc.stop(now + 0.15);
    }
  }

  toggleGammaFocusDrone(enabled: boolean): void {
    const ctx = this.ensure();
    if (!enabled && this.drone) {
      const { left, right, gain } = this.drone;
      gain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.03);
      window.setTimeout(() => { try { left.stop(); right.stop(); } catch { /* already stopped */ } }, 180);
      this.drone = null;
      return;
    }
    if (enabled && !this.drone) {
      const left = ctx.createOscillator();
      const right = ctx.createOscillator();
      const merger = ctx.createChannelMerger(2);
      const gain = ctx.createGain();
      left.frequency.value = 200;
      right.frequency.value = 240;
      left.type = 'sine';
      right.type = 'sine';
      gain.gain.value = 0.03;
      left.connect(merger, 0, 0);
      right.connect(merger, 0, 1);
      merger.connect(gain).connect(ctx.destination);
      left.start();
      right.start();
      this.drone = { left, right, gain };
    }
  }

  playNoiseMask(durationMs = 180): void {
    const ctx = this.ensure();
    const length = Math.ceil(ctx.sampleRate * durationMs / 1000);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource();
    const gain = ctx.createGain();
    source.buffer = buffer;
    gain.gain.value = 0.035;
    source.connect(gain).connect(this.master!);
    source.start();
  }
}

export const audio = AudioSynthesizer.getInstance();
