import { ArrowRight, Brain, Clock3, Crosshair, ShieldCheck, TrendingDown, TrendingUp, Zap } from 'lucide-react';
import type { SessionResult, SessionTelemetryPayload } from '../../types/cognition';
import { formatMs, formatPercent } from '../../core/session';

export function PostSessionReport({ result, payload, onContinue }: { result: SessionResult; payload: SessionTelemetryPayload; onContinue: () => void }) {
  const practice = result.practice ?? payload.practice ?? false;
  const delta = practice ? 0 : result.ratingAfter - result.ratingBefore;
  return (
    <div className="fixed inset-0 z-[100] bg-black/80 flex items-center justify-center p-6">
      <div className="w-full max-w-2xl rounded-xl border border-grid bg-panel shadow-2xl overflow-hidden">
        <div className="p-6 border-b border-grid flex items-center gap-4">
          <div className={`w-11 h-11 rounded-lg border flex items-center justify-center ${practice ? 'bg-violet-500/10 border-violet-500/20' : 'bg-emerald-500/10 border-emerald-500/20'}`}>
            {practice ? <ShieldCheck className="text-violet-300" size={22} /> : <Brain className="text-emerald-400" size={22} />}
          </div>
          <div>
            <div className="text-[10px] tracking-[0.3em] text-slate-500">{practice ? 'PRACTICE SESSION · STATS SAVED' : 'SESSION CONSOLIDATED'}</div>
            <h2 className="text-xl font-semibold mt-0.5">{practice ? 'Practice Report' : 'Neuroplasticity Report'}</h2>
          </div>
          <div className={`ml-auto text-right ${practice ? 'text-violet-300' : delta >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
            <div className="text-2xl font-mono flex items-center gap-1">
              {practice ? <ShieldCheck size={20} /> : delta >= 0 ? <TrendingUp size={20} /> : <TrendingDown size={20} />}
              {practice ? '0.0' : `${delta >= 0 ? '+' : ''}${delta.toFixed(1)}`}
            </div>
            <div className="text-[10px] text-slate-500">{practice ? 'ELO UNCHANGED' : 'VECTOR ELO'}</div>
          </div>
        </div>
        <div className="grid grid-cols-4 gap-px bg-grid">
          {[{ icon: Crosshair, label: 'ACCURACY', value: formatPercent(payload.accuracy) },
            { icon: Clock3, label: 'BIO RT', value: formatMs(payload.meanRtBioMs) },
            { icon: Zap, label: 'COGNITIVE JITTER', value: formatMs(payload.rtStdJitterMs) },
            { icon: Brain, label: 'TRIALS', value: String(payload.trialsCount) }].map(({ icon: Icon, label, value }) => (
            <div key={label} className="bg-panel p-5"><Icon size={15} className="text-slate-500 mb-3" /><div className="text-lg font-mono">{value}</div><div className="text-[9px] tracking-wider text-slate-600 mt-1">{label}</div></div>
          ))}
        </div>
        <div className="p-6">
          <div className="flex justify-between text-xs font-mono mb-2"><span className="text-slate-500">DIFFICULTY TRAJECTORY</span><span>{payload.difficultyStart.toFixed(1)} → {payload.difficultyEnd.toFixed(1)}</span></div>
          <div className="h-2 rounded bg-grid overflow-hidden"><div className="h-full bg-gradient-to-r from-cyan-500 to-violet-500" style={{ width: `${payload.difficultyEnd}%` }} /></div>
          {payload.brierScore != null && <div className="mt-4 text-xs text-slate-400">Brier score: <span className="font-mono text-rose-300">{payload.brierScore.toFixed(4)}</span></div>}
          <div className="mt-5 grid grid-cols-2 gap-2">
            {Object.entries(payload.metrics).slice(0, 8).map(([key, value]) => (
              <div key={key} className="flex justify-between gap-3 text-[11px] border-b border-grid/70 pb-1.5"><span className="text-slate-500">{key.replace(/([A-Z])/g, ' $1')}</span><span className="font-mono text-slate-300 truncate">{Array.isArray(value) ? value.join(', ') : typeof value === 'object' ? JSON.stringify(value) : String(value)}</span></div>
            ))}
          </div>
          <button onClick={onContinue} className="mt-6 w-full py-3 rounded-lg bg-slate-100 text-slate-950 text-sm font-semibold flex items-center justify-center gap-2 hover:bg-white">Continue <ArrowRight size={16} /></button>
        </div>
      </div>
    </div>
  );
}
