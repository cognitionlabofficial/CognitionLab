import { useEffect, useRef, useState } from 'react';
import type { CognitiveEngineProps } from '../../types/cognition';
import { clamp, lerp, mean, mulberry32 } from '../../types/cognition';
import { EngineShell } from '../../components/shared/EngineShell';
import { StaircaseController } from '../../core/StaircaseController';
import { SessionTracker, feedbackTone, useEscape } from '../engineUtils';
import { createPayload } from '../../core/session';

interface Node { id:number; depth:number; children:Node[]; value:number; leaf:boolean; chance:boolean; x?:number; y?:number; }
interface Tree { root:Node; optimal:number; branchValues:number[]; nodes:number; }
let nextId=0;
function buildTree(difficulty:number,seed:number):Tree {
  nextId=0;const random=mulberry32(seed);const maxDepth=clamp(Math.floor(3+difficulty/35),3,5);const chanceEnabled=difficulty>60;
  const build=(depth:number):Node=>{
    const id=nextId++;
    if(depth===maxDepth)return{id,depth,children:[],value:Math.floor(random()*51)-25,leaf:true,chance:false};
    const chance=chanceEnabled&&depth===maxDepth-1&&random()<.42;
    const node:Node={id,depth,children:[],value:0,leaf:false,chance};
    node.children=[build(depth+1),build(depth+1)];
    const values=node.children.map(c=>c.value);
    node.value=chance?values[0]*.5+values[1]*.5:depth%2===0?Math.max(...values):Math.min(...values);
    return node;
  };
  const root=build(0);const branchValues=root.children.map(c=>c.value);const optimal=Math.max(...branchValues);
  return{root,optimal,branchValues,nodes:nextId};
}
function layout(node:Node,depth:number,counter:{x:number},width:number,maxDepth:number):void {node.y=35+depth*(440/maxDepth);if(node.leaf){node.x=counter.x;counter.x+=width;return;}layout(node.children[0],depth+1,counter,width,maxDepth);layout(node.children[1],depth+1,counter,width,maxDepth);node.x=(node.children[0].x!+node.children[1].x!)/2;}
function flatten(node:Node,out:Node[]=[]):Node[]{out.push(node);node.children.forEach(c=>flatten(c,out));return out;}

export default function Engine13MinimaxSearch({difficulty,onComplete,onExit}:CognitiveEngineProps) {
  const staircase=useRef(new StaircaseController(difficulty));const tracker=useRef(new SessionTracker());const tree=useRef<Tree|null>(null);const start=useRef(0);const optimalMoves=useRef<number[]>([]);const exactValues=useRef<number[]>([]);const nodeRates=useRef<number[]>([]);
  const [running,setRunning]=useState(false);const [trial,setTrial]=useState(0);const [view,setView]=useState<Tree|null>(null);const [branch,setBranch]=useState<number|null>(null);const [value,setValue]=useState('');const [time,setTime]=useState(1);const [submitted,setSubmitted]=useState(false);
  useEscape(onExit);
  const next=()=>{if(tracker.current.trials>=12){finish();return;}const t=buildTree(staircase.current.difficulty,Date.now()+tracker.current.trials*977);tree.current=t;setView(t);setBranch(null);setValue('');setSubmitted(false);start.current=performance.now();setTime(1);};
  const submit=()=>{const t=tree.current;if(!t||submitted||branch===null||value==='')return;setSubmitted(true);const rt=performance.now()-start.current;const numeric=Number(value);const optimal=t.branchValues[branch]===t.optimal;const exact=Math.abs(numeric-t.optimal)<.011;const correct=optimal&&exact;tracker.current.record(rt,rt,correct);optimalMoves.current.push(optimal?1:0);exactValues.current.push(exact?1:0);nodeRates.current.push(t.nodes/Math.max(.1,rt/1000));staircase.current.record(correct,rt<7000);feedbackTone(correct);window.setTimeout(()=>{setTrial(tracker.current.trials);next();},600);};
  const finish=()=>{const t=tracker.current;onComplete(createPayload({engineId:'E13',vectorId:'EPISTEMIC_LOGIC',startedAt:t.startedAt,trials:t.trials,correct:t.correct,rawRt:t.raw(),bioRt:t.bio(),difficultyStart:staircase.current.start,difficultyEnd:staircase.current.difficulty,targetRtMs:9000,metrics:{optimalMoveRate:mean(optimalMoves.current),exactValueAccuracy:mean(exactValues.current),nodesCalculatedPerSec:mean(nodeRates.current)}}));};
  useEffect(()=>{if(running){tracker.current.reset();next();}},[running]);
  useEffect(()=>{if(!running||submitted)return;let raf=0;const limit=lerp(14000,4000,difficulty/100);const tick=()=>{const left=1-(performance.now()-start.current)/limit;setTime(Math.max(0,left));if(left<=0){setSubmitted(true);tracker.current.record(limit,limit,false);feedbackTone(false);window.setTimeout(()=>{setTrial(tracker.current.trials);next();},400);return;}raf=requestAnimationFrame(tick);};raf=requestAnimationFrame(tick);return()=>cancelAnimationFrame(raf);},[running,view,submitted]);

  let nodes:Node[]=[];if(view){const maxDepth=Math.max(...flatten(view.root).map(n=>n.depth));layout(view.root,0,{x:45},900/2**maxDepth,maxDepth);nodes=flatten(view.root);}
  return <EngineShell title="E13 · Minimax Search" subtitle="Adversarial game trees · chance-node expectiminimax" accent="#f43f5e" difficulty={staircase.current.difficulty} trial={trial} totalTrials={12} onExit={onExit} onStart={() => setRunning(true)} hud={<span className="text-rose-300">{Math.ceil(time*lerp(14,4,difficulty/100))}s</span>}>
    {(isRunning)=>{return <div className="h-full flex items-center justify-center gap-5 p-4">
      <div className="rounded-xl border border-grid bg-panel"><svg width="780" height="500" viewBox="0 0 900 500">{nodes.map(n=>n.children.map(c=><line key={`${n.id}-${c.id}`} x1={n.x} y1={n.y} x2={c.x} y2={c.y} stroke="#29344a" strokeWidth="1.3"/>))}{nodes.map(n=>{const rootChild=n.depth===1;return <g key={n.id} onClick={()=>rootChild&&setBranch(n.id===view?.root.children[0].id?0:1)} className={rootChild?'cursor-pointer':''}><rect x={n.x!-24} y={n.y!-14} width="48" height="28" rx="5" fill={n.leaf?'#172033':n.chance?'#3b2c13':'#111827'} stroke={rootChild&&branch===(n.id===view?.root.children[0].id?0:1)?'#f43f5e':n.chance?'#f59e0b':'#334155'} strokeWidth={rootChild?2:1}/><text x={n.x} y={n.y!+4} textAnchor="middle" fill={n.leaf?'#e2e8f0':n.chance?'#fbbf24':'#94a3b8'} fontSize={n.leaf?13:9} fontFamily="Consolas">{n.leaf?n.value:n.chance?'CHANCE':n.depth%2===0?'MAX':'MIN'}</text></g>;})}</svg></div>
      <div className="w-[270px]"><div className="text-[10px] tracking-[0.25em] text-rose-400">ROOT DECISION</div><p className="text-sm text-slate-400 mt-2">Click a root branch in the tree, then enter the exact value guaranteed under optimal adversarial play.</p><div className="mt-5 grid grid-cols-2 gap-2">{view?.branchValues.map((_,i)=><button key={i} onClick={()=>setBranch(i)} className={`py-3 rounded border font-mono ${branch===i?'border-rose-400 bg-rose-400/10 text-rose-300':'border-grid bg-panel text-slate-500'}`}>BRANCH {i+1}</button>)}</div><label className="block mt-5 text-[10px] font-mono text-slate-500">GUARANTEED VALUE<input value={value} onChange={(e)=>setValue(e.target.value.replace(/[^0-9+.-]/g,''))} onKeyDown={(e)=>{if(e.key==='Enter')submit();}} className="mt-2 w-full rounded border border-grid bg-void px-4 py-3 text-2xl font-mono outline-none focus:border-rose-400" placeholder="0" inputMode="decimal"/></label><button onClick={submit} disabled={branch===null||value===''} className="mt-4 w-full py-3 rounded bg-rose-500 text-white font-semibold disabled:opacity-30">Commit Evaluation</button><div className="mt-4 h-1 bg-grid"><div className="h-full bg-rose-400" style={{width:`${time*100}%`}}/></div><div className="mt-4 text-[10px] text-slate-600">MAX layers maximize; MIN layers minimize. Chance nodes use 0.5 × left + 0.5 × right.</div></div>
    </div>;}}
  </EngineShell>;
}
