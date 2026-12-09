import { useEffect, useRef, useState } from 'react';
import type { CognitiveEngineProps } from '../../types/cognition';
import { clamp, lerp, mean, mulberry32 } from '../../types/cognition';
import { EngineShell } from '../../components/shared/EngineShell';
import { StaircaseController } from '../../core/StaircaseController';
import { SessionTracker, feedbackTone, useEscape } from '../engineUtils';
import { createPayload } from '../../core/session';

type EdgeType='ALLY'|'LEVERAGE'|'DEBT'|'RIVAL';
interface Edge{from:number;to:number;type:EdgeType;weight:number;}
interface Graph{nodes:string[];edges:Edge[];answer:number;query:string;depth:number;}
const COLORS:Record<EdgeType,string>={ALLY:'#10b981',LEVERAGE:'#f59e0b',DEBT:'#06b6d4',RIVAL:'#f43f5e'};

function makeGraph(difficulty:number,seed:number):Graph {
  const random=mulberry32(seed);const count=clamp(Math.floor(4+difficulty/16),4,9);const nodes=Array.from({length:count},(_,i)=>String.fromCharCode(65+i));const edges:Edge[]=[];
  for(let i=0;i<count;i++)for(let j=0;j<count;j++)if(i!==j&&random()<.18)edges.push({from:i,to:j,type:randomChoiceType(random()),weight:1+Math.floor(random()*5)});
  const cascade=random()<.55;
  if(cascade&&count>=5){
    const answer=0,c=2,d=3,b=1;
    const add=(from:number,to:number,type:EdgeType)=>{if(!edges.some(e=>e.from===from&&e.to===to&&e.type===type))edges.push({from,to,type,weight:3});};
    if(random()<.5){add(answer,c,'LEVERAGE');add(answer,d,'LEVERAGE');}else{const mid=count-1;add(answer,mid,'LEVERAGE');add(mid,c,'LEVERAGE');add(answer,d,'LEVERAGE');}
    for(let i=edges.length-1;i>=0;i--)if(edges[i].from===answer&&edges[i].to===b&&edges[i].type==='DEBT')edges.splice(i,1);
    return {nodes,edges,answer,depth:2,query:`Which single node holds direct or 2-hop leverage over both Agent ${nodes[c]} and Agent ${nodes[d]} without being indebted to Agent ${nodes[b]}?`};
  }
  const answer=count>4?Math.floor(count/2):count-2,a=0,e=count-1;
  const allies=new Set<number>([answer]);
  for(let i=1;i<e;i++)if(i!==answer&&random()<.48){edges.push({from:a,to:i,type:'ALLY',weight:2});allies.add(i);}
  if(!edges.some(edge=>edge.from===a&&edge.to===answer&&edge.type==='ALLY'))edges.push({from:a,to:answer,type:'ALLY',weight:2});
  for(let i=edges.length-1;i>=0;i--)if(edges[i].from===e&&allies.has(edges[i].to))edges.splice(i,1);
  for(const ally of allies)edges.push({from:e,to:ally,type:'LEVERAGE',weight:ally===answer?9:1+Math.floor(random()*2)});
  return {nodes,edges,answer,depth:1,query:`Which ally of Agent A has the highest net incentive to defect to Agent ${nodes[e]}?`};
}
function randomChoiceType(r:number):EdgeType{return r<.28?'ALLY':r<.53?'LEVERAGE':r<.76?'DEBT':'RIVAL';}

export default function Engine11SocialTopology({difficulty,onComplete,onExit}:CognitiveEngineProps) {
  const staircase=useRef(new StaircaseController(difficulty));const tracker=useRef(new SessionTracker());const graph=useRef<Graph|null>(null);const start=useRef(0);const depths=useRef<number[]>([]);
  const [running,setRunning]=useState(false);const [trial,setTrial]=useState(0);const [view,setView]=useState<Graph|null>(null);const [selected,setSelected]=useState<number|null>(null);const [time,setTime]=useState(1);
  useEscape(onExit);
  const next=()=>{if(tracker.current.trials>=10){finish();return;}const g=makeGraph(staircase.current.difficulty,Date.now()+tracker.current.trials*31337);graph.current=g;setView(g);setSelected(null);start.current=performance.now();setTime(1);};
  const answer=(index:number)=>{const g=graph.current;if(!g||selected!==null)return;setSelected(index);const rt=performance.now()-start.current;const correct=index===g.answer;tracker.current.record(rt,rt,correct);if(correct)depths.current.push(g.depth);staircase.current.record(correct,rt<8000);feedbackTone(correct);window.setTimeout(()=>{setTrial(tracker.current.trials);next();},500);};
  const finish=()=>{const t=tracker.current;onComplete(createPayload({engineId:'E11',vectorId:'SOCIAL_MEMORY',startedAt:t.startedAt,trials:t.trials,correct:t.correct,rawRt:t.raw(),bioRt:t.bio(),difficultyStart:staircase.current.start,difficultyEnd:staircase.current.difficulty,targetRtMs:9000,metrics:{graphDeductionAccuracy:t.correct/Math.max(1,t.trials),meanTraversalTimeMs:mean(t.bio()),multiHopDepth:depths.current.length?Math.max(...depths.current):0}}));};
  useEffect(()=>{if(running){tracker.current.reset();next();}},[running]);
  useEffect(()=>{if(!running||selected!==null)return;let raf=0;const limit=lerp(15000,5000,difficulty/100);const tick=()=>{const left=1-(performance.now()-start.current)/limit;setTime(Math.max(0,left));if(left<=0){answer(-1);return;}raf=requestAnimationFrame(tick);};raf=requestAnimationFrame(tick);return()=>cancelAnimationFrame(raf);},[running,view,selected]);

  return <EngineShell title="E11 · Social Topology" subtitle="Hidden incentives · leverage paths · betrayal vulnerability" accent="#f59e0b" difficulty={staircase.current.difficulty} trial={trial} totalTrials={10} onExit={onExit} onStart={() => setRunning(true)} hud={<span className="text-amber-300">{Math.ceil(time*lerp(15,5,difficulty/100))}s</span>}>
    {(isRunning)=>{const g=view;const positions=g?g.nodes.map((_,i)=>{const a=(i/g.nodes.length)*Math.PI*2-Math.PI/2;return{x:300+Math.cos(a)*210,y:220+Math.sin(a)*165};}):[];return <div className="h-full flex items-center justify-center gap-6 p-5">
      <div className="rounded-xl border border-grid bg-panel p-3"><svg width="600" height="440" viewBox="0 0 600 440"><defs>{Object.entries(COLORS).map(([type,color])=><marker key={type} id={`arrow-${type}`} markerWidth="8" markerHeight="8" refX="7" refY="3" orient="auto"><path d="M0,0 L0,6 L7,3 z" fill={color}/></marker>)}</defs>{g?.edges.map((e,i)=>{const a=positions[e.from],b=positions[e.to];if(!a||!b||e.from===e.to)return null;const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy);const sx=a.x+dx/len*24,sy=a.y+dy/len*24,ex=b.x-dx/len*28,ey=b.y-dy/len*28;return <line key={i} x1={sx} y1={sy} x2={ex} y2={ey} stroke={COLORS[e.type]} strokeWidth={1+e.weight*.25} strokeDasharray={e.type==='LEVERAGE'?'6 4':undefined} markerEnd={`url(#arrow-${e.type})`} opacity={.7}/>;})}{g?.nodes.map((node,i)=><g key={node} onClick={()=>answer(i)} className="cursor-pointer"><circle cx={positions[i].x} cy={positions[i].y} r="23" fill={selected===null?'#111827':i===g.answer?'#064e3b':selected===i?'#4c0519':'#111827'} stroke={selected===null?'#64748b':i===g.answer?'#10b981':selected===i?'#f43f5e':'#334155'} strokeWidth="2"/><text x={positions[i].x} y={positions[i].y+5} textAnchor="middle" fill="#e2e8f0" fontSize="15" fontFamily="Consolas">{node}</text></g>)}</svg></div>
      <div className="w-[350px]"><div className="text-[10px] tracking-[0.25em] text-amber-400">TACTICAL QUERY</div><h2 className="text-lg leading-relaxed mt-3">{g?.query}</h2><div className="mt-5 h-1 bg-grid"><div className="h-full bg-amber-400" style={{width:`${time*100}%`}}/></div><div className="mt-6 space-y-2 text-xs font-mono"><div className="text-emerald-400">─── ALLY (+)</div><div className="text-amber-400">╌╌╌ LEVERAGE / BLACKMAIL (&gt;&gt;)</div><div className="text-cyan-400">─── DEBT ($)</div><div className="text-rose-400">─── RIVAL (X)</div></div><div className="mt-6 text-xs text-slate-600">Click a node to commit. Follow outgoing directed edges.</div></div>
    </div>;}}
  </EngineShell>;
}
