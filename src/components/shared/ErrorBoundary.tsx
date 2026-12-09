import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle } from 'lucide-react';

interface Props { children: ReactNode; onReset?: () => void; }
interface State { error: Error | null; }

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Cognition engine boundary:', error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return <div className="min-h-screen bg-void flex items-center justify-center p-8"><div className="max-w-lg rounded-xl border border-rose-500/30 bg-panel p-7 text-center"><AlertTriangle className="mx-auto text-rose-400" size={30}/><h2 className="text-lg font-semibold mt-4">Engine execution interrupted</h2><p className="text-sm text-slate-500 mt-2">The active instrument was safely halted. Your previously consolidated sessions are intact.</p><pre className="mt-4 max-h-32 overflow-auto rounded bg-void p-3 text-left text-[10px] text-rose-300">{this.state.error.message}</pre><button onClick={()=>{this.setState({error:null});this.props.onReset?.();}} className="mt-5 px-6 py-2.5 rounded bg-slate-100 text-slate-950 text-sm font-semibold">Return to Command Deck</button></div></div>;
  }
}