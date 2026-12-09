import { Activity, BrainCircuit, ChartNoAxesCombined, Cpu, LayoutDashboard, Library, Zap } from 'lucide-react';
import type { DashboardData } from '../../types/cognition';
import { VECTOR_COLORS } from '../../types/cognition';

export type View='dashboard'|'engines'|'analytics'|'personas';
const NAV=[{id:'dashboard',label:'Command Deck',icon:LayoutDashboard},{id:'engines',label:'Engine Matrix',icon:BrainCircuit},{id:'analytics',label:'Telemetry Lab',icon:ChartNoAxesCombined},{id:'personas',label:'Persona Vault',icon:Library}] as const;
export function SidebarHUD({data,view,onView}:{data:DashboardData|null;view:View;onView:(v:View)=>void}) {
  return <aside className="w-60 shrink-0 border-r border-grid bg-panel flex flex-col h-screen sticky top-0"><div className="h-16 px-5 flex items-center gap-3 border-b border-grid"><div className="w-8 h-8 rounded bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center"><Zap size={17} className="text-cyan-400"/></div><div><div className="font-semibold text-sm tracking-wide">COGNITION LAB</div><div className="text-[9px] font-mono text-slate-600">NEURO-TELEMETRY // 2.0</div></div></div>
    <nav className="p-3 space-y-1">{NAV.map(({id,label,icon:Icon})=><button key={id} onClick={()=>onView(id)} className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs ${view===id?'bg-white/5 text-white':'text-slate-500 hover:text-slate-300 hover:bg-white/[.025]'}`}><Icon size={16}/>{label}</button>)}</nav>
    <div className="px-5 mt-5"><div className="text-[9px] font-mono tracking-[0.2em] text-slate-600 mb-3">COGNITIVE VECTORS</div><div className="space-y-3">{data?.ratings.map(r=><div key={r.vectorId}><div className="flex justify-between text-[10px] font-mono"><span style={{color:VECTOR_COLORS[r.vectorId]}}>{r.vectorId.replace('_',' ')}</span><span className="text-slate-400">{Math.round(r.rating)}</span></div><div className="mt-1 h-1 rounded bg-grid"><div className="h-full rounded" style={{width:`${Math.max(3,Math.min(100,(r.rating-900)/16))}%`,backgroundColor:VECTOR_COLORS[r.vectorId],opacity:.7}}/></div><div className="text-[8px] text-slate-700 font-mono mt-0.5">RD ± {r.rd.toFixed(0)}</div></div>)}</div></div>
    <div className="mt-auto p-4 border-t border-grid"><div className="rounded-lg bg-void border border-grid p-3"><div className="flex items-center gap-2 text-[10px] text-emerald-400"><Activity size={12}/> SYSTEM NOMINAL</div><div className="mt-2 text-[9px] font-mono text-slate-600">20 ENGINES · 5 VECTORS<br/>LOCAL-FIRST / ZERO ASSETS</div></div></div>
  </aside>;
}
