import { useState } from 'react';
import type { CognitiveRating, VectorId } from '../../types/cognition';
import { VECTOR_COLORS } from '../../types/cognition';

const ORDER: VectorId[] = ['SPEED','COMPUTE','FLUID_IQ','SOCIAL_MEMORY','EPISTEMIC_LOGIC'];
const LABEL: Record<VectorId,string> = { SPEED:'SPEED', COMPUTE:'COMPUTE', FLUID_IQ:'FLUID IQ', SOCIAL_MEMORY:'SOCIAL', EPISTEMIC_LOGIC:'EPISTEMIC' };

export function CognitiveRadarSVG({ ratings }: { ratings: CognitiveRating[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const cx=220,cy=190,radius=130;
  const point=(index:number,r:number)=>{const a=-Math.PI/2+index*Math.PI*2/5;return[cx+Math.cos(a)*r,cy+Math.sin(a)*r];};
  const polygon=(values:number[])=>values.map((v,i)=>point(i,v).join(',')).join(' ');
  const data=ORDER.map(id=>ratings.find(r=>r.vectorId===id)??{vectorId:id,rating:1500,rd:350,volatility:.06,sessionsCount:0,updatedAt:''});
  const scaled=data.map(d=>35+(Math.max(1000,Math.min(2400,d.rating))-1000)/1400*(radius-35));
  const upper=data.map(d=>35+(Math.max(1000,Math.min(2400,d.rating+d.rd*.35))-1000)/1400*(radius-35));
  const lower=data.map(d=>35+(Math.max(1000,Math.min(2400,d.rating-d.rd*.35))-1000)/1400*(radius-35));
  return <div className="relative"><svg viewBox="0 0 440 390" className="w-full h-auto">
    {[.25,.5,.75,1].map(level=><polygon key={level} points={polygon(Array(5).fill(radius*level))} fill="none" stroke="#1c293d" strokeWidth="1"/>)}
    {ORDER.map((id,i)=>{const [x,y]=point(i,radius);const [lx,ly]=point(i,radius+34);return <g key={id}><line x1={cx} y1={cy} x2={x} y2={y} stroke="#1c293d"/><text x={lx} y={ly} textAnchor="middle" dominantBaseline="middle" fill={VECTOR_COLORS[id]} fontSize="10" fontFamily="Consolas">{LABEL[id]}</text></g>;})}
    <polygon points={polygon(upper)} fill="#8b5cf6" fillOpacity=".035" stroke="#8b5cf6" strokeOpacity=".15" strokeDasharray="3 4"/>
    <polygon points={polygon(lower)} fill="#07090e" fillOpacity=".45"/>
    <polygon points={polygon(Array(5).fill(35+(1500-1000)/1400*(radius-35)))} fill="none" stroke="#475569" strokeDasharray="4 5" strokeWidth="1"/>
    <polygon points={polygon(scaled)} fill="#06b6d4" fillOpacity=".14" stroke="#22d3ee" strokeWidth="2"/>
    {data.map((d,i)=>{const [x,y]=point(i,scaled[i]);return <g key={d.vectorId} onMouseEnter={()=>setHover(i)} onMouseLeave={()=>setHover(null)}><circle cx={x} cy={y} r={hover===i?7:5} fill={VECTOR_COLORS[d.vectorId]} stroke="#07090e" strokeWidth="2" className="cursor-pointer"/><text x={x} y={y-13} textAnchor="middle" fill="#e2e8f0" fontSize="10" fontFamily="Consolas">{Math.round(d.rating)}</text></g>;})}
    <text x={cx} y={cy-4} textAnchor="middle" fill="#64748b" fontSize="9" fontFamily="Consolas">GLICKO-2</text><text x={cx} y={cy+10} textAnchor="middle" fill="#475569" fontSize="8" fontFamily="Consolas">RD-SHADED</text>
  </svg>{hover!==null&&<div className="absolute top-2 right-2 rounded border border-grid bg-void/95 p-3 text-xs font-mono pointer-events-none"><div style={{color:VECTOR_COLORS[data[hover].vectorId]}}>{LABEL[data[hover].vectorId]}</div><div className="mt-1">R {data[hover].rating.toFixed(1)} ± {data[hover].rd.toFixed(0)}</div><div className="text-slate-500">σ {data[hover].volatility.toFixed(4)} · {data[hover].sessionsCount} sessions</div></div>}</div>;
}
