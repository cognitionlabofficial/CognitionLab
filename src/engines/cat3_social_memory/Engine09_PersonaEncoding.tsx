import { useEffect, useRef, useState } from 'react';
import type { CognitiveEngineProps, PersonaCard } from '../../types/cognition';
import { clamp, mean, mulberry32, shuffle } from '../../types/cognition';
import { EngineShell } from '../../components/shared/EngineShell';
import { ProceduralFace } from '../../components/shared/ProceduralFace';
import { SessionTracker, feedbackTone, useEscape } from '../engineUtils';
import { createPersona, personaFace } from './personaFactory';
import { createPayload } from '../../core/session';
import { reviewPersona, savePersona } from '../../core/persistence';
import { useCognitionStore } from '../../store/useCognitionStore';
import { retrievability } from '../../core/MathModels';

type Phase = 'review' | 'study' | 'interference' | 'lineup' | 'binding';
interface Question { target: PersonaCard; options: PersonaCard[]; binding: boolean; }

export default function Engine09PersonaEncoding({difficulty,onComplete,onExit}:CognitiveEngineProps) {
  const data=useCognitionStore((s)=>s.data);
  const tracker=useRef(new SessionTracker());
  const due=useRef<PersonaCard[]>([]);
  const cohort=useRef<PersonaCard[]>([]);
  const questions=useRef<Question[]>([]);
  const reviewGrades=useRef<number[]>([]);
  const encodingResults=useRef<number[]>([]);
  const questionStart=useRef(0);
  const bindingResults=useRef<number[]>([]);
  const [running,setRunning]=useState(false);
  const [phase,setPhase]=useState<Phase>('review');
  const [reviewIndex,setReviewIndex]=useState(0);
  const [revealed,setRevealed]=useState(false);
  const [studyIndex,setStudyIndex]=useState(0);
  const [timeLeft,setTimeLeft]=useState(20);
  const [arithmetic,setArithmetic]=useState({a:12,b:7,answer:''});
  const [questionIndex,setQuestionIndex]=useState(0);
  const [feedback,setFeedback]=useState<boolean|null>(null);
  useEscape(onExit);
  const count=clamp(Math.floor(3+difficulty/15),3,8);

  const startCohort=()=>{
    const seed=Math.floor(Math.random()*1e9);
    const next=Array.from({length:count},(_,i)=>createPersona(seed,i));
    cohort.current=next;setStudyIndex(0);setPhase('study');
    void Promise.all(next.map(savePersona));
  };

  const gradeReview=async(grade:number)=>{
    const card=due.current[reviewIndex];if(!card)return;
    const elapsed=card.lastReview?Math.max(0,(Date.now()-new Date(card.lastReview).getTime())/86400000):0;
    reviewGrades.current.push(grade>=3?1:0);tracker.current.correct+=grade>=3?1:0;tracker.current.trials++;
    feedbackTone(grade>=3);
    await reviewPersona(card.cardId,grade,elapsed);
    setRevealed(false);
    if(reviewIndex+1<due.current.length)setReviewIndex(reviewIndex+1);else startCohort();
  };

  useEffect(()=>{
    if(!running)return;
    due.current=(data?.personas??[]).filter((p)=>new Date(p.nextReview).getTime()<=Date.now());
    if(due.current.length){setPhase('review');setReviewIndex(0);}else startCohort();
  },[running]);

  useEffect(()=>{
    if(!running||phase!=='study')return;
    const timer=window.setTimeout(()=>{if(studyIndex+1<cohort.current.length)setStudyIndex(studyIndex+1);else{setPhase('interference');setTimeLeft(20);}},5000);
    return()=>clearTimeout(timer);
  },[running,phase,studyIndex]);

  useEffect(()=>{
    if(!running||phase!=='interference')return;
    const started=Date.now();
    const timer=window.setInterval(()=>{const left=Math.max(0,20-(Date.now()-started)/1000);setTimeLeft(left);if(left<=0){clearInterval(timer);buildQuestions();}},100);
    return()=>clearInterval(timer);
  },[running,phase]);

  const submitArithmetic=()=>{
    const value=Number(arithmetic.answer);
    if(Number.isFinite(value))feedbackTone(value===arithmetic.a+arithmetic.b);
    setArithmetic({a:2+Math.floor(Math.random()*18),b:2+Math.floor(Math.random()*18),answer:''});
  };

  const buildQuestions=()=>{
    const people=cohort.current;
    const filler=Array.from({length:Math.max(0,6-people.length)},(_,i)=>createPersona(918273+i,i+20));
    const pool=[...people,...filler];
    const random=mulberry32(Date.now());
    const selected=shuffle(people,random).slice(0,Math.min(4,people.length));
    const visual=selected.map((target)=>({target,options:shuffle([target,...shuffle(pool.filter((p)=>p.cardId!==target.cardId),random).slice(0,5)],random),binding:false}));
    const binding=shuffle(people,random).slice(0,Math.min(4,people.length)).map((target)=>({target,options:shuffle(people,random),binding:true}));
    questions.current=[...visual,...binding];questionStart.current=performance.now();setQuestionIndex(0);setFeedback(null);setPhase('lineup');
  };

  const answer=(person:PersonaCard)=>{
    const q=questions.current[questionIndex];if(!q||feedback!==null)return;
    const correct=person.cardId===q.target.cardId;
    const rt=performance.now()-questionStart.current;tracker.current.record(rt,rt,correct);
    (q.binding?bindingResults:encodingResults).current.push(correct?1:0);
    feedbackTone(correct);setFeedback(correct);
    window.setTimeout(()=>{setFeedback(null);if(questionIndex+1<questions.current.length){questionStart.current=performance.now();setQuestionIndex(questionIndex+1);setPhase(questions.current[questionIndex+1].binding?'binding':'lineup');}else finish();},450);
  };

  const finish=()=>{
    const t=tracker.current;
    onComplete(createPayload({engineId:'E09',vectorId:'SOCIAL_MEMORY',startedAt:t.startedAt,trials:t.trials,correct:t.correct,rawRt:t.raw(),bioRt:t.bio(),difficultyStart:difficulty,difficultyEnd:difficulty,targetRtMs:5000,metrics:{encodingAccuracy:mean(encodingResults.current),fsrsRetentionRate:mean(reviewGrades.current),crossVectorBindingScore:mean(bindingResults.current),newPersonasEncoded:cohort.current.length,dueCardsReviewed:reviewGrades.current.length}}));
  };

  const reviewCard=due.current[reviewIndex];
  const studyCard=cohort.current[studyIndex];
  const q=questions.current[questionIndex];
  return <EngineShell title="E09 · Persona Encoding" subtitle="FSRS consolidation · multi-vector identity and motive binding" accent="#f59e0b" difficulty={difficulty} trial={phase==='review'?reviewIndex:phase==='study'?studyIndex:questionIndex} totalTrials={due.current.length+cohort.current.length+questions.current.length||count} onExit={onExit} onStart={() => setRunning(true)}>
    {(isRunning)=>{return <div className="h-full overflow-auto p-6">
      {phase==='review'&&reviewCard&&<div className="max-w-3xl mx-auto"><div className="text-[10px] tracking-[0.3em] text-amber-400 mb-4">FSRS DUE RETRIEVAL · CARD {reviewIndex+1} / {due.current.length}</div><div className="grid grid-cols-[260px_1fr] gap-6 rounded-xl border border-grid bg-panel p-6"><ProceduralFace params={personaFace(reviewCard)} options={{viewAngleX:12,lightingShadowAngle:35}} className="rounded-lg overflow-hidden bg-void"/><div><h3 className="text-lg font-semibold">Reconstruct the dossier</h3><p className="text-sm text-slate-500 mt-2">Recall full name, hidden motive, distinguishing forensic marker and biographical hook before revealing.</p><div className="mt-5 text-xs font-mono text-slate-500">Current retrievability: {(retrievability(reviewCard.elapsedDays,reviewCard.stability)*100).toFixed(1)}%</div>{!revealed?<button onClick={()=>setRevealed(true)} className="mt-8 px-6 py-3 rounded bg-amber-500 text-slate-950 font-semibold">Reveal Dossier</button>:<div className="mt-5 space-y-2 text-sm"><div><span className="text-slate-500">Name:</span> {reviewCard.fullName}</div><div><span className="text-slate-500">Motive:</span> {reviewCard.roleMotive}</div><div><span className="text-slate-500">Marker:</span> {reviewCard.physicalMarkers}</div><div><span className="text-slate-500">Hook:</span> {reviewCard.bioHook}</div><div className="pt-4 grid grid-cols-4 gap-2">{[{g:1,n:'Again'},{g:2,n:'Hard'},{g:3,n:'Good'},{g:4,n:'Easy'}].map((x)=><button key={x.g} onClick={()=>void gradeReview(x.g)} className="py-2 rounded border border-grid hover:border-amber-400 text-xs">{x.g} · {x.n}</button>)}</div></div>}</div></div></div>}
      {phase==='study'&&studyCard&&<div className="max-w-4xl mx-auto"><div className="flex justify-between text-[10px] font-mono text-amber-400 mb-3"><span>NEW COHORT ENCODING · {studyIndex+1} / {cohort.current.length}</span><span>5 SECOND EXPOSURE</span></div><div className="grid grid-cols-[300px_1fr] gap-7 rounded-xl border border-grid bg-panel p-7"><ProceduralFace params={personaFace(studyCard)} className="rounded-lg overflow-hidden bg-void"/><div className="space-y-4"><div><div className="text-[10px] text-slate-500">FULL NAME</div><div className="text-3xl font-semibold">{studyCard.fullName}</div></div><div><div className="text-[10px] text-slate-500">HIDDEN MOTIVE</div><div className="text-lg text-amber-200">{studyCard.roleMotive}</div></div><div><div className="text-[10px] text-slate-500">FORENSIC MARKER</div><div>{studyCard.physicalMarkers}</div></div><div><div className="text-[10px] text-slate-500">BIOGRAPHICAL HOOK</div><div>{studyCard.bioHook}</div></div><div className="h-1 bg-grid rounded overflow-hidden"><div className="h-full bg-amber-400 animate-[shrink_5s_linear]" style={{width:'100%'}}/></div></div></div></div>}
      {phase==='interference'&&<div className="max-w-xl mx-auto mt-14 rounded-xl border border-grid bg-panel p-10 text-center"><div className="text-[10px] tracking-[0.3em] text-slate-500">PHONOLOGICAL LOOP FLUSH · {timeLeft.toFixed(1)}s</div><div className="text-6xl font-mono mt-8">{arithmetic.a} + {arithmetic.b}</div><input autoFocus value={arithmetic.answer} onChange={(e)=>setArithmetic({...arithmetic,answer:e.target.value.replace(/[^0-9-]/g,'')})} onKeyDown={(e)=>{if(e.key==='Enter')submitArithmetic();}} className="mt-7 w-40 rounded border border-grid bg-void px-4 py-3 text-center text-2xl font-mono outline-none focus:border-amber-400"/><div className="mt-4 text-xs text-slate-600">Solve continuously. Press Enter after each answer.</div></div>}
      {(phase==='lineup'||phase==='binding')&&q&&<div className="max-w-5xl mx-auto"><div className="text-[10px] tracking-[0.25em] text-amber-400 mb-2">{q.binding?'CROSS-ATTRIBUTE BINDING':'VISUAL LINEUP'} · {questionIndex+1} / {questions.current.length}</div><h2 className="text-xl mb-5">{q.binding?`Who has the forensic marker “${q.target.physicalMarkers}” and is ${q.target.roleMotive}?`:`Identify ${q.target.fullName}, whose dossier motive was “${q.target.roleMotive}”.`}</h2><div className={`grid ${q.binding?'grid-cols-4':'grid-cols-6'} gap-3`}>{q.options.map((person)=><button key={person.cardId} onClick={()=>answer(person)} className={`rounded-lg border overflow-hidden bg-panel ${feedback!==null&&person.cardId===q.target.cardId?'border-emerald-400':feedback===false?'border-grid opacity-60':'border-grid hover:border-amber-400'}`}><ProceduralFace params={personaFace(person)} options={{viewAngleX:q.binding?-11:8,lightingShadowAngle:q.binding?40:-30}}/><div className="p-2 text-xs truncate">{person.fullName}</div></button>)}</div></div>}
    </div>;}}
  </EngineShell>;
}
