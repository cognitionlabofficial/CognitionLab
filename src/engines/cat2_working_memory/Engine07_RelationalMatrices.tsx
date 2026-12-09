import { useEffect, useRef, useState } from 'react';
import type { CognitiveEngineProps } from '../../types/cognition';
import { lerp, mean, mulberry32, shuffle } from '../../types/cognition';
import { EngineShell } from '../../components/shared/EngineShell';
import { StaircaseController } from '../../core/StaircaseController';
import { createPayload } from '../../core/session';
import { SessionTracker, feedbackTone, useEscape } from '../engineUtils';

interface Cell { count:number; rotation:number; shape:number; fill:number; bits:number; }
interface Puzzle { cells:Cell[]; options:Cell[]; answer:number; rules:string[]; xor:boolean; started:number; limit:number; }
const RULE_NAMES = ['count','rotation','distribution','xor'];

function polygon(sides:number, radius:number, rotation:number): string {
  return Array.from({length:sides},(_,i)=>{ const a=(i/sides)*Math.PI*2+rotation; return `${40+Math.cos(a)*radius},${40+Math.sin(a)*radius}`; }).join(' ');
}

function makePuzzle(difficulty:number, seed:number): Puzzle {
  const random = mulberry32(seed);
  const depth = Math.max(1, Math.min(4, Math.floor(1+difficulty/25)));
  const rules = shuffle(RULE_NAMES, random).slice(0,depth);
  const cells:Cell[] = [];
  const baseBits = Array.from({length:3},()=>Math.floor(random()*256));
  for(let r=0;r<3;r++) for(let c=0;c<3;c++) {
    const count = rules.includes('count') ? 1+((c+(r%2))%4) : 1+Math.floor(random()*.1);
    const rotation = rules.includes('rotation') ? c*45 : 0;
    const shape = rules.includes('distribution') ? (r+c)%3 : Math.floor(random()*3);
    const fill = (r+c*2)%3;
    let bits = baseBits[r];
    if(rules.includes('xor')) bits = c===2 ? baseBits[r] : baseBits[r] ^ (c===0?0x3c:0);
    cells.push({count,rotation,shape,fill,bits});
  }
  if(rules.includes('xor')) {
    for(let r=0;r<3;r++) {
      const b1=Math.floor(random()*256), b2=Math.floor(random()*256);
      cells[r*3].bits=b1; cells[r*3+1].bits=b2; cells[r*3+2].bits=b1^b2;
    }
  }
  const answerCell={...cells[8]};
  const distractors:Cell[]=[];
  const mutations=[(c:Cell)=>({...c,count:c.count%4+1}),(c:Cell)=>({...c,rotation:(c.rotation+45)%360}),(c:Cell)=>({...c,shape:(c.shape+1)%3}),(c:Cell)=>({...c,bits:c.bits^(1<<Math.floor(random()*8))}),(c:Cell)=>({...c,fill:(c.fill+1)%3,count:Math.max(1,c.count-1)})];
  for(const mutate of mutations) distractors.push(mutate({...answerCell}));
  const options=shuffle([answerCell,...distractors],random);
  return {cells,options,answer:options.indexOf(answerCell),rules,xor:rules.includes('xor'),started:performance.now(),limit:lerp(25000,8000,difficulty/100)};
}

export function MatrixCell({cell,size=82,xor=false}:{cell:Cell;size?:number;xor?:boolean}) {
  const fills=['#8b5cf6','#10b981','#f59e0b'];
  if(xor) return <svg width={size} height={size} viewBox="0 0 80 80">{Array.from({length:8},(_,i)=>{const a=i*Math.PI/4; const on=(cell.bits>>i)&1; return <line key={i} x1={40+Math.cos(a)*9} y1={40+Math.sin(a)*9} x2={40+Math.cos(a)*29} y2={40+Math.sin(a)*29} stroke={on?'#c4b5fd':'#1e293b'} strokeWidth={on?6:3} strokeLinecap="round"/>;})}<circle cx="40" cy="40" r="5" fill="#c4b5fd"/></svg>;
  const positions = cell.count===1?[[40,40]]:cell.count===2?[[28,40],[52,40]]:cell.count===3?[[40,25],[27,50],[53,50]]:[[28,28],[52,28],[28,52],[52,52]];
  return <svg width={size} height={size} viewBox="0 0 80 80">{positions.map(([x,y],i)=><polygon key={i} points={polygon(3+cell.shape,11,cell.rotation*Math.PI/180)} transform={`translate(${x-40} ${y-40})`} fill={fills[cell.fill]} fillOpacity={.78} stroke={fills[cell.fill]} strokeWidth="1"/>)}</svg>;
}

export default function Engine07RelationalMatrices({difficulty,onComplete,onExit}:CognitiveEngineProps) {
  const staircase=useRef(new StaircaseController(difficulty));
  const tracker=useRef(new SessionTracker());
  const puzzle=useRef<Puzzle|null>(null);
  const depths=useRef<number[]>([]), xorResults=useRef<number[]>([]);
  const [running,setRunning]=useState(false);
  const [trial,setTrial]=useState(0);
  const [view,setView]=useState<Puzzle|null>(null);
  const [selected,setSelected]=useState<number|null>(null);
  const [time,setTime]=useState(1);
  useEscape(onExit);

  const next=()=>{
    if(tracker.current.trials>=12){finish();return;}
    const p=makePuzzle(staircase.current.difficulty,Date.now()+tracker.current.trials*7919);
    puzzle.current=p;setView(p);setSelected(null);setTime(1);
  };

  const answer=(index:number)=>{
    const p=puzzle.current;if(!p||selected!==null)return;
    setSelected(index);
    const rt=performance.now()-p.started;
    const correct=index===p.answer;
    tracker.current.record(rt,rt,correct);
    if(correct)depths.current.push(p.rules.length);
    if(p.xor)xorResults.current.push(correct?1:0);
    staircase.current.record(correct,rt<p.limit*.55);
    feedbackTone(correct);
    window.setTimeout(()=>{setTrial(tracker.current.trials);next();},400);
  };

  const finish=()=>{
    const t=tracker.current;
    onComplete(createPayload({engineId:'E07',vectorId:'FLUID_IQ',startedAt:t.startedAt,trials:t.trials,correct:t.correct,rawRt:t.raw(),bioRt:t.bio(),difficultyStart:staircase.current.start,difficultyEnd:staircase.current.difficulty,targetRtMs:12000,metrics:{meanSolveTimeMs:mean(t.bio()),ruleDepthSolved:depths.current.length?Math.max(...depths.current):0,booleanXorAccuracy:xorResults.current.length?mean(xorResults.current):0}}));
  };

  useEffect(()=>{if(!running)return;tracker.current.reset();next();},[running]);
  useEffect(()=>{if(!running||selected!==null)return;let raf=0;const tick=()=>{const p=puzzle.current;if(!p)return;const remaining=1-(performance.now()-p.started)/p.limit;setTime(Math.max(0,remaining));if(remaining<=0){answer(-1);return;}raf=requestAnimationFrame(tick);};raf=requestAnimationFrame(tick);return()=>cancelAnimationFrame(raf);},[running,view,selected]);

  return <EngineShell title="E07 · Relational Matrices" subtitle="Procedural rule induction · Boolean visual segment logic" accent="#10b981" difficulty={staircase.current.difficulty} trial={trial} totalTrials={12} onExit={onExit} onStart={() => setRunning(true)} hud={<span className="text-emerald-300">{Math.ceil(time*(view?.limit??0)/1000)}s</span>}>
    {(isRunning)=>{return <div className="h-full flex items-center justify-center gap-10 p-6">
      <div><div className="grid grid-cols-3 gap-1.5 p-2 bg-panel border border-grid rounded-lg">{view?.cells.map((cell,i)=><div key={i} className="w-[82px] h-[82px] bg-void border border-grid/70 flex items-center justify-center">{i===8?<span className="text-3xl text-slate-600">?</span>:<MatrixCell cell={cell} xor={view.xor}/>}</div>)}</div><div className="mt-3 h-1 bg-grid rounded"><div className="h-full bg-emerald-400" style={{width:`${time*100}%`}}/></div></div>
      <div className="w-[360px]"><div className="text-[10px] tracking-[0.25em] text-slate-500 mb-3">SELECT COMPLETION · {view?.rules.length} ORTHOGONAL RULE{view?.rules.length===1?'':'S'}</div><div className="grid grid-cols-3 gap-2">{view?.options.map((cell,i)=><button key={i} onClick={()=>answer(i)} className={`h-[100px] rounded-lg border flex items-center justify-center ${selected===null?'border-grid bg-panel hover:border-emerald-400':i===view.answer?'border-emerald-400 bg-emerald-400/10':selected===i?'border-rose-400 bg-rose-400/10':'border-grid bg-panel opacity-50'}`}><MatrixCell cell={cell} xor={view.xor}/></button>)}</div><div className="mt-4 text-xs text-slate-600">Rules may govern count, rotation, set distribution, or bitwise XOR.</div></div>
    </div>;}}
  </EngineShell>;
}
