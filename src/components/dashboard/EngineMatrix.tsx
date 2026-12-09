import { useMemo, useState } from 'react';
import { ArrowUpRight, Dumbbell, Info, Search } from 'lucide-react';
import { ENGINES } from '../../engines/registry';
import type { DashboardData, EngineId, SessionMode, VectorId } from '../../types/cognition';
import { VECTOR_COLORS } from '../../types/cognition';
import { EngineGuideDialog } from '../shared/EngineGuideDialog';

export function EngineMatrix({data,onStart,compact=false}:{data:DashboardData;onStart:(id:EngineId,mode?:SessionMode)=>void;compact?:boolean}) {
  const [query,setQuery]=useState('');
  const [vector,setVector]=useState<VectorId|'ALL'>('ALL');
  const [guideId,setGuideId]=useState<EngineId|null>(null);
  const filtered=useMemo(()=>ENGINES.filter(e=>(vector==='ALL'||e.vectorId===vector)&&(!query||`${e.name} ${e.id} ${e.description}`.toLowerCase().includes(query.toLowerCase()))),[query,vector]);
  const guideEngine=ENGINES.find(e=>e.id===guideId);

  return <div>
    <div className="flex items-center gap-3 mb-4">
      <div className="relative"><Search size={14} className="absolute left-3 top-2.5 text-slate-600"/><input value={query} onChange={(e)=>setQuery(e.target.value)} placeholder="Search engines…" className="w-56 rounded-lg border border-grid bg-panel pl-9 pr-3 py-2 text-xs outline-none focus:border-slate-500"/></div>
      <div className="flex gap-1">{(['ALL','SPEED','COMPUTE','FLUID_IQ','SOCIAL_MEMORY','EPISTEMIC_LOGIC'] as const).map(v=><button key={v} onClick={()=>setVector(v)} className={`px-2.5 py-1.5 rounded text-[9px] font-mono border ${vector===v?'border-slate-500 text-white':'border-grid text-slate-600'}`}>{v.replace('_',' ')}</button>)}</div>
    </div>
    <div className={`grid ${compact?'grid-cols-4':'grid-cols-4'} gap-3`}>
      {filtered.map(engine=>{
        const state=data.engines.find(e=>e.engineId===engine.id);
        const color=VECTOR_COLORS[engine.vectorId];
        return <div key={engine.id} className="group relative flex flex-col rounded-xl border border-grid bg-panel hover:border-slate-500 transition-colors overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-0.5" style={{backgroundColor:color,opacity:.7}}/>
          <button onClick={()=>onStart(engine.id)} className="w-full flex-1 text-left p-4 rounded-xl">
            <div className="flex items-center pr-16">
              <span className="font-mono text-[10px]" style={{color}}>{engine.id}</span>
              <span className="ml-auto text-[8px] font-mono text-slate-700">{engine.category.toUpperCase()}</span>
              <ArrowUpRight size={14} className="ml-2 text-slate-700 group-hover:text-white"/>
            </div>
            <h3 className="text-sm font-semibold mt-3">{engine.name}</h3>
            <p className="text-[10px] leading-relaxed text-slate-500 mt-1.5 h-8 overflow-hidden">{engine.description}</p>
            <div className="mt-4 pt-3 border-t border-grid grid grid-cols-3 gap-1 text-[9px] font-mono">
              <div><div className="text-slate-300">{state?.engineRating.toFixed(0)??'1500'}</div><div className="text-slate-700">ELO</div></div>
              <div><div className="text-slate-300">{state?.currentDifficulty.toFixed(1)??'10.0'}</div><div className="text-slate-700">DIFF</div></div>
              <div><div className="text-slate-300">{state?.bestAccuracy?`${(state.bestAccuracy*100).toFixed(0)}%`:'—'}</div><div className="text-slate-700">BEST</div></div>
            </div>
          </button>
          <button
            onClick={()=>setGuideId(engine.id)}
            className="absolute right-3 top-3 z-10 flex items-center gap-1 rounded-md border border-grid bg-void/95 px-2 py-1 text-[9px] font-mono text-cyan-300 hover:border-cyan-400 hover:bg-cyan-500/10"
            aria-label={`How to play ${engine.name}`}
            aria-haspopup="dialog"
            title={`How to play ${engine.name}`}
          >
            <Info size={12}/> INFO
          </button>
          <div className="px-3 pb-3 -mt-1">
            <button
              onClick={()=>onStart(engine.id,'practice')}
              className="w-full flex items-center justify-center gap-1.5 rounded-md border border-violet-500/30 bg-violet-500/5 py-1.5 text-[9px] font-mono text-violet-300 hover:border-violet-400 hover:bg-violet-500/10"
              aria-label={`Practice ${engine.name}`}
              title={`Practice ${engine.name} — Elo unchanged`}
            >
              <Dumbbell size={11}/> PRACTICE <span className="text-violet-500">· ELO UNCHANGED</span>
            </button>
          </div>
        </div>;
      })}
    </div>
    {guideEngine && (
      <EngineGuideDialog
        engineId={guideEngine.id}
        title={`${guideEngine.id} · ${guideEngine.name}`}
        accent={VECTOR_COLORS[guideEngine.vectorId]}
        onClose={()=>setGuideId(null)}
        status="SELECT THE ENGINE CARD TO BEGIN"
      />
    )}
  </div>;
}
