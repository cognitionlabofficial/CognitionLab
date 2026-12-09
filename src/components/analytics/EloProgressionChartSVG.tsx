import { useMemo, useState } from 'react';
import type { SessionLog, VectorId } from '../../types/cognition';
import { VECTOR_COLORS } from '../../types/cognition';

const VECTORS: VectorId[]=['SPEED','COMPUTE','FLUID_IQ','SOCIAL_MEMORY','EPISTEMIC_LOGIC'];
export function EloProgressionChartSVG({sessions}:{sessions:SessionLog[]}) {
  const [hover,setHover]=useState<number|null>(null);
  const series=useMemo(()=>{const values:Record<string,number>={SPEED:1500,COMPUTE:1500,FLUID_IQ:1500,SOCIAL_MEMORY:1500,EPISTEMIC_LOGIC:1500};return sessions.slice(-120).map((s,i)=>{values[s.vectorId]=s.ratingAfter;return{index:i,session:s,values:{...values}}});},[sessions]);
  if(!series.length)return <div className="h-64 flex items-center justify-center text-sm text-slate-600 border border-dashed border-grid rounded-lg">Complete sessions to generate rating trajectories.</div>;
  const W=760,H=300,pad={l:48,r:18,t:18,b:34};const all=series.flatMap(s=>VECTORS.map(v=>s.values[v]));const min=Math.floor((Math.min(...all)-40)/100)*100,max=Math.ceil((Math.max(...all)+40)/100)*100;const x=(i:number)=>pad.l+i/Math.max(1,series.length-1)*(W-pad.l-pad.r);const y=(v:number)=>pad.t+(max-v)/(max-min)*(H-pad.t-pad.b);
  return <div className="relative"><svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" onMouseLeave={()=>setHover(null)}>
    {Array.from({length:5},(_,i)=>{const value=min+(max-min)*i/4;return <g key={i}><line x1={pad.l} y1={y(value)} x2={W-pad.r} y2={y(value)} stroke="#182032"/><text x={pad.l-8} y={y(value)+3} textAnchor="end" fill="#475569" fontSize="9" fontFamily="Consolas">{Math.round(value)}</text></g>;})}
    {VECTORS.map(vector=><polyline key={vector} points={series.map((s,i)=>`${x(i)},${y(s.values[vector])}`).join(' ')} fill="none" stroke={VECTOR_COLORS[vector]} strokeWidth="1.7" opacity={.9}/>)}
    {hover!==null&&<><line x1={x(hover)} y1={pad.t} x2={x(hover)} y2={H-pad.b} stroke="#64748b" strokeDasharray="3 3"/>{VECTORS.map(v=><circle key={v} cx={x(hover)} cy={y(series[hover].values[v])} r="3.5" fill={VECTOR_COLORS[v]}/>)}</>}
    <rect x={pad.l} y={pad.t} width={W-pad.l-pad.r} height={H-pad.t-pad.b} fill="transparent" onMouseMove={(e)=>{const rect=e.currentTarget.getBoundingClientRect();const px=(e.clientX-rect.left)/rect.width*(W-pad.l-pad.r);setHover(Math.max(0,Math.min(series.length-1,Math.round(px/(W-pad.l-pad.r)*(series.length-1)))));}}/>
    <text x={pad.l} y={H-8} fill="#475569" fontSize="9" fontFamily="Consolas">SESSION −{series.length}</text><text x={W-pad.r} y={H-8} textAnchor="end" fill="#475569" fontSize="9" fontFamily="Consolas">LATEST</text>
  </svg>{hover!==null&&<div className="absolute top-2 right-2 rounded border border-grid bg-void/95 p-3 text-[10px] font-mono pointer-events-none"><div className="text-slate-400">{series[hover].session.engineId} · {new Date(series[hover].session.timestamp).toLocaleDateString()}</div>{VECTORS.map(v=><div key={v} className="flex justify-between gap-5 mt-1"><span style={{color:VECTOR_COLORS[v]}}>{v}</span><span>{series[hover].values[v].toFixed(0)}</span></div>)}<div className="border-t border-grid mt-2 pt-2 text-slate-500">ACC {(series[hover].session.accuracy*100).toFixed(1)}% · BIO {series[hover].session.meanRtBioMs.toFixed(0)}ms</div></div>}</div>;
}
