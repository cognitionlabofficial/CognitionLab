import { useEffect, useRef, useState, type ReactNode } from 'react';
import { X, Activity, Gauge, Timer, Info, ShieldCheck } from 'lucide-react';
import { useCognitionStore } from '../../store/useCognitionStore';
import { EngineGuideDialog } from './EngineGuideDialog';

interface EngineShellProps {
  title: string;
  subtitle: string;
  accent: string;
  difficulty: number;
  trial: number;
  totalTrials: number;
  onExit: () => void;
  children: (running: boolean) => ReactNode;
  hud?: ReactNode;
  onStart?: () => void;
}

export function EngineShell({ title, subtitle, accent, difficulty, trial, totalTrials, onExit, children, hud, onStart }: EngineShellProps) {
  const [countdown, setCountdown] = useState(3);
  const [running, setRunning] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const practice = useCognitionStore((state) => state.activeEnginePractice);
  const countdownElapsed = useRef(0);
  const lowSpec = document.documentElement.dataset.lowSpec === 'true';
  const engineId = title.match(/^E\d{2}/)?.[0] ?? '';

  useEffect(() => {
    document.documentElement.classList.add('engine-active');
    if (lowSpec) document.documentElement.classList.add('low-spec-active');
    let frame = 0;
    if (!running && !helpOpen) {
      const started = performance.now() - countdownElapsed.current;
      const tick = () => {
        const elapsed = performance.now() - started;
        countdownElapsed.current = elapsed;
        const remaining = 3 - Math.floor(elapsed / 700);
        if (remaining <= 0) {
          setCountdown(0);
          setRunning(true);
          return;
        }
        setCountdown(remaining);
        frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    }
    return () => {
      cancelAnimationFrame(frame);
      document.documentElement.classList.remove('engine-active', 'low-spec-active');
    };
  }, [lowSpec, running, helpOpen]);

  useEffect(() => { if (running) onStart?.(); }, [running]);

  const progress = totalTrials > 0 ? Math.min(100, trial / totalTrials * 100) : 0;
  return (
    <div className="min-h-screen bg-void text-slate-100 flex flex-col select-none">
      <header className="relative z-[60] h-16 border-b border-grid bg-panel/95 flex items-center px-5 gap-5">
        <div className="w-1.5 h-9 rounded-full" style={{ backgroundColor: accent }} />
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="font-semibold tracking-wide text-sm">{title}</h1>
            {practice && (
              <span className="flex items-center gap-1 rounded border border-violet-500/40 bg-violet-500/10 px-1.5 py-0.5 text-[8px] font-mono tracking-wider text-violet-300">
                <ShieldCheck size={10} /> PRACTICE · ELO UNCHANGED
              </span>
            )}
          </div>
          <p className="text-[11px] text-slate-500 truncate">{subtitle}</p>
        </div>
        <div className="ml-auto flex items-center gap-6 text-xs font-mono">
          <span className="flex items-center gap-2 text-slate-400"><Gauge size={14} /> D {difficulty.toFixed(1)}</span>
          <span className="flex items-center gap-2 text-slate-400"><Activity size={14} /> {Math.min(trial, totalTrials)} / {totalTrials}</span>
          {hud}
          <button
            onClick={() => setHelpOpen(true)}
            className="flex items-center gap-1.5 rounded-md border border-grid bg-void/60 px-2.5 py-1.5 text-[10px] font-mono text-cyan-300 hover:border-cyan-400 hover:bg-cyan-500/10"
            aria-label={`How to play ${title}`}
            aria-haspopup="dialog"
            aria-expanded={helpOpen}
            title="How to play"
          >
            <Info size={14} /> HOW TO PLAY
          </button>
          <button onClick={onExit} className="p-2 rounded hover:bg-white/5 text-slate-400 hover:text-white" aria-label="Exit engine"><X size={18} /></button>
        </div>
      </header>
      <div className="h-0.5 bg-grid"><div className="h-full transition-[width] duration-200" style={{ width: `${progress}%`, backgroundColor: accent }} /></div>
      <main className="flex-1 relative overflow-hidden">{children(running)}</main>
      {!running && countdown > 0 && (
        <div className="absolute inset-0 z-50 bg-void/95 flex flex-col items-center justify-center">
          <div className="text-[11px] tracking-[0.4em] text-slate-500 mb-5">NEURAL LINK SYNCHRONIZING</div>
          <div className="text-8xl font-mono font-light" style={{ color: accent }}>{countdown}</div>
          <div className="mt-7 text-xs text-slate-500">Keep your eyes on the fixation point</div>
        </div>
      )}
      <footer className="h-8 border-t border-grid bg-panel/80 px-4 flex items-center justify-between text-[10px] font-mono text-slate-600">
        <span>HARDWARE-COMPENSATED TELEMETRY</span>
        <span className="flex items-center gap-1.5"><Timer size={11} /> ESC TO ABORT</span>
      </footer>
      {helpOpen && (
        <EngineGuideDialog
          engineId={engineId}
          title={title}
          accent={accent}
          onClose={() => setHelpOpen(false)}
          status={running ? 'SESSION CONTINUES BEHIND THIS PANEL' : 'COUNTDOWN PAUSED WHILE HELP IS OPEN'}
        />
      )}
    </div>
  );
}

export function WagerBar({ value, onChange, disabled }: { value: number; onChange: (v: number) => void; disabled?: boolean }) {
  const tiers = [0.55, 0.65, 0.75, 0.85, 0.95];
  return (
    <div className="flex items-center gap-2">
      <span className="text-[10px] font-mono text-slate-500">CONFIDENCE</span>
      {tiers.map((tier, i) => (
        <button key={tier} disabled={disabled} onClick={() => onChange(tier)} className={`px-2.5 py-1 rounded border text-[10px] font-mono transition-colors ${Math.abs(value - tier) < 0.01 ? 'border-axiom bg-axiom/15 text-rose-300' : 'border-grid text-slate-500 hover:text-slate-300'}`}>
          {i + 1} · {Math.round(tier * 100)}%
        </button>
      ))}
    </div>
  );
}
