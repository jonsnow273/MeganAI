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
  isDark?: boolean;
}

/**
 * Right-hand Workspace Inspector inset sheet aligned with Megan's Obsidian / Light palette.
 */
export function WorkspaceInspector({
  isOpen,
  onClose,
  defaultTab = "telemetry",
  isDark = true,
}: Props) {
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
      void fetchTelemetry();
    }
  }, [isOpen, fetchTelemetry]);

  useEffect(() => {
    if (!isOpen || !focus?.active) return;
    const timer = setInterval(() => void fetchTelemetry(), 5000);
    return () => clearInterval(timer);
  }, [isOpen, focus?.active, fetchTelemetry]);

  const showToast = (msg: string) => {
    setStatusBanner(msg);
    window.setTimeout(() => setStatusBanner(null), 3500);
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
        const data = await res.json().catch(() => null);
        showToast(data?.success === false ? `"${name}" reported errors.` : `Ran "${name}"`);
        void fetchTelemetry();
      } else {
        showToast("Macro execution failed.");
      }
    } catch {
      showToast("Macro execution failed.");
    } finally {
      setRunningMacroId(null);
    }
  };

  if (!isOpen) return null;

  // Strict Megan Obsidian / Light palette tokens
  const outerBg = isDark ? "bg-[#0f0f0f]" : "bg-[#c2bcb6]";
  const bgCanvas = isDark ? "bg-[#171717]" : "bg-[#d4cfc9]";
  const bgRow = isDark ? "bg-[#1c1c1c]" : "bg-[#dcd7d1]";
  const bgRowHover = isDark ? "hover:bg-[#232323]" : "hover:bg-[#e4dfd9]";
  const bgAction = isDark ? "bg-[#212121]" : "bg-[#c8c2bc]";
  const bgActionHover = isDark ? "hover:bg-[#282828]" : "hover:bg-[#beb8b1]";
  const borderCol = isDark ? "border-[#c2bcb6]/15" : "border-[#0f0f0f]/20";
  const divideCol = isDark ? "divide-[#c2bcb6]/10" : "divide-[#0f0f0f]/15";
  const textMain = isDark ? "text-[#c2bcb6]" : "text-[#0f0f0f]";
  const textMuted = isDark ? "text-[#c2bcb6]/60" : "text-[#0f0f0f]/65";
  const textSubtle = isDark ? "text-[#c2bcb6]/45" : "text-[#0f0f0f]/50";
  const accentText = isDark ? "text-[#38bdf8]" : "text-[#1e3c73]";
  const okText = isDark ? "text-emerald-400" : "text-emerald-800";
  const warnText = isDark ? "text-amber-400" : "text-amber-800";
  const errText = isDark ? "text-red-400" : "text-red-700";

  const isHealthy = health?.status === "healthy";

  return (
    <div
      className={`fixed inset-y-0 right-0 z-40 lg:static lg:z-auto flex p-1.5 pl-0 ${outerBg} flex-shrink-0 transition-colors`}
    >
      <aside
        className={`w-72 xl:w-[308px] flex flex-col ${bgCanvas} border ${borderCol} rounded-[5px] shadow-sm overflow-hidden animate-fade-in`}
      >
        {/* Compact Header Strip matching Megan Inset Views */}
        <div
          className={`h-9 flex items-center justify-between px-2.5 border-b ${borderCol} flex-shrink-0 gap-2`}
        >
          <div className={`flex items-center p-0.5 rounded-[4px] border ${borderCol} ${bgRow} gap-0.5`}>
            <button
              type="button"
              onClick={() => setTab("telemetry")}
              className={`flex items-center gap-1 px-2 py-0.5 rounded-[3px] text-[10.5px] font-medium transition-colors ${
                tab === "telemetry" ? "bg-[#1e3c73] text-[#f0f3f8]" : `${textMuted} hover:opacity-90`
              }`}
            >
              <Activity className="w-3 h-3" />
              <span>Workspace</span>
            </button>
            <button
              type="button"
              onClick={() => setTab("copilot")}
              className={`flex items-center gap-1 px-2 py-0.5 rounded-[3px] text-[10.5px] font-medium transition-colors ${
                tab === "copilot" ? "bg-[#1e3c73] text-[#f0f3f8]" : `${textMuted} hover:opacity-90`
              }`}
            >
              <Monitor className="w-3 h-3" />
              <span>Copilot</span>
            </button>
          </div>

          <div className="flex items-center gap-1">
            {tab === "telemetry" && (
              <button
                type="button"
                onClick={() => void fetchTelemetry()}
                disabled={loading}
                className={`w-6 h-6 rounded-[3px] border ${borderCol} ${bgRow} ${bgActionHover} flex items-center justify-center ${textMuted} transition-colors`}
                title="Refresh workspace telemetry"
                aria-label="Refresh workspace telemetry"
              >
                <RefreshCw className={`w-3 h-3 ${loading ? "animate-spin text-[#38bdf8]" : ""}`} />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className={`w-6 h-6 rounded-[3px] border ${borderCol} ${bgRow} ${bgActionHover} flex items-center justify-center ${textMuted} transition-colors`}
              title="Close Inspector (Ctrl+.)"
              aria-label="Close Inspector"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
          {statusBanner && (
            <div
              className={`px-2.5 py-1.5 rounded-[4px] border border-[#1e3c73] ${bgRow} text-[11px] ${accentText} font-medium animate-fade-in`}
            >
              {statusBanner}
            </div>
          )}

          {tab === "copilot" ? (
            <ScreenCopilotPanel isDark={isDark} />
          ) : (
            <>
              {/* System Runtime Card */}
              <div className={`p-2.5 rounded-[5px] ${bgRow} border ${borderCol} space-y-2`}>
                <div className="flex items-center justify-between">
                  <span className={`text-[10px] font-mono uppercase tracking-wider ${textSubtle}`}>
                    Runtime Status
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 px-1.5 py-0.5 rounded-[3px] text-[10px] font-mono border ${
                      isHealthy
                        ? `bg-emerald-500/10 border-emerald-500/25 ${okText}`
                        : `bg-amber-500/10 border-amber-500/25 ${warnText}`
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        isHealthy ? "bg-emerald-400" : "bg-amber-400"
                      }`}
                    />
                    {isHealthy ? "Online" : "Checking"}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                  <div className={`p-2 rounded-[4px] ${bgCanvas} border ${borderCol}`}>
                    <div className={`text-[10px] ${textMuted}`}>Inference</div>
                    <div className={`font-mono text-[11px] ${textMain} truncate mt-0.5`}>
                      {health?.engine || "gateway"}
                    </div>
                  </div>
                  <div className={`p-2 rounded-[4px] ${bgCanvas} border ${borderCol}`}>
                    <div className={`text-[10px] ${textMuted}`}>Copilot Vision</div>
                    <div className={`font-mono text-[11px] ${textMain} truncate mt-0.5`}>
                      {health?.copilot || "ready"}
                    </div>
                  </div>
                </div>
              </div>

              {/* Focus Coach Card */}
              <div className={`p-2.5 rounded-[5px] ${bgRow} border ${borderCol} space-y-2`}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <Brain className={`w-3.5 h-3.5 ${accentText}`} />
                    <span className={`text-[12px] font-semibold ${textMain}`}>Focus Coach</span>
                  </div>
                  {focus?.active && (
                    <span className={`text-[10px] font-mono ${okText} tabular-nums`}>
                      {focus.productivity_score ?? 100}%
                    </span>
                  )}
                </div>

                {!focus?.active ? (
                  <div className="space-y-1.5">
                    <input
                      type="text"
                      value={focusGoal}
                      onChange={(e) => setFocusGoal(e.target.value)}
                      placeholder="Session goal..."
                      className={`w-full h-7 px-2.5 rounded-[4px] ${bgCanvas} border ${borderCol} focus:border-[#1e3c73] focus:outline-none text-[11.5px] ${textMain} placeholder:opacity-45`}
                    />
                    <button
                      type="button"
                      onClick={() => void handleToggleFocus()}
                      className="w-full h-7 flex items-center justify-center gap-1.5 rounded-[4px] bg-[#1e3c73] hover:bg-[#274b8e] border border-[#38bdf8]/40 text-[#f0f3f8] text-[11px] font-medium transition-colors"
                    >
                      <Play className="w-3 h-3 fill-current text-[#7dd3fc]" />
                      <span>Start 45m Focus Session</span>
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className={`p-2 rounded-[4px] ${bgCanvas} border ${borderCol} text-[11px] space-y-1`}>
                      <div className="flex justify-between gap-2">
                        <span className={textMuted}>Goal</span>
                        <span className={`${textMain} font-medium truncate max-w-[145px]`}>
                          {focus.goal || focusGoal}
                        </span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className={textMuted}>Elapsed</span>
                        <span className={`font-mono ${textMain} tabular-nums`}>
                          {Math.floor((focus.elapsed_seconds || 0) / 60)}m {(focus.elapsed_seconds || 0) % 60}s
                        </span>
                      </div>
                      {focus.current_process && (
                        <div className="flex justify-between gap-2">
                          <span className={textMuted}>Active App</span>
                          <span className={`font-mono ${accentText} truncate max-w-[145px]`}>
                            {focus.current_process}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleRestoreEditor()}
                        className={`flex-1 h-7 flex items-center justify-center gap-1.5 rounded-[4px] ${bgAction} ${bgActionHover} border ${borderCol} text-[11px] font-medium ${textMain} transition-colors`}
                        title="Bring code editor back to foreground"
                      >
                        <RotateCcw className={`w-3 h-3 ${accentText}`} />
                        <span>Restore IDE</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleToggleFocus()}
                        className={`h-7 flex items-center justify-center gap-1 px-2.5 rounded-[4px] bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-[11px] font-medium ${errText} transition-colors`}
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
                <div className={`p-2.5 rounded-[5px] ${bgRow} border ${borderCol} space-y-2`}>
                  <div className="flex items-center gap-1.5">
                    <Cpu className={`w-3.5 h-3.5 ${accentText}`} />
                    <span className={`text-[12px] font-semibold ${textMain}`}>Today Context</span>
                  </div>

                  <div className={`rounded-[4px] overflow-hidden border ${borderCol} ${bgCanvas} divide-y ${divideCol} text-[11.5px]`}>
                    <div className="flex items-center justify-between px-2.5 py-2 gap-2">
                      <span className={`flex items-center gap-1.5 ${textMuted} min-w-0 truncate`}>
                        <GitCommit className={`w-3.5 h-3.5 ${okText} flex-shrink-0`} />
                        <span className="truncate">Git ({preview.git.branch})</span>
                      </span>
                      <span className={`font-mono text-[11px] ${textMain} tabular-nums flex-shrink-0`}>
                        {preview.git.commit_count} commits
                      </span>
                    </div>
                    <div className="flex items-center justify-between px-2.5 py-2 gap-2">
                      <span className={`flex items-center gap-1.5 ${textMuted} min-w-0 truncate`}>
                        <Clock className={`w-3.5 h-3.5 ${accentText} flex-shrink-0`} />
                        <span className="truncate">Snapshots</span>
                      </span>
                      <span className={`font-mono text-[11px] ${textMain} tabular-nums flex-shrink-0`}>
                        {preview.memory.snapshot_count} frames
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* Quick Macros */}
              {macros.length > 0 && (
                <div className={`p-2.5 rounded-[5px] ${bgRow} border ${borderCol} space-y-2`}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <Zap className={`w-3.5 h-3.5 ${accentText}`} />
                      <span className={`text-[12px] font-semibold ${textMain}`}>Quick Macros</span>
                    </div>
                    <span
                      className={`px-1.5 py-0.5 rounded-[3px] border ${borderCol} ${bgCanvas} text-[9.5px] font-mono ${textMuted} tabular-nums`}
                    >
                      {macros.length}
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    {macros.map((m) => (
                      <div
                        key={m.id}
                        className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-[4px] ${bgCanvas} border ${borderCol} ${bgRowHover} transition-colors`}
                      >
                        <div className="min-w-0">
                          <div className={`text-[11.5px] font-medium ${textMain} truncate`}>
                            {m.name}
                          </div>
                          <div className={`text-[10px] ${textSubtle} font-mono`}>
                            {m.steps?.length || 0} steps
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleRunMacro(m.id, m.name)}
                          disabled={runningMacroId === m.id || !m.steps?.length}
                          className={`h-6 px-2.5 rounded-[3px] ${bgAction} hover:bg-[#1e3c73] border ${borderCol} hover:border-[#38bdf8]/40 text-[10.5px] font-medium ${textMain} hover:text-[#f0f3f8] transition-colors disabled:opacity-40 flex-shrink-0`}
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
    </div>
  );
}
