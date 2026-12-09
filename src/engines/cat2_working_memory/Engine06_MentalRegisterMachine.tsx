import { useEffect, useRef, useState } from 'react';
import type { CognitiveEngineProps } from '../../types/cognition';
import { clamp, lerp, mean } from '../../types/cognition';
import { EngineShell } from '../../components/shared/EngineShell';
import { StaircaseController, targetRtForDifficulty } from '../../core/StaircaseController';
import { createPayload } from '../../core/session';
import { SessionTracker, feedbackTone, useEscape } from '../engineUtils';

interface Operation { text: string; apply: (r: number[]) => void; }
interface Sequence { initial: number[]; operations: Operation[]; answer: number[]; }

function makeSequence(difficulty: number): Sequence {
  const k = clamp(Math.floor(2 + difficulty / 28), 2, 5);
  const m = clamp(Math.floor(3 + difficulty / 12), 3, 10);
  const registers = Array.from({length:k}, () => 1 + Math.floor(Math.random()*9));
  const initial = [...registers];
  const operations: Operation[] = [];
  for (let i=0;i<m;i++) {
    const a = Math.floor(Math.random()*k), b = Math.floor(Math.random()*k);
    const type = Math.floor(Math.random()*4);
    if (type === 0) { const n = 1+Math.floor(Math.random()*8); operations.push({ text:`R${a+1} += ${n}`, apply:(r)=>{r[a]+=n;} }); }
    else if (type === 1) { const c = Math.floor(Math.random()*k); operations.push({ text:`R${a+1} = R${c+1} − R${b+1}`, apply:(r)=>{r[a]=r[c]-r[b];} }); }
    else if (type === 2 && k>1) { const c = (a+1+Math.floor(Math.random()*(k-1)))%k; operations.push({ text:`SWAP(R${a+1}, R${c+1})`, apply:(r)=>{[r[a],r[c]]=[r[c],r[a]];} }); }
    else operations.push({ text:`R${a+1} ×= 2`, apply:(r)=>{r[a]*=2;} });
  }
  const work = [...registers]; operations.forEach((op)=>op.apply(work));
  return { initial, operations, answer:work };
}

export default function Engine06MentalRegisterMachine({ difficulty, onComplete, onExit }: CognitiveEngineProps) {
  const staircase = useRef(new StaircaseController(difficulty));
  const tracker = useRef(new SessionTracker());
  const sequence = useRef<Sequence | null>(null);
  const queryTime = useRef(0);
  const registerAccuracy = useRef<number[]>([]);
  const solveTimes = useRef<number[]>([]);
  const maxRegisters = useRef(0);
  const timers = useRef<number[]>([]);
  const [running, setRunning] = useState(false);
  const [trial, setTrial] = useState(0);
  const [phase, setPhase] = useState<'initial' | 'operation' | 'query'>('initial');
  const [initial, setInitial] = useState<number[]>([]);
  const [operation, setOperation] = useState('');
  const [answers, setAnswers] = useState<string[]>([]);
  const [opIndex, setOpIndex] = useState(0);
  useEscape(onExit);
  const clear = () => { timers.current.forEach(clearTimeout); timers.current=[]; };

  const runSequence = () => {
    clear();
    const seq = makeSequence(staircase.current.difficulty);
    sequence.current = seq;
    setInitial(seq.initial); setAnswers(Array(seq.initial.length).fill('')); setPhase('initial');
    const opMs = lerp(1600, 550, staircase.current.difficulty/100);
    timers.current.push(window.setTimeout(() => {
      setPhase('operation');
      seq.operations.forEach((op, i) => {
        timers.current.push(window.setTimeout(() => { setOperation(op.text); setOpIndex(i+1); }, i*opMs));
      });
      timers.current.push(window.setTimeout(() => { setPhase('query'); queryTime.current = performance.now() + 16; }, seq.operations.length*opMs));
    }, 2500));
  };

  const submit = () => {
    const seq = sequence.current;
    if (!seq || phase !== 'query') return;
    const values = answers.map(Number);
    const matches = seq.answer.map((v,i)=>values[i]===v);
    const correct = matches.every(Boolean);
    const rt = performance.now() - queryTime.current;
    tracker.current.record(rt, rt, correct);
    registerAccuracy.current.push(matches.filter(Boolean).length/matches.length);
    solveTimes.current.push(rt);
    if (correct) maxRegisters.current = Math.max(maxRegisters.current, seq.answer.length);
    staircase.current.record(correct, rt < targetRtForDifficulty(staircase.current.difficulty)*8);
    feedbackTone(correct);
    const next = tracker.current.trials;
    setTrial(next);
    if (next >= 12) finish(); else runSequence();
  };

  const finish = () => {
    clear();
    const t = tracker.current;
    onComplete(createPayload({ engineId:'E06', vectorId:'COMPUTE', startedAt:t.startedAt, trials:t.trials, correct:t.correct, rawRt:t.rawRt, bioRt:t.bioRt, difficultyStart:staircase.current.start, difficultyEnd:staircase.current.difficulty, targetRtMs:8000,
      metrics:{ operationsPerSecond: mean(solveTimes.current) ? (sequence.current?.operations.length ?? 0)/(mean(solveTimes.current)/1000) : 0, registerRetentionAccuracy:mean(registerAccuracy.current), maxRegistersMastered:maxRegisters.current } }));
  };

  useEffect(()=>{ if(running){tracker.current.reset(); runSequence();} return clear; },[running]);

  return <EngineShell title="E06 · Mental Register Machine" subtitle="Hidden-state execution · exact terminal register recall" accent="#8b5cf6" difficulty={staircase.current.difficulty} trial={trial} totalTrials={12} onExit={onExit} onStart={() => setRunning(true)}>
    {(isRunning)=>{  return <div className="h-full flex items-center justify-center">
      <div className="w-full max-w-3xl rounded-xl border border-grid bg-panel p-10 text-center">
        {phase==='initial' && <><div className="text-[10px] tracking-[0.3em] text-slate-500 mb-7">MEMORIZE INITIAL REGISTER STATE</div><div className="flex justify-center gap-4">{initial.map((v,i)=><div key={i} className="w-24 rounded-lg border border-violet-500/40 bg-violet-500/10 p-4"><div className="text-xs text-violet-300 font-mono">R{i+1}</div><div className="text-4xl font-mono mt-2">{v}</div></div>)}</div></>}
        {phase==='operation' && <><div className="text-[10px] tracking-[0.3em] text-slate-500 mb-8">EXECUTE MENTALLY · INSTRUCTION {opIndex} / {sequence.current?.operations.length}</div><div className="text-5xl font-mono text-violet-200 min-h-20">{operation}</div><div className="mt-8 flex justify-center gap-2">{sequence.current?.operations.map((_,i)=><div key={i} className={`h-1 w-8 rounded ${i<opIndex?'bg-violet-400':'bg-grid'}`}/>)}</div></>}
        {phase==='query' && <><div className="text-[10px] tracking-[0.3em] text-slate-500 mb-7">TERMINAL QUERY · ENTER ALL REGISTERS</div><div className="flex justify-center gap-3 flex-wrap">{answers.map((v,i)=><label key={i} className="text-xs font-mono text-slate-500">R{i+1}<input autoFocus={i===0} value={v} onChange={(e)=>setAnswers((old)=>old.map((x,j)=>j===i?e.target.value.replace(/[^0-9-]/g,''):x))} onKeyDown={(e)=>{if(e.key==='Enter')submit();}} className="mt-2 block w-24 rounded border border-grid bg-void px-3 py-3 text-center text-2xl text-white outline-none focus:border-violet-400" inputMode="numeric"/></label>)}</div><button onClick={submit} className="mt-8 px-8 py-3 rounded bg-violet-500 text-white font-semibold">Commit State</button></>}
      </div>
    </div>;}}
  </EngineShell>;
}
