import { useState, useEffect, useCallback } from "react";
import {
  X,
  Activity,
  Monitor,
  Brain,
  GitCommit,
  Zap,
  Play,
  Square,
  RotateCcw,
  RefreshCw,
  Clock,
  Cpu,
} from "lucide-react";
import { ScreenCopilotPanel } from "../Copilot/ScreenCopilotPanel";
import type { StandupTodayPreview } from "../../types/standup";
import type { Macro } from "../../types/macro";

const API = "http://localhost:8000";

interface FocusStatus {
  active: boolean;
  goal?: string;
  duration_minutes?: number;
  elapsed_seconds?: number;
  productivity_score?: number;
  current_process?: string;
  current_category?: string;
  target_app?: string;
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
  defaultTab?: "telemetry" | "copilot";
}

export function WorkspaceInspector({ isOpen, onClose, defaultTab = "telemetry" }: Props) {
  const [tab, setTab] = useState<"telemetry" | "copilot">(defaultTab);
  const [health, setHealth] = useState<{ status: string; engine: string; copilot: string } | null>(null);
  const [focus, setFocus] = useState<FocusStatus | null>(null);
  const [preview, setPreview] = useState<StandupTodayPreview | null>(null);
  const [macros, setMacros] = useState<Macro[]>([]);
  const [loading, setLoading] = useState(false);
  const [focusGoal, setFocusGoal] = useState("Deep Work");
  const [runningMacroId, setRunningMacroId] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  const fetchTelemetry = useCallback(async () => {
    setLoading(true);
    try {
      const [hRes, fRes, pRes, mRes] = await Promise.allSettled([
        fetch(`${API}/health`),
        fetch(`${API}/api/focus/status`),
        fetch(`${API}/api/standup/today/preview`),
        fetch(`${API}/api/macros`),
      ]);

      if (hRes.status === "fulfilled" && hRes.value.ok) {
        setHealth(await hRes.value.json());
      }
      if (fRes.status === "fulfilled" && fRes.value.ok) {
        setFocus(await fRes.value.json());
      }
      if (pRes.status === "fulfilled" && pRes.value.ok) {
        setPreview(await pRes.value.json());
      }
      if (mRes.status === "fulfilled" && mRes.value.ok) {
        const list = await mRes.value.json();
        setMacros(Array.isArray(list) ? list.slice(0, 4) : []);
      }
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      fetchTelemetry();
    }
  }, [isOpen, fetchTelemetry]);

  useEffect(() => {
    if (!isOpen || !focus?.active) return;
    const timer = setInterval(fetchTelemetry, 5000);
    return () => clearInterval(timer);
  }, [isOpen, focus?.active, fetchTelemetry]);

  const showToast = (msg: string) => {
    setStatusBanner(msg);
    setTimeout(() => setStatusBanner(null), 3500);
  };

  const handleToggleFocus = async () => {
    try {
      if (focus?.active) {
        const res = await fetch(`${API}/api/focus/stop`, { method: "POST" });
        if (res.ok) showToast("Focus session saved.");
      } else {
        const res = await fetch(`${API}/api/focus/start`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ goal: focusGoal.trim() || "Deep Work", duration_minutes: 45 }),
        });
        if (res.ok) showToast("Focus Coach active for 45m.");
      }
      await fetchTelemetry();
    } catch {
      showToast("Focus API unreachable.");
    }
  };

  const handleRestoreEditor = async () => {
    try {
      const res = await fetch(`${API}/api/focus/restore`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      if (res.ok) {
        const data = await res.json();
        showToast(data.message || "Restored workspace.");
      }
    } catch {
      showToast("Could not restore window.");
    }
  };

  const handleRunMacro = async (macroId: string, name: string) => {
    setRunningMacroId(macroId);
    try {
      const res = await fetch(`${API}/api/macros/${macroId}/run?dry_run=false`, { method: "POST" });
      if (res.ok) {
        showToast(`Ran "${name}"`);
        fetchTelemetry();
      }
    } catch {
      showToast("Macro execution failed.");
    } finally {
      setRunningMacroId(null);
    }
  };

  if (!isOpen) return null;

  return (
    <aside className="w-80 xl:w-[340px] flex flex-col bg-ag-sidebar border-l border-ag-border h-full flex-shrink-0 animate-fade-in">
      {/* Top Tabs Header */}
      <div className="flex items-center justify-between px-3 py-2.5 border-b border-ag-border flex-shrink-0">
        <div className="flex items-center bg-ag-panel border border-ag-border rounded-xl p-0.5 gap-0.5">
          <button
            onClick={() => setTab("telemetry")}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors ${
              tab === "telemetry"
                ? "bg-ag-accent/15 text-ag-accent border border-ag-accent/25"
                : "text-ag-secondary hover:text-ag-primary border border-transparent"
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            <span>Workspace</span>
          </button>
          <button
            onClick={() => setTab("copilot")}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors ${
              tab === "copilot"
                ? "bg-ag-accent/15 text-ag-accent border border-ag-accent/25"
                : "text-ag-secondary hover:text-ag-primary border border-transparent"
            }`}
          >
            <Monitor className="w-3.5 h-3.5" />
            <span>Copilot</span>
          </button>
        </div>

        <div className="flex items-center gap-1">
          {tab === "telemetry" && (
            <button
              onClick={fetchTelemetry}
              className="w-7 h-7 rounded-lg flex items-center justify-center text-ag-muted hover:text-ag-primary hover:bg-ag-hover transition-colors"
              title="Refresh workspace telemetry"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin text-ag-accent" : ""}`} />
            </button>
          )}
          <button
            onClick={onClose}
            className="w-7 h-7 rounded-lg flex items-center justify-center text-ag-muted hover:text-ag-primary hover:bg-ag-hover transition-colors"
            title="Close Inspector (Ctrl+.)"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-3.5">
        {statusBanner && (
          <div className="px-3 py-2 rounded-xl bg-ag-accent/10 border border-ag-accent/25 text-[11px] text-ag-accent font-medium animate-fade-in">
            {statusBanner}
          </div>
        )}

        {tab === "copilot" ? (
          <ScreenCopilotPanel />
        ) : (
          <>
            {/* System Runtime Card */}
            <div className="p-3.5 rounded-xl bg-ag-panel border border-ag-border space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-mono uppercase tracking-wider text-ag-muted">
                  Runtime Status
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-mono ${
                    health?.status === "healthy"
                      ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/25"
                      : "bg-amber-500/10 text-amber-400 border border-amber-500/25"
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      health?.status === "healthy" ? "bg-emerald-400 animate-pulse" : "bg-amber-400"
                    }`}
                  />
                  {health?.status === "healthy" ? "Online" : "Checking"}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div className="p-2 rounded-lg bg-ag-canvas border border-ag-border">
                  <div className="text-ag-muted text-[10px]">Inference</div>
                  <div className="font-mono text-ag-primary truncate mt-0.5">
                    {health?.engine || "gateway"}
                  </div>
                </div>
                <div className="p-2 rounded-lg bg-ag-canvas border border-ag-border">
                  <div className="text-ag-muted text-[10px]">Copilot Vision</div>
                  <div className="font-mono text-ag-primary truncate mt-0.5">
                    {health?.copilot || "ready"}
                  </div>
                </div>
              </div>
            </div>

            {/* Focus Coach Card */}
            <div className="p-3.5 rounded-xl bg-ag-panel border border-ag-border space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Brain className="w-3.5 h-3.5 text-ag-accent" />
                  <span className="text-xs font-semibold text-ag-primary">Focus Coach</span>
                </div>
                {focus?.active && (
                  <span className="text-[10px] font-mono text-emerald-400 tabular-nums">
                    {focus.productivity_score ?? 100}% score
                  </span>
                )}
              </div>

              {!focus?.active ? (
                <div className="space-y-2">
                  <input
                    type="text"
                    value={focusGoal}
                    onChange={(e) => setFocusGoal(e.target.value)}
                    placeholder="Session goal..."
                    className="w-full px-2.5 py-1.5 rounded-lg bg-ag-canvas border border-ag-border focus:border-ag-accent/60 text-xs text-ag-primary placeholder-ag-muted"
                  />
                  <button
                    onClick={handleToggleFocus}
                    className="w-full flex items-center justify-center gap-1.5 py-2 rounded-lg bg-ag-accent hover:bg-ag-accent-hover text-white text-xs font-medium transition-colors"
                  >
                    <Play className="w-3 h-3 fill-current" />
                    <span>Start 45m Focus Session</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <div className="p-2.5 rounded-lg bg-ag-canvas border border-ag-border text-xs space-y-1">
                    <div className="flex justify-between">
                      <span className="text-ag-muted">Goal</span>
                      <span className="text-ag-primary font-medium truncate max-w-[140px]">
                        {focus.goal || focusGoal}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-ag-muted">Elapsed</span>
                      <span className="font-mono text-ag-primary tabular-nums">
                        {Math.floor((focus.elapsed_seconds || 0) / 60)}m {(focus.elapsed_seconds || 0) % 60}s
                      </span>
                    </div>
                    {focus.current_process && (
                      <div className="flex justify-between">
                        <span className="text-ag-muted">Active App</span>
                        <span className="font-mono text-ag-accent truncate max-w-[140px]">
                          {focus.current_process}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="flex gap-2">
                    <button
                      onClick={handleRestoreEditor}
                      className="flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg bg-ag-elevated hover:bg-ag-hover border border-ag-border text-[11px] font-medium text-ag-primary transition-colors"
                      title="Bring code editor back to foreground"
                    >
                      <RotateCcw className="w-3 h-3 text-ag-accent" />
                      <span>Restore IDE</span>
                    </button>
                    <button
                      onClick={handleToggleFocus}
                      className="flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 border border-red-500/25 text-[11px] font-medium text-red-400 transition-colors"
                    >
                      <Square className="w-3 h-3 fill-current" />
                      <span>Stop</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Today's Context */}
            {preview && (
              <div className="p-3.5 rounded-xl bg-ag-panel border border-ag-border space-y-2.5">
                <div className="flex items-center gap-2">
                  <Cpu className="w-3.5 h-3.5 text-ag-indigo" />
                  <span className="text-xs font-semibold text-ag-primary">Today Context</span>
                </div>
                <div className="space-y-1.5 text-xs">
                  <div className="flex items-center justify-between p-2 rounded-lg bg-ag-canvas border border-ag-border">
                    <span className="flex items-center gap-1.5 text-ag-secondary">
                      <GitCommit className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Git ({preview.git.branch})</span>
                    </span>
                    <span className="font-mono text-ag-primary tabular-nums">
                      {preview.git.commit_count} commits
                    </span>
                  </div>
                  <div className="flex items-center justify-between p-2 rounded-lg bg-ag-canvas border border-ag-border">
                    <span className="flex items-center gap-1.5 text-ag-secondary">
                      <Clock className="w-3.5 h-3.5 text-ag-cyan" />
                      <span>Snapshots</span>
                    </span>
                    <span className="font-mono text-ag-primary tabular-nums">
                      {preview.memory.snapshot_count} frames
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Quick Macros */}
            {macros.length > 0 && (
              <div className="p-3.5 rounded-xl bg-ag-panel border border-ag-border space-y-2">
                <div className="flex items-center gap-2">
                  <Zap className="w-3.5 h-3.5 text-ag-accent" />
                  <span className="text-xs font-semibold text-ag-primary">Quick Macros</span>
                </div>
                <div className="space-y-1.5">
                  {macros.map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-ag-canvas border border-ag-border hover:border-ag-accent/35 transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="text-[11px] font-medium text-ag-primary truncate">
                          {m.name}
                        </div>
                        <div className="text-[10px] text-ag-muted font-mono">
                          {m.steps?.length || 0} steps
                        </div>
                      </div>
                      <button
                        onClick={() => handleRunMacro(m.id, m.name)}
                        disabled={runningMacroId === m.id || !m.steps?.length}
                        className="px-2 py-1 rounded-md bg-ag-elevated hover:bg-ag-accent text-ag-secondary hover:text-white border border-ag-border text-[10px] font-medium transition-colors disabled:opacity-40"
                      >
                        {runningMacroId === m.id ? "..." : "Run"}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </aside>
  );
}
