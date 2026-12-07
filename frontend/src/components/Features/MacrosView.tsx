import { useState, useEffect, useCallback } from "react";
import {
  Zap,
  Play,
  Plus,
  RefreshCw,
  HelpCircle,
  Check,
  AlertCircle,
  Layers,
} from "lucide-react";
import { MacroRecorderModal } from "../Automation/MacroRecorderModal";
import type { Macro, MacroRunResult } from "../../types/macro";

const API = "http://localhost:8000";

export function MacrosView() {
  const [modalOpen, setModalOpen] = useState(false);
  const [macros, setMacros] = useState<Macro[]>([]);
  const [loading, setLoading] = useState(false);
  const [runningId, setRunningId] = useState<string | null>(null);
  const [runResult, setRunResult] = useState<MacroRunResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fetchMacros = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API}/api/macros`);
      if (res.ok) {
        const data: Macro[] = await res.json();
        setMacros(data);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMacros();
  }, [fetchMacros]);

  const handleRun = async (macroId: string) => {
    setRunningId(macroId);
    setRunResult(null);
    setError(null);
    try {
      const res = await fetch(`${API}/api/macros/${macroId}/run?dry_run=false`, {
        method: "POST",
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.detail || `HTTP ${res.status}`);
      }
      const data: MacroRunResult = await res.json();
      setRunResult(data);
      fetchMacros();
    } catch (e: any) {
      setError(e.message || "Failed to execute macro");
    } finally {
      setRunningId(null);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto bg-ag-canvas ag-grid-bg">
      <div className="max-w-4xl mx-auto px-6 py-8">
        {/* Header */}
        <div className="flex items-center gap-3 mb-2">
          <div className="w-10 h-10 rounded-xl bg-ag-accent/15 border border-ag-accent/30 flex items-center justify-center text-ag-accent shadow-ag-glow-sm">
            <Zap className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-semibold text-ag-primary tracking-tight">
              Workflow Macros
            </h1>
            <p className="text-xs text-ag-secondary">
              Desktop automation chains and hotkey sequences
            </p>
          </div>
        </div>

        <p className="text-xs md:text-sm text-ag-secondary mb-6 max-w-2xl leading-relaxed">
          Automate multi-step desktop workflows. Chain app launches, URL navigations, hotkeys, and whitelisted commands into single-click or natural-language triggers.
        </p>

        {/* Guide */}
        <div className="mb-5 p-4 rounded-2xl bg-ag-panel border border-ag-border text-xs text-ag-secondary shadow-sm space-y-2">
          <div className="flex items-center gap-2 font-semibold text-ag-primary">
            <HelpCircle className="w-4 h-4 text-ag-accent" />
            <span>Automation Capabilities</span>
          </div>
          <ul className="list-disc list-inside space-y-1 pl-1">
            <li>
              <strong className="text-ag-primary">Execute Workflow:</strong> Click Run on any macro below to execute its sequence cleanly.
            </li>
            <li>
              <strong className="text-ag-primary">Action Sequences:</strong> Macros can launch apps (VS Code, Chrome, Terminal), open URLs, press hotkeys, and run scripts.
            </li>
            <li>
              <strong className="text-ag-primary">Safe Execution:</strong> Commands run under Safe Mode guardrails, and sequences can be simulated in Dry Run mode first.
            </li>
            <li>
              <strong className="text-ag-primary">Macro Studio:</strong> Create custom workflows step-by-step in the visual recorder modal.
            </li>
          </ul>
        </div>

        {/* Toolbar */}
        <div className="flex items-center justify-between gap-3 mb-5">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setModalOpen(true)}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-ag-accent hover:bg-ag-accent-hover text-white text-xs font-medium transition-all shadow-ag-glow-sm active:scale-[0.99]"
            >
              <Zap className="w-4 h-4" />
              <span>Open Macro Studio & Recorder</span>
            </button>
            <button
              onClick={fetchMacros}
              disabled={loading}
              className="p-2.5 rounded-xl bg-ag-elevated hover:bg-ag-hover border border-ag-border text-ag-secondary hover:text-ag-primary transition-colors"
              title="Refresh macros"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin text-ag-accent" : ""}`} />
            </button>
          </div>

          <span className="text-xs font-mono text-ag-muted">
            {macros.length} {macros.length === 1 ? "Macro" : "Macros"} Available
          </span>
        </div>

        {runResult && (
          <div
            className={`mb-5 p-4 rounded-2xl border text-xs flex items-center justify-between animate-fade-in ${
              runResult.success
                ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400"
                : "bg-red-500/10 border-red-500/30 text-red-400"
            }`}
          >
            <div className="flex items-center gap-2">
              {runResult.success ? <Check className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
              <span className="font-medium">
                Macro executed: {runResult.steps_executed}/{runResult.steps_total} steps in {runResult.duration_seconds}s
              </span>
            </div>
            <button
              onClick={() => setRunResult(null)}
              className="text-[11px] underline opacity-80 hover:opacity-100"
            >
              Dismiss
            </button>
          </div>
        )}

        {error && (
          <div className="mb-5 p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs">
            {error}
          </div>
        )}

        {/* Macro Cards List */}
        <div className="space-y-3 mb-6">
          {macros.length === 0 ? (
            <div className="p-8 text-center rounded-2xl border border-dashed border-ag-border bg-ag-panel text-xs text-ag-muted">
              <Layers className="w-8 h-8 mx-auto mb-2 opacity-40" />
              <p className="font-semibold text-ag-primary mb-1">No macros found yet</p>
              <p className="mb-4">Create your first automated desktop macro in the Macro Studio.</p>
              <button
                onClick={() => setModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-ag-accent hover:bg-ag-accent-hover text-white text-xs font-medium shadow-ag-glow-sm"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create New Macro</span>
              </button>
            </div>
          ) : (
            macros.map((m) => {
              const isRunning = runningId === m.id;
              return (
                <div
                  key={m.id}
                  className="p-4 rounded-2xl bg-ag-panel border border-ag-border shadow-sm hover:border-ag-accent/40 transition-colors flex items-center justify-between gap-4"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2.5 mb-1">
                      <Zap className="w-4 h-4 text-ag-accent flex-shrink-0" />
                      <h2 className="text-sm font-semibold text-ag-primary truncate">
                        {m.name}
                      </h2>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-ag-accent/12 border border-ag-accent/25 text-ag-accent font-medium">
                        {m.steps?.length || 0} steps
                      </span>
                    </div>

                    <p className="text-xs text-ag-secondary truncate">
                      {m.description || "No description provided."}
                    </p>

                    <div className="flex items-center gap-4 text-[10px] font-mono text-ag-muted mt-2.5 pt-2 border-t border-ag-border/60">
                      <span>Runs: {m.run_count || 0}</span>
                      {m.last_run && (
                        <span>Last: {new Date(m.last_run).toLocaleDateString()}</span>
                      )}
                    </div>
                  </div>

                  <button
                    onClick={() => handleRun(m.id)}
                    disabled={isRunning || !m.steps || m.steps.length === 0}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-ag-accent hover:bg-ag-accent-hover text-white text-xs font-medium transition-all disabled:opacity-40 shadow-ag-glow-sm active:scale-[0.99] flex-shrink-0"
                  >
                    <Play className={`w-3.5 h-3.5 fill-current ${isRunning ? "animate-spin" : ""}`} />
                    <span>{isRunning ? "Running..." : "Run"}</span>
                  </button>
                </div>
              );
            })
          )}
        </div>

        <MacroRecorderModal
          isOpen={modalOpen}
          onClose={() => {
            setModalOpen(false);
            fetchMacros();
          }}
        />
      </div>
    </div>
  );
}
