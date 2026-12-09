import { useEffect, useId, useRef } from 'react';
import { Info, X } from 'lucide-react';
import { ENGINE_GUIDES } from '../../engines/engineGuides';

interface EngineGuideDialogProps {
  engineId: string;
  title: string;
  accent: string;
  onClose: () => void;
  status?: string;
}

export function EngineGuideDialog({ engineId, title, accent, onClose, status }: EngineGuideDialogProps) {
  const closeButton = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  const titleId = useId();
  onCloseRef.current = onClose;
  const guide = ENGINE_GUIDES[engineId] ?? {
    goal: 'Follow the on-screen prompt and use the indicated controls to respond.',
    steps: ['Open the engine to begin a session.']
  };

  useEffect(() => {
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const frame = requestAnimationFrame(() => closeButton.current?.focus({ preventScroll: true }));
    const restoreFocus = () => {
      if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
    };
    const listener = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopImmediatePropagation();
        onCloseRef.current();
        return;
      }
      if (event.key === 'Tab') {
        event.preventDefault();
        event.stopImmediatePropagation();
        closeButton.current?.focus();
        return;
      }
      event.stopImmediatePropagation();
    };
    window.addEventListener('keydown', listener, true);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('keydown', listener, true);
      restoreFocus();
      // Mouse dismissal can move focus to the backdrop after the click event.
      // Restore once more after the click, unless another dialog has opened.
      setTimeout(() => {
        if (!document.querySelector('[role="dialog"][aria-modal="true"]')) restoreFocus();
      }, 0);
    };
  }, []);

  return (
    <div
      className="fixed inset-0 z-[100] bg-black/75 flex items-center justify-center p-6"
      onClick={onClose}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) event.preventDefault();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="w-full max-w-xl rounded-xl border border-grid bg-panel shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="p-5 border-b border-grid flex items-start gap-3">
          <div className="p-2 rounded-lg" style={{ backgroundColor: `${accent}18`, color: accent }}>
            <Info size={18} />
          </div>
          <div className="min-w-0">
            <div className="text-[10px] tracking-[0.3em] text-slate-500">HOW TO PLAY · {engineId}</div>
            <h2 id={titleId} className="text-lg font-semibold mt-1">{title.replace(/^E\d{2}\s*·\s*/, '')}</h2>
          </div>
          <button ref={closeButton} onClick={onClose} className="ml-auto p-2 rounded hover:bg-white/5 text-slate-400 hover:text-white" aria-label="Close instructions">
            <X size={18} />
          </button>
        </div>
        <div className="p-5">
          <p className="text-sm leading-relaxed text-slate-300">{guide.goal}</p>
          <ol className="mt-5 space-y-3">
            {guide.steps.map((step, index) => (
              <li key={index} className="flex gap-3 text-xs leading-relaxed text-slate-400">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-grid font-mono text-[10px] text-slate-500">{index + 1}</span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </div>
        <div className="px-5 py-3 border-t border-grid flex items-center justify-between gap-4 text-[10px] font-mono text-slate-600">
          <span>{status ?? 'ENGINE BRIEFING'}</span>
          <span className="shrink-0">ESC TO CLOSE</span>
        </div>
      </div>
    </div>
  );
}
