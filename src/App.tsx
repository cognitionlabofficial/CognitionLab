import { useEffect, useState } from 'react';
import type { ComponentType } from 'react';
import type { CognitiveEngineProps, EngineId } from './types/cognition';
import { useCognitionStore } from './store/useCognitionStore';
import { SidebarHUD, type View } from './components/layout/SidebarHUD';
import { TopTelemetryBar } from './components/layout/TopTelemetryBar';
import { CalibrationModal } from './components/layout/CalibrationModal';
import { Dashboard } from './components/dashboard/Dashboard';
import { EngineMatrix } from './components/dashboard/EngineMatrix';
import { TelemetryLab } from './components/dashboard/TelemetryLab';
import { PersonaVault } from './components/dashboard/PersonaVault';
import { PostSessionReport } from './components/shared/PostSessionReport';
import { ErrorBoundary } from './components/shared/ErrorBoundary';
import { LatencyProfiler } from './core/LatencyProfiler';
import { saveHardware } from './core/persistence';
import Engine01 from './engines/cat1_reaction/Engine01_InhibitoryStrobe';
import Engine02 from './engines/cat1_reaction/Engine02_SaccadicPrecision';
import Engine03 from './engines/cat1_reaction/Engine03_TaskSwitching';
import Engine04 from './engines/cat1_reaction/Engine04_KineticPursuit';
import Engine05 from './engines/cat2_working_memory/Engine05_QuadModalNBack';
import Engine06 from './engines/cat2_working_memory/Engine06_MentalRegisterMachine';
import Engine07 from './engines/cat2_working_memory/Engine07_RelationalMatrices';
import Engine08 from './engines/cat2_working_memory/Engine08_ComplexSpan';
import Engine09 from './engines/cat3_social_memory/Engine09_PersonaEncoding';
import Engine10 from './engines/cat3_social_memory/Engine10_FACSFlash';
import Engine11 from './engines/cat3_social_memory/Engine11_SocialTopology';
import Engine12 from './engines/cat3_social_memory/Engine12_ForensicScene';
import Engine13 from './engines/cat4_strategy_logic/Engine13_MinimaxSearch';
import Engine14 from './engines/cat4_strategy_logic/Engine14_BayesianUpdating';
import Engine15 from './engines/cat4_strategy_logic/Engine15_FallacyInterrogator';
import Engine16 from './engines/cat4_strategy_logic/Engine16_FirstPrinciples';
import Engine17 from './engines/cat5_perception_meta/Engine17_UFOV360';
import Engine18 from './engines/cat5_perception_meta/Engine18_SubitizingOverclock';
import Engine19 from './engines/cat5_perception_meta/Engine19_SpatialRotation';
import Engine20 from './engines/cat5_perception_meta/Engine20_BrierWagering';

const COMPONENTS:Record<string,ComponentType<CognitiveEngineProps>>={E01:Engine01,E02:Engine02,E03:Engine03,E04:Engine04,E05:Engine05,E06:Engine06,E07:Engine07,E08:Engine08,E09:Engine09,E10:Engine10,E11:Engine11,E12:Engine12,E13:Engine13,E14:Engine14,E15:Engine15,E16:Engine16,E17:Engine17,E18:Engine18,E19:Engine19,E20:Engine20};

export default function App() {
  const {data,loading,activeEngine,lastResult,lastPayload,refresh,startEngine,startWorkout,exitEngine,completeEngine,clearResult}=useCognitionStore();
  const [view,setView]=useState<View>('dashboard');const [calibrating,setCalibrating]=useState(false);
  useEffect(()=>{void(async()=>{await refresh();const profiler=LatencyProfiler.getInstance();const snapshot=await profiler.measure(120);const current=useCognitionStore.getState().data;if(current){await saveHardware({...current.hardware,refreshRateHz:snapshot.refreshRateHz,frameIntervalMs:snapshot.frameIntervalMs,audioBaseLatencyMs:snapshot.audioLatencyMs,calibratedAt:new Date().toISOString()});await refresh();}})();},[]);
  useEffect(()=>{document.documentElement.dataset.lowSpec=String(data?.hardware.lowSpecMode??true);},[data?.hardware.lowSpecMode]);
  if(activeEngine&&data){const Engine=COMPONENTS[activeEngine];const state=data.engines.find(e=>e.engineId===activeEngine);if(Engine&&state)return <ErrorBoundary onReset={exitEngine}><Engine engineId={activeEngine} difficulty={state.currentDifficulty} lowSpecMode={data.hardware.lowSpecMode} onComplete={(payload)=>{void completeEngine(payload);}} onExit={exitEngine}/></ErrorBoundary>;}
  return <div className="min-h-screen bg-void text-slate-100 flex"><SidebarHUD data={data} view={view} onView={setView}/><div className="flex-1 min-w-0"><TopTelemetryBar data={data} onCalibrate={()=>setCalibrating(true)} onRefresh={()=>{void refresh();}}/><main className="min-h-[calc(100vh-4rem)]">{loading||!data?<div className="h-[calc(100vh-4rem)] flex items-center justify-center"><div className="text-center"><div className="w-10 h-10 rounded-full border-2 border-cyan-500/20 border-t-cyan-400 animate-spin mx-auto"/><div className="mt-4 text-[10px] font-mono tracking-[0.25em] text-slate-600">OPENING LOCAL TELEMETRY LEDGER</div></div></div>:view==='dashboard'?<Dashboard data={data} onStart={startEngine} onWorkout={startWorkout}/>:view==='engines'?<div className="p-6"><h1 className="text-xl font-semibold">Engine Matrix</h1><p className="text-xs text-slate-500 mt-1 mb-5">Select a card for a rated session, or choose PRACTICE to save performance stats while keeping Elo unchanged.</p><EngineMatrix data={data} onStart={startEngine}/></div>:view==='analytics'?<TelemetryLab data={data}/>:<PersonaVault data={data}/>}</main></div>
    {calibrating&&data&&<CalibrationModal profile={data.hardware} onClose={()=>setCalibrating(false)} onSaved={()=>{void refresh();}}/>}
    {lastResult&&lastPayload&&<PostSessionReport result={lastResult} payload={lastPayload} onContinue={clearResult}/>}
  </div>;
}
