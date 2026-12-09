import { useEffect, useRef, useState } from 'react';
import type { CognitiveEngineProps } from '../../types/cognition';
import { lerp, mean, mulberry32 } from '../../types/cognition';
import { EngineShell } from '../../components/shared/EngineShell';
import { StaircaseController } from '../../core/StaircaseController';
import { SessionTracker, feedbackTone, useEscape } from '../engineUtils';
import { createPayload } from '../../core/session';

interface Scenario { prior:number; hit1:number; fa1:number; hit2?:number; fa2?:number; posterior:number; neglect:number; }
const HYPOTHESES=['the reactor seal is fractured','the transaction is fraudulent','the target is carrying contraband','the biopsy contains malignant cells','the sensor grid detected an intrusion'];
function posterior(prior:number,hit:number,fa:number){return hit*prior/(hit*prior+fa*(1-prior));}
function makeScenario(d:number,seed:number):Scenario{const r=mulberry32(seed);const prior=lerp(.01,.5,r());const hit1=lerp(.7,.99,r());const fa1=lerp(.01,.3,r());let p=posterior(prior,hit1,fa1);let hit2:number|undefined,fa2:number|undefined;if(d>45){hit2=lerp(.65,.98,r());fa2=lerp(.02,.35,r());p=posterior(p,hit2,fa2);}const neglect=posterior(.5,hit1,fa1);return{prior,hit1,fa1,hit2,fa2,posterior:p,neglect};}

export default function Engine14BayesianUpdating({difficulty,onComplete,onExit}:CognitiveEngineProps) {
  const staircase=useRef(new StaircaseController(difficulty));const tracker=useRef(new SessionTracker());const scenario=useRef<Scenario|null>(null);const start=useRef(0);const errors=useRef<number[]>([]);const neglect=useRef<number[]>([]);
  const [running,setRunning]=useState(false);const [trial,setTrial]=useState(0);const [view,setView]=useState<Scenario|null>(null);const [estimate,setEstimate]=useState(50);const [submitted,setSubmitted]=useState(false);const [truth,setTruth]=useState<number|null>(null);const [time,setTime]=useState(1);
  useEscape(onExit);
  const next=()=>{if(tracker.current.trials>=10){finish();return;}const s=makeScenario(difficulty,Date.now()+tracker.current.trials*7717);scenario.current=s;setView(s);setEstimate(50);setSubmitted(false);setTruth(null);start.current=performance.now();setTime(1);};
  const submit=()=>{const s=scenario.current;if(!s||submitted)return;setSubmitted(true);setTruth(s.posterior);const rt=performance.now()-start.current;const user=estimate/100;const error=Math.abs(user-s.posterior);const tolerance=lerp(.12,.03,difficulty/100);const correct=error<=tolerance;tracker.current.record(rt,rt,correct);errors.current.push(error);neglect.current.push(Math.abs(user-s.neglect));staircase.current.record(correct,rt<8000);feedbackTone(correct);window.setTimeout(()=>{setTrial(tracker.current.trials);next();},900);};
  const finish=()=>{const t=tracker.current;onComplete(createPayload({engineId:'E14',vectorId:'EPISTEMIC_LOGIC',startedAt:t.startedAt,trials:t.trials,correct:t.correct,rawRt:t.raw(),bioRt:t.bio(),difficultyStart:staircase.current.start,difficultyEnd:staircase.current.difficulty,targetRtMs:10000,metrics:{meanAbsolutePosteriorError:mean(errors.current),baseRateNeglectIndex:mean(neglect.current),updateSpeedMs:mean(t.bio())}}));};
  useEffect(()=>{if(running){tracker.current.reset();next();}},[running]);
  useEffect(()=>{if(!running||submitted)return;let raf=0;const limit=lerp(18000,6000,difficulty/100);const tick=()=>{const left=1-(performance.now()-start.current)/limit;setTime(Math.max(0,left));if(left<=0){setSubmitted(true);tracker.current.record(limit,limit,false);feedbackTone(false);window.setTimeout(()=>{setTrial(tracker.current.trials);next();},500);return;}raf=requestAnimationFrame(tick);};raf=requestAnimationFrame(tick);return()=>cancelAnimationFrame(raf);},[running,view,submitted]);

  return <EngineShell title="E14 · Bayesian Updating" subtitle="Base-rate integration · sequential evidence posterior estimation" accent="#f43f5e" difficulty={staircase.current.difficulty} trial={trial} totalTrials={10} onExit={onExit} onStart={() => setRunning(true)} hud={<span className="text-rose-300">{Math.ceil(time*lerp(18,6,difficulty/100))}s</span>}>
    {(isRunning)=>{return <div className="h-full flex items-center justify-center p-6"><div className="w-full max-w-3xl rounded-xl border border-grid bg-panel p-8">
      <div className="text-[10px] tracking-[0.25em] text-rose-400">SCENARIO {Math.min(10,trial+1)} · {view?.hit2?'SEQUENTIAL TWO-SENSOR UPDATE':'SINGLE SENSOR UPDATE'}</div>
      <h2 className="text-xl mt-3">Estimate P(H | E) for: <span className="text-rose-200">{HYPOTHESES[trial%HYPOTHESES.length]}</span></h2>
      <div className="grid grid-cols-3 gap-3 mt-6 font-mono text-sm"><div className="rounded border border-grid bg-void p-4"><div className="text-[10px] text-slate-500">BASE RATE P(H)</div><div className="text-2xl mt-1">{((view?.prior??0)*100).toFixed(1)}%</div></div><div className="rounded border border-grid bg-void p-4"><div className="text-[10px] text-slate-500">HIT P(E1|H)</div><div className="text-2xl mt-1 text-emerald-300">{((view?.hit1??0)*100).toFixed(1)}%</div></div><div className="rounded border border-grid bg-void p-4"><div className="text-[10px] text-slate-500">FALSE ALARM P(E1|¬H)</div><div className="text-2xl mt-1 text-amber-300">{((view?.fa1??0)*100).toFixed(1)}%</div></div></div>
      {view?.hit2&&<div className="grid grid-cols-2 gap-3 mt-3 font-mono text-sm"><div className="rounded border border-violet-500/30 bg-violet-500/5 p-4"><div className="text-[10px] text-slate-500">SECOND SIGNAL HIT P(E2|H,E1)</div><div className="text-xl mt-1">{(view.hit2*100).toFixed(1)}%</div></div><div className="rounded border border-violet-500/30 bg-violet-500/5 p-4"><div className="text-[10px] text-slate-500">SECOND SIGNAL FALSE ALARM</div><div className="text-xl mt-1">{(view.fa2!*100).toFixed(1)}%</div></div></div>}
      <div className="mt-8"><div className="flex justify-between text-xs font-mono"><span className="text-slate-500">POSTERIOR ESTIMATE</span><span className="text-2xl text-rose-300">{estimate.toFixed(1)}%</span></div><input type="range" min="0.1" max="99.9" step="0.1" value={estimate} disabled={submitted} onChange={(e)=>setEstimate(Number(e.target.value))} className="w-full mt-3 accent-rose-500"/><div className="flex justify-between text-[9px] text-slate-600 font-mono"><span>0.1%</span><span>50%</span><span>99.9%</span></div></div>
      {truth!==null&&<div className="mt-4 rounded border border-grid bg-void p-3 text-sm font-mono">Exact posterior: <span className="text-emerald-300">{(truth*100).toFixed(2)}%</span> · Absolute error: {(Math.abs(estimate/100-truth)*100).toFixed(2)} points</div>}
      <button onClick={submit} disabled={submitted} className="mt-5 w-full py-3 rounded bg-rose-500 font-semibold disabled:opacity-40">Commit Posterior</button><div className="mt-4 h-1 bg-grid"><div className="h-full bg-rose-400" style={{width:`${time*100}%`}}/></div>
    </div></div>;}}
  </EngineShell>;
}
