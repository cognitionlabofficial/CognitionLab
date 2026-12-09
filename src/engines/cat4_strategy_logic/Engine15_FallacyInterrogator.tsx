import { useEffect, useRef, useState } from 'react';
import type { CognitiveEngineProps } from '../../types/cognition';
import { mean } from '../../types/cognition';
import { EngineShell } from '../../components/shared/EngineShell';
import { StaircaseController } from '../../core/StaircaseController';
import { SessionTracker, feedbackTone, randomChoice, useEscape, useKeyboard } from '../engineUtils';
import { createPayload } from '../../core/session';

type Mode='formal'|'fallacy';
interface Argument{mode:Mode;premises:string[];conclusion:string;valid:boolean;conflict:boolean;label:string;options:string[];answer:number;}
const FORMS=[
 {name:'Modus Ponens',premises:(p:string,q:string)=>[`If ${p}, then ${q}.`,`${p}.`],conclusion:(p:string,q:string)=>`${q}.`,valid:true},
 {name:'Modus Tollens',premises:(p:string,q:string)=>[`If ${p}, then ${q}.`,`Not ${q}.`],conclusion:(p:string)=>`Not ${p}.`,valid:true},
 {name:'Disjunctive Syllogism',premises:(p:string,q:string)=>[`Either ${p} or ${q}.`,`Not ${p}.`],conclusion:(p:string,q:string)=>`${q}.`,valid:true},
 {name:'Affirming the Consequent',premises:(p:string,q:string)=>[`If ${p}, then ${q}.`,`${q}.`],conclusion:(p:string)=>`${p}.`,valid:false},
 {name:'Denying the Antecedent',premises:(p:string,q:string)=>[`If ${p}, then ${q}.`,`Not ${p}.`],conclusion:(p:string,q:string)=>`Not ${q}.`,valid:false},
 {name:'Undistributed Middle',premises:(p:string,q:string)=>[`All ${p} are ${q}.`,`All R are ${q}.`],conclusion:(p:string)=>`All ${p} are R.`,valid:false}
];
const FALLACIES=[
 {label:'Base Rate Fallacy',premises:['A test is 95% accurate for a condition affecting 0.1% of people.','Mara tested positive, so the analyst says she certainly has the condition.']},
 {label:'Survivorship Bias',premises:['Every visible founder in the portfolio dropped out of university.','Therefore dropping out is the most reliable route to startup success.']},
 {label:'Sunk Cost Fallacy',premises:['We have already spent £8 million on the failed prototype.','Therefore we must spend another £4 million rather than abandon it.']},
 {label:'Motte-and-Bailey',premises:['The columnist defends the radical claim that all measurement is oppression.','When challenged, they retreat to the trivial claim that metrics can be misused.']},
 {label:'Sound Argument',premises:['All audited nodes in this isolated subnet use signed firmware.','Node 7 is an audited node in this isolated subnet.','Therefore Node 7 uses signed firmware.']}
];
function makeArgument(d:number):Argument{const informal=d>50&&Math.random()<.42;if(informal){const item=randomChoice(FALLACIES);const options=FALLACIES.map(f=>f.label);return{mode:'fallacy',premises:item.premises,conclusion:'Identify the dominant reasoning pattern.',valid:item.label==='Sound Argument',conflict:false,label:item.label,options,answer:options.indexOf(item.label)};}const form=randomChoice(FORMS);const conflict=d>30&&Math.random()<.58;let p='P',q='Q';if(conflict){if(form.name==='Undistributed Middle'){p='whales';q='mammals';}else{p='the specimen is a whale';q='the specimen lives in trees';}}else if(d>30){p='the relay is active';q='the warning lamp is lit';}const premises=form.premises(p,q);if(conflict&&form.name==='Undistributed Middle')premises[1]='All dolphins are mammals.';const conclusion=form.name==='Undistributed Middle'?(conflict?'Therefore, all whales are dolphins.':form.conclusion(p,q)):form.conclusion(p,q);return{mode:'formal',premises,conclusion,valid:form.valid,conflict,label:form.name,options:['VALID','INVALID'],answer:form.valid?0:1};}

export default function Engine15FallacyInterrogator({difficulty,onComplete,onExit}:CognitiveEngineProps) {
  const staircase=useRef(new StaircaseController(difficulty));const tracker=useRef(new SessionTracker());const argument=useRef<Argument|null>(null);const start=useRef(0);const conflictResults=useRef<number[]>([]);
  const [running,setRunning]=useState(false);const [trial,setTrial]=useState(0);const [view,setView]=useState<Argument|null>(null);const [selected,setSelected]=useState<number|null>(null);
  useEscape(onExit);
  const next=()=>{if(tracker.current.trials>=20){finish();return;}const a=makeArgument(staircase.current.difficulty);argument.current=a;setView(a);setSelected(null);start.current=performance.now();};
  const answer=(index:number)=>{const a=argument.current;if(!a||selected!==null)return;setSelected(index);const rt=performance.now()-start.current;const correct=index===a.answer;tracker.current.record(rt,rt,correct);if(a.conflict)conflictResults.current.push(correct?1:0);staircase.current.record(correct,rt<6000);feedbackTone(correct);window.setTimeout(()=>{setTrial(tracker.current.trials);next();},420);};
  const finish=()=>{const t=tracker.current;onComplete(createPayload({engineId:'E15',vectorId:'EPISTEMIC_LOGIC',startedAt:t.startedAt,trials:t.trials,correct:t.correct,rawRt:t.raw(),bioRt:t.bio(),difficultyStart:staircase.current.start,difficultyEnd:staircase.current.difficulty,targetRtMs:7000,metrics:{deductiveAccuracy:t.correct/Math.max(1,t.trials),beliefBiasResistanceScore:mean(conflictResults.current),syllogismRtMs:mean(t.bio())}}));};
  useEffect(()=>{if(running){tracker.current.reset();next();}},[running]);
  useKeyboard((e)=>{if(view?.mode==='formal'){const key=e.key.toLowerCase();if(key==='v'||key==='a')answer(0);if(key==='i'||key==='d')answer(1);}else{const n=Number(e.key);if(n>=1&&n<=(view?.options.length??0))answer(n-1);}},running);

  return <EngineShell title="E15 · Fallacy Interrogator" subtitle="Formal validity · belief-bias conflict · epistemic fallacies" accent="#f43f5e" difficulty={staircase.current.difficulty} trial={trial} totalTrials={20} onExit={onExit} onStart={() => setRunning(true)}>
    {(isRunning)=>{return <div className="h-full flex items-center justify-center p-6"><div className="w-full max-w-3xl rounded-xl border border-grid bg-panel p-9">
      <div className="flex justify-between"><div className="text-[10px] tracking-[0.25em] text-rose-400">{view?.mode==='formal'?'STRICT LOGICAL VALIDITY':'FALLACY CLASSIFICATION'}</div>{view?.conflict&&<span className="text-[9px] font-mono px-2 py-1 rounded border border-amber-500/30 text-amber-300">BELIEF-BIAS CONFLICT</span>}</div>
      <div className="mt-7 space-y-3">{view?.premises.map((p,i)=><div key={i} className="flex gap-4 text-xl leading-relaxed"><span className="text-slate-600 font-mono text-sm mt-1">P{i+1}</span><span>{p}</span></div>)}</div>
      <div className="mt-6 pt-5 border-t border-grid flex gap-4"><span className="text-rose-400 font-mono text-sm mt-1">∴</span><span className="text-xl text-rose-100">{view?.conclusion}</span></div>
      {view?.mode==='formal'?<div className="grid grid-cols-2 gap-4 mt-8"><button onClick={()=>answer(0)} className={`py-4 rounded-lg border font-mono ${selected===null?'border-grid hover:border-emerald-400':view.answer===0?'border-emerald-400 bg-emerald-400/10':'border-grid opacity-50'}`}>[V / A] VALID</button><button onClick={()=>answer(1)} className={`py-4 rounded-lg border font-mono ${selected===null?'border-grid hover:border-rose-400':view.answer===1?'border-rose-400 bg-rose-400/10':'border-grid opacity-50'}`}>[I / D] INVALID</button></div>:<div className="grid grid-cols-2 gap-2 mt-7">{view?.options.map((option,i)=><button key={option} onClick={()=>answer(i)} className={`p-3 rounded border text-left text-sm ${selected===null?'border-grid hover:border-rose-400':i===view.answer?'border-emerald-400 bg-emerald-400/10':selected===i?'border-rose-400 bg-rose-400/10':'border-grid opacity-50'}`}>{i+1} · {option}</button>)}</div>}
      <div className="mt-5 text-[10px] text-slate-600">Judge the structure, not whether the conclusion is empirically believable.</div>
    </div></div>;}}
  </EngineShell>;
}
