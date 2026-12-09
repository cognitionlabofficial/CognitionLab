import { AudioLines, Gauge, MonitorCog, SlidersHorizontal, TimerReset } from 'lucide-react';
import type { DashboardData } from '../../types/cognition';
import { audio } from '../../core/AudioSynthesizer';
import { saveHardware } from '../../core/persistence';
import { useState } from 'react';

export function TopTelemetryBar({data,onCalibrate,onRefresh}:{data:DashboardData|null;onCalibrate:()=>void;onRefresh:()=>void}) {
  const [drone,setDrone]=useState(false);const hardware=data?.hardware;
  const toggleLowSpec=async()=>{if(!hardware)return;const next={...hardware,lowSpecMode:!hardware.lowSpecMode};await saveHardware(next);document.documentElement.dataset.lowSpec=String(next.lowSpecMode);onRefresh();};
  return <header className="h-16 border-b border-grid bg-panel/90 flex items-center px-6 gap-6 sticky top-0 z-40"><div><div className="text-xs font-semibold tracking-wide">COGNITIVE OPERATIONS CENTER</div><div className="text-[9px] font-mono text-slate-600">LOCAL SQLITE LEDGER · DETERMINISTIC PROCEDURAL STIMULI</div></div>
    <div className="ml-auto flex items-center gap-5 text-[10px] font-mono"><span className="flex items-center gap-2 text-slate-500"><MonitorCog size={13}/>{hardware?.refreshRateHz.toFixed(1)??'60.0'} Hz</span><span className="flex items-center gap-2 text-slate-500"><TimerReset size={13}/>{hardware?.frameIntervalMs.toFixed(2)??'16.67'} ms</span><span className="flex items-center gap-2 text-slate-500"><Gauge size={13}/>INPUT −{hardware?.inputMatrixLagMs.toFixed(1)??'8.0'} ms</span>
      <button onClick={()=>{audio.toggleGammaFocusDrone(!drone);setDrone(!drone);}} className={`flex items-center gap-2 px-2.5 py-1.5 rounded border ${drone?'border-violet-500/50 text-violet-300 bg-violet-500/10':'border-grid text-slate-500'}`}><AudioLines size={13}/>40 Hz {drone?'ON':'OFF'}</button>
      <button onClick={()=>void toggleLowSpec()} className={`px-2.5 py-1.5 rounded border ${hardware?.lowSpecMode?'border-emerald-500/40 text-emerald-300':'border-grid text-slate-500'}`}>LOW-SPEC {hardware?.lowSpecMode?'ON':'OFF'}</button>
      <button onClick={onCalibrate} className="flex items-center gap-2 px-3 py-1.5 rounded bg-slate-100 text-slate-950 font-semibold"><SlidersHorizontal size={13}/>CALIBRATE</button>
    </div>
  </header>;
}
