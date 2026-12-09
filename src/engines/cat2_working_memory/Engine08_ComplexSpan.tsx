import { useEffect, useRef, useState } from 'react';
import type { CognitiveEngineProps } from '../../types/cognition';
import { clamp, lerp, mean } from '../../types/cognition';
import { EngineShell } from '../../components/shared/EngineShell';
import { StaircaseController } from '../../core/StaircaseController';
import { createPayload } from '../../core/session';
import { SessionTracker, feedbackTone, randomChoice, useEscape, useKeyboard } from '../engineUtils';

interface Equation { text:string; truth:boolean; }
interface Span { length:number; tokens:string[]; equations:Equation[]; transformation:number; }
const TOKENS='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'.split('');

function equation():Equation { const a=2+Math.floor(Math.random()*10),b=1+Math.floor(Math.random()*9),c=1+Math.floor(Math.random()*8);const value=a+b*c;const truth=Math.random()<.5;return {text:`${a} + ${b} × ${c} = ${truth?value:value+(Math.random()<.5?-1:1)*(1+Math.floor(Math.random()*4))}`,truth}; }
function makeSpan(d:number):Span { const length=clamp(Math.floor(3+d/14),3,9);return {length,tokens:Array.from({length},()=>randomChoice(TOKENS)),equations:Array.from({length},equation),transformation:d>=30?2:1}; }
function expected(tokens:string[],level:number):string[] { if(level===1)return[...tokens].reverse();const letters=tokens.filter(t=>/[A-Z]/.test(t)).sort();const digits=tokens.filter(t=>/[0-9]/.test(t)).sort().reverse();return[...letters,...digits]; }

export default function Engine08ComplexSpan({difficulty,onComplete,onExit}:CognitiveEngineProps) {
  const staircase=useRef(new StaircaseController(difficulty));
  const tracker=useRef(new SessionTracker());
  const span=useRef<Span|null>(null);
  const itemIndex=useRef(0);
  const phase=useRef<'idle'|'math'|'storage'|'recall'>('idle');
  const mathResults=useRef<number[]>([]);
  const recallResults=useRef<number[]>([]);
  const maxSpan=useRef(0);
  const timers=useRef<number[]>([]);
  const mathStart=useRef(0);
  const recallStart=useRef(0);
  const [running,setRunning]=useState(false);
  const [trial,setTrial]=useState(0);
  const [view,setView]=useState<'math'|'storage'|'recall'|'fixation'>('fixation');
  const [content,setContent]=useState('');
  const [answer,setAnswer]=useState('');
  useEscape(onExit);
  const clear=()=>{timers.current.forEach(clearTimeout);timers.current=[];};
  const later=(fn:()=>void,ms:number)=>timers.current.push(window.setTimeout(fn,ms));

  const showStorage=()=>{
    const s=span.current;if(!s)return;
    phase.current='idle';
    later(()=>{phase.current='storage';setContent(s.tokens[itemIndex.current]);setView('storage');later(()=>{itemIndex.current++;if(itemIndex.current>=s.length)showRecall();else showMath();},500);},220);
  };

  const resolveMath=(value:boolean|null)=>{
    if(phase.current!=='math')return;
    const s=span.current!;const correct=value===s.equations[itemIndex.current].truth;
    mathResults.current.push(correct?1:0);feedbackTone(correct);showStorage();
  };

  const showMath=()=>{
    const s=span.current;if(!s)return;
    setContent(s.equations[itemIndex.current].text);setView('math');phase.current='math';mathStart.current=performance.now();
    later(()=>resolveMath(null),1800);
  };

  const showRecall=()=>{phase.current='recall';recallStart.current=performance.now();setView('recall');setAnswer('');};

  const submit=()=>{
    const s=span.current;if(!s||phase.current!=='recall')return;
    const wanted=expected(s.tokens,s.transformation);
    const got=answer.toUpperCase().split(/[\s,→>-]+/).filter(Boolean);
    const positional=wanted.map((v,i)=>got[i]===v);const exact=positional.every(Boolean)&&got.length===wanted.length;
    const actualRt=Math.min(30000,performance.now()-recallStart.current);
    tracker.current.record(actualRt,actualRt,exact);recallResults.current.push(positional.filter(Boolean).length/wanted.length);
    if(exact)maxSpan.current=Math.max(maxSpan.current,s.length);
    staircase.current.record(exact,exact&&s.length>=5);feedbackTone(exact);
    setTrial(tracker.current.trials);
    if(tracker.current.trials>=10)finish();else runSpan();
  };

  const runSpan=()=>{
    clear();itemIndex.current=0;span.current=makeSpan(staircase.current.difficulty);setView('fixation');setContent('');phase.current='idle';later(showMath,650);
  };

  const finish=()=>{
    clear();const t=tracker.current;
    onComplete(createPayload({engineId:'E08',vectorId:'COMPUTE',startedAt:t.startedAt,trials:t.trials,correct:t.correct,rawRt:t.raw(),bioRt:t.bio(),difficultyStart:staircase.current.start,difficultyEnd:staircase.current.difficulty,targetRtMs:10000,metrics:{maxSpanLength:maxSpan.current,interleavedMathAccuracy:mean(mathResults.current),transformationRecallAccuracy:mean(recallResults.current)}}));
  };

  useEffect(()=>{if(running){tracker.current.reset();runSpan();}return clear;},[running]);
  useKeyboard((e)=>{if(phase.current==='math'){if(e.key.toLowerCase()==='t')resolveMath(true);if(e.key.toLowerCase()==='f')resolveMath(false);}},running);

  return <EngineShell title="E08 · Complex Span" subtitle="Interleaved processing · reverse and categorical transformation" accent="#8b5cf6" difficulty={staircase.current.difficulty} trial={trial} totalTrials={10} onExit={onExit} onStart={() => setRunning(true)}>
    {(isRunning)=>{const s=span.current;return <div className="h-full flex items-center justify-center">
      <div className="w-full max-w-2xl rounded-xl border border-grid bg-panel p-12 text-center min-h-[380px] flex flex-col items-center justify-center">
        {view==='fixation'&&<><div className="text-4xl text-slate-600">+</div><div className="mt-5 text-xs font-mono text-slate-600">SPAN {Math.min(10,trial+1)} · {s?.length??0} STORAGE ITEMS</div></>}
        {view==='math'&&<><div className="text-[10px] tracking-[0.3em] text-slate-500 mb-8">PROCESSING INTERRUPT · 1.8 SECONDS</div><div className="text-4xl font-mono">{content}</div><div className="mt-9 flex gap-5"><span className="px-5 py-2 border border-emerald-500/30 rounded text-emerald-300 font-mono">[T] TRUE</span><span className="px-5 py-2 border border-rose-500/30 rounded text-rose-300 font-mono">[F] FALSE</span></div></>}
        {view==='storage'&&<><div className="text-[10px] tracking-[0.3em] text-slate-500 mb-7">ENCODE STORAGE TOKEN</div><div className="text-8xl font-mono text-violet-300">{content}</div></>}
        {view==='recall'&&<><div className="text-[10px] tracking-[0.3em] text-slate-500 mb-4">{s?.transformation===1?'RECALL IN EXACT REVERSE ORDER':'LETTERS ALPHABETICAL → DIGITS DESCENDING'}</div><div className="text-xs text-slate-500 mb-6">Separate tokens with spaces. Original stream: {s?.tokens.map(()=> '•').join(' ')}</div><input autoFocus value={answer} onChange={(e)=>setAnswer(e.target.value)} onKeyDown={(e)=>{if(e.key==='Enter')submit();}} className="w-full rounded border border-grid bg-void px-4 py-4 text-center text-2xl font-mono tracking-widest uppercase outline-none focus:border-violet-400" placeholder="K R 7 4"/><button onClick={submit} className="mt-5 px-8 py-3 rounded bg-violet-500 font-semibold">Submit Transformation</button></>}
      </div>
    </div>;}}
  </EngineShell>;
}
