import { useEffect, useRef, useState } from 'react';
import type { CognitiveEngineProps } from '../../types/cognition';
import { lerp, mean } from '../../types/cognition';
import { EngineShell } from '../../components/shared/EngineShell';
import { ProceduralFace } from '../../components/shared/ProceduralFace';
import { FACS_PRESETS, generateFaceParams } from '../../core/FaceGeneratorSVG';
import { StaircaseController } from '../../core/StaircaseController';
import { SessionTracker, feedbackTone, randomChoice, useEscape, useKeyboard } from '../engineUtils';
import { createPayload } from '../../core/session';

const STATES=[{id:'ANGER',label:'Anger',keys:'AU4 + 5 + 7 + 23'},{id:'CONTEMPT',label:'Contempt',keys:'Unilateral AU12L + 14L'},{id:'DISGUST',label:'Disgust',keys:'AU9 + 10 + 15'},{id:'FEAR',label:'Fear',keys:'AU1 + 2 + 4 + 5 + 20'},{id:'SURPRISE',label:'Surprise',keys:'AU1 + 2 + 5 + 26'},{id:'DUCHENNE',label:'Duchenne Smile',keys:'AU6 + 12'},{id:'FAKE_SMILE',label:'Masked Smile',keys:'AU12 only'}];

export default function Engine10FACSFlash({difficulty,onComplete,onExit}:CognitiveEngineProps) {
  const staircase=useRef(new StaircaseController(difficulty));
  const tracker=useRef(new SessionTracker());
  const current=useRef(STATES[0]);
  const seed=useRef(1);
  const flashStart=useRef(0);
  const flashDuration=useRef(0);
  const answered=useRef(false);
  const durations=useRef<number[]>([]);
  const duchenne=useRef<number[]>([]);
  const timers=useRef<number[]>([]);
  const [running,setRunning]=useState(false);
  const [trial,setTrial]=useState(0);
  const [expression,setExpression]=useState('NEUTRAL');
  const [accepting,setAccepting]=useState(false);
  const [feedback,setFeedback]=useState<number|null>(null);
  useEscape(onExit);
  const clear=()=>{timers.current.forEach(clearTimeout);timers.current=[];};
  const later=(fn:()=>void,ms:number)=>timers.current.push(window.setTimeout(fn,ms));

  const next=()=>{
    if(tracker.current.trials>=25){finish();return;}
    clear();answered.current=false;setFeedback(null);setAccepting(false);setExpression('NEUTRAL');
    seed.current=Math.floor(Math.random()*1e9);current.current=randomChoice(STATES);
    flashDuration.current=lerp(180,33,staircase.current.difficulty/100);
    later(()=>{setExpression(current.current.id);flashStart.current=performance.now()+16;later(()=>{setExpression('NEUTRAL');setAccepting(true);},flashDuration.current);},600);
  };

  const answer=(index:number)=>{
    if(!accepting||answered.current)return;
    answered.current=true;const correct=STATES[index].id===current.current.id;
    const rt=performance.now()-flashStart.current;tracker.current.record(rt,rt,correct);
    if(correct)durations.current.push(flashDuration.current);
    if(current.current.id==='DUCHENNE'||current.current.id==='FAKE_SMILE')duchenne.current.push(correct?1:0);
    staircase.current.record(correct,rt<1800);feedbackTone(correct);setFeedback(index);setTrial(tracker.current.trials);
    later(next,500);
  };

  const finish=()=>{
    clear();const t=tracker.current;
    onComplete(createPayload({engineId:'E10',vectorId:'SOCIAL_MEMORY',startedAt:t.startedAt,trials:t.trials,correct:t.correct,rawRt:t.raw(),bioRt:t.bio(),difficultyStart:staircase.current.start,difficultyEnd:staircase.current.difficulty,targetRtMs:1600,metrics:{microExpressionAccuracy:t.correct/Math.max(1,t.trials),minDurationSolvedMs:durations.current.length?Math.min(...durations.current):0,duchenneDetectionRate:mean(duchenne.current)}}));
  };

  useEffect(()=>{if(running){tracker.current.reset();next();}return clear;},[running]);
  useKeyboard((e)=>{const n=Number(e.key);if(n>=1&&n<=7)answer(n-1);},running&&accepting);

  return <EngineShell title="E10 · FACS Micro-Expression Flash" subtitle="Seven universal affect states · sub-second muscle-vector recognition" accent="#f59e0b" difficulty={staircase.current.difficulty} trial={trial} totalTrials={25} onExit={onExit} onStart={() => setRunning(true)} hud={<span className="text-amber-300">{flashDuration.current.toFixed(0)} ms</span>}>
    {(isRunning)=>{return <div className="h-full flex items-center justify-center gap-10 p-6">
      <div className="w-[300px] h-[350px] rounded-xl border border-grid bg-panel overflow-hidden flex items-center justify-center"><ProceduralFace params={generateFaceParams(seed.current)} facs={FACS_PRESETS[expression]} options={{intensity:lerp(1,.25,difficulty/100)}} className="w-full"/></div>
      <div className="w-[480px]"><div className="text-[10px] tracking-[0.25em] text-slate-500 mb-3">{accepting?'IDENTIFY THE FLASH':'FIXATE · EXPRESSION INBOUND'}</div><div className="grid grid-cols-2 gap-2">{STATES.map((state,i)=><button key={state.id} disabled={!accepting} onClick={()=>answer(i)} className={`text-left p-3 rounded-lg border ${feedback===null?'border-grid bg-panel hover:border-amber-400':STATES[i].id===current.current.id?'border-emerald-400 bg-emerald-400/10':feedback===i?'border-rose-400 bg-rose-400/10':'border-grid bg-panel opacity-50'}`}><div className="flex justify-between"><span className="text-sm">{i+1} · {state.label}</span></div><div className="text-[9px] font-mono text-slate-600 mt-1">{state.keys}</div></button>)}</div></div>
    </div>;}}
  </EngineShell>;
}
