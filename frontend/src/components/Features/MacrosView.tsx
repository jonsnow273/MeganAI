import { useState, useEffect, useCallback, type ReactNode } from "react";
import {
  Zap,
  Play,
  Plus,
  RefreshCw,
  Check,
  AlertCircle,
  Trash2,
  Terminal,
  Globe,
  Keyboard,
  Clock,
  Folder,
  Command,
  MousePointer,
  Bot,
  Clipboard,
  Search,
  X,
  PanelLeftOpen,
  PanelRightOpen,
  PanelRightClose,
} from "lucide-react";
import type { Macro, MacroStep, MacroRunResult } from "../../types/macro";

const API = "http://localhost:8000";

interface MacrosViewProps {
  isDark?: boolean;
  zoomControl?: ReactNode;
  inspectorOpen?: boolean;
  onToggleInspector?: () => void;
  onOpenMobileMenu?: () => void;
}

const ACTION_OPTIONS = [
  { value: "ai_prompt", label: "Ask Megan AI (LLM Step)", placeholder: "e.g. Summarize: {prev_output}" },
  { value: "shell_command", label: "Run Command (git, python, npm...)", placeholder: "e.g. git status -s" },
  { value: "file_op", label: "File / Folder Operation", placeholder: "e.g. C:\\Users\\Admin\\Desktop" },
  { value: "app_launch", label: "Launch Application", placeholder: "e.g. code, chrome, notepad" },
  { value: "close_app", label: "Close Application", placeholder: "e.g. notepad" },
  { value: "open_url", label: "Open Website URL", placeholder: "https://github.com/..." },
  { value: "web_search", label: "Web Search", placeholder: "e.g. fastapi websocket docs" },
  { value: "hotkey", label: "Press Keyboard Shortcut", placeholder: "e.g. ctrl+s, win+d" },
  { value: "type_text", label: "Type Text", placeholder: "Text to type cleanly" },
  { value: "click", label: "Mouse Click (X, Y)", placeholder: "Button: left or right" },
  { value: "clipboard_set", label: "Copy Text to Clipboard", placeholder: "Text or {prev_output}" },
  { value: "delay", label: "Wait / Delay (Seconds)", placeholder: "e.g. 1.5" },
] as const;

function getStepIcon(actionType: string) {
  switch (actionType) {
    case "ai_prompt":
      return <Bot className="w-3.5 h-3.5 text-[#38bdf8]" />;
    case "shell_command":
      return <Terminal className="w-3.5 h-3.5 text-emerald-400" />;
    case "file_op":
      return <Folder className="w-3.5 h-3.5 text-amber-400" />;
    case "app_launch":
    case "close_app":
      return <Zap className="w-3.5 h-3.5 text-[#7dd3fc]" />;
    case "open_url":
      return <Globe className="w-3.5 h-3.5 text-[#38bdf8]" />;
    case "web_search":
      return <Search className="w-3.5 h-3.5 text-[#38bdf8]" />;
    case "hotkey":
      return <Command className="w-3.5 h-3.5 text-[#7dd3fc]" />;
    case "type_text":
      return <Keyboard className="w-3.5 h-3.5 text-amber-400" />;
    case "click":
      return <MousePointer className="w-3.5 h-3.5 text-[#7dd3fc]" />;
    case "clipboard_set":
      return <Clipboard className="w-3.5 h-3.5 text-emerald-400" />;
    case "delay":
      return <Clock className="w-3.5 h-3.5 text-[#9aa2b1]" />;
    default:
      return <Command className="w-3.5 h-3.5 text-[#9aa2b1]" />;
  }
}

/**
 * Full-featured Workflow Macros workspace embedded inside Megan's Obsidian/Light inset layout.
 * Supports natural-language AI workflow drafting, 12 multi-domain step types, {prev_output}
 * chaining, dry-run simulation, and per-step execution output inspection.
 */
export function MacrosView({
  isDark = true,
  zoomControl,
  inspectorOpen = false,
  onToggleInspector,
  onOpenMobileMenu,
}: MacrosViewProps) {
  const [macros, setMacros] = useState<Macro[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [filterText, setFilterText] = useState("");
  const [loading, setLoading] = useState(false);

  const [dryRun, setDryRun] = useState(false);
  const [running, setRunning] = useState(false);
  const [runResult, setRunResult] = useState<MacroRunResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Create / AI Draft workflow state
  const [createMode, setCreateMode] = useState<"none" | "ai" | "blank">("none");
  const [draftGoal, setDraftGoal] = useState("");
  const [draftName, setDraftName] = useState("");
  const [drafting, setDrafting] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");

  // Inline Step Builder state
  const [showAddStep, setShowAddStep] = useState(false);
  const [actionType, setActionType] = useState<string>("ai_prompt");
  const [paramPrimary, setParamPrimary] = useState("");
  const [fileAction, setFileAction] = useState("open");
  const [fileContent, setFileContent] = useState("");
  const [clickX, setClickX] = useState("");
  const [clickY, setClickY] = useState("");
  const [clickButton, setClickButton] = useState("left");
  const [stepDesc, setStepDesc] = useState("");
  const [stepDelay, setStepDelay] = useState("0.3");

  const fetchMacros = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API}/api/macros`);
      if (res.ok) {
        const data: Macro[] = await res.json();
        setMacros(data);
        setSelectedId((prev) => {
          if (data.length === 0) return null;
          if (prev && data.some((m) => m.id === prev)) return prev;
          return data[0].id;
        });
      }
    } catch {
      // ignore network error
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchMacros();
  }, [fetchMacros]);

  const selectedMacro = macros.find((m) => m.id === selectedId) || null;
  const visibleMacros = macros.filter((m) => {
    const q = filterText.trim().toLowerCase();
    if (!q) return true;
    return (
      m.name.toLowerCase().includes(q) ||
      (m.description || "").toLowerCase().includes(q)
    );
  });

  const handleRunMacro = async (macroId: string, overrideDry?: boolean) => {
    const isDry = overrideDry !== undefined ? overrideDry : dryRun;
    setSelectedId(macroId);
    setRunning(true);
    setRunResult(null);
    setError(null);
    try {
      const res = await fetch(`${API}/api/macros/${macroId}/run?dry_run=${isDry}`, {
        method: "POST",
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.detail || `HTTP ${res.status}`);
      }
      const data: MacroRunResult = await res.json();
      setRunResult(data);
      void fetchMacros();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to execute workflow");
    } finally {
      setRunning(false);
    }
  };

  const handleDeleteMacro = async (macroId: string) => {
    setError(null);
    try {
      const res = await fetch(`${API}/api/macros/${macroId}`, { method: "DELETE" });
      if (res.ok) {
        const next = macros.filter((m) => m.id !== macroId);
        setMacros(next);
        setSelectedId(next.length > 0 ? next[0].id : null);
        setRunResult(null);
      }
    } catch {
      setError("Failed to delete macro");
    }
  };

  const handleDraftWithAi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftGoal.trim()) return;
    setDrafting(true);
    setError(null);
    try {
      const res = await fetch(`${API}/api/macros/draft`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          goal: draftGoal.trim(),
          name: draftName.trim() || null,
        }),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.detail || `HTTP ${res.status}`);
      }
      const created: Macro = await res.json();
      setMacros((prev) => [...prev, created]);
      setSelectedId(created.id);
      setCreateMode("none");
      setDraftGoal("");
      setDraftName("");
      setRunResult(null);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to draft workflow");
    } finally {
      setDrafting(false);
    }
  };

  const handleCreateBlank = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setError(null);
    try {
      const res = await fetch(`${API}/api/macros`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newName.trim(),
          description: newDesc.trim(),
          safe_mode: true,
          steps: [],
        }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const created: Macro = await res.json();
      setMacros((prev) => [...prev, created]);
      setSelectedId(created.id);
      setCreateMode("none");
      setNewName("");
      setNewDesc("");
      setShowAddStep(true);
      setRunResult(null);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to create workflow");
    }
  };

  const handleAddStep = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMacro) return;

    let params: Record<string, unknown> = {};
    if (actionType === "app_launch" || actionType === "close_app") {
      params = { app_name: paramPrimary.trim() };
    } else if (actionType === "open_url") {
      params = { url: paramPrimary.trim() };
    } else if (actionType === "web_search") {
      params = { query: paramPrimary.trim() };
    } else if (actionType === "file_op") {
      params = {
        action: fileAction,
        path: paramPrimary.trim(),
        ...(fileAction === "create_file" ? { content: fileContent } : {}),
      };
    } else if (actionType === "hotkey") {
      params = { combo: paramPrimary.trim() };
    } else if (actionType === "type_text" || actionType === "clipboard_set") {
      params = { text: paramPrimary };
    } else if (actionType === "click") {
      params = {
        button: clickButton,
        ...(clickX.trim() ? { x: Number(clickX) } : {}),
        ...(clickY.trim() ? { y: Number(clickY) } : {}),
      };
    } else if (actionType === "shell_command") {
      params = { command: paramPrimary.trim() };
    } else if (actionType === "ai_prompt") {
      params = { prompt: paramPrimary.trim() };
    } else if (actionType === "delay") {
      params = { seconds: Math.max(0.1, parseFloat(paramPrimary) || 1.0) };
    }

    const newStep: MacroStep = {
      action_type: actionType,
      params,
      delay_before: Math.max(0, parseFloat(stepDelay) || 0),
      description:
        stepDesc.trim() ||
        (actionType === "click"
          ? `Click ${clickButton}${clickX && clickY ? ` at (${clickX}, ${clickY})` : ""}`
          : `${actionType}: ${paramPrimary.trim().slice(0, 60)}`),
    };

    try {
      const res = await fetch(`${API}/api/macros/${selectedMacro.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ steps: [...selectedMacro.steps, newStep] }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const updated: Macro = await res.json();
      setMacros((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
      setShowAddStep(false);
      setParamPrimary("");
      setFileContent("");
      setClickX("");
      setClickY("");
      setStepDesc("");
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to add step");
    }
  };

  const handleDeleteStep = async (stepIdx: number) => {
    if (!selectedMacro) return;
    const nextSteps = selectedMacro.steps.filter((_, i) => i !== stepIdx);
    try {
      const res = await fetch(`${API}/api/macros/${selectedMacro.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ steps: nextSteps }),
      });
      if (res.ok) {
        const updated: Macro = await res.json();
        setMacros((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
      }
    } catch {
      setError("Failed to remove step");
    }
  };

  // Strict Megan Obsidian / Light palette
  const bgCanvas = isDark ? "bg-[#171717]" : "bg-[#d4cfc9]";
  const bgRow = isDark ? "bg-[#1c1c1c]" : "bg-[#dcd7d1]";
  const bgRowHover = isDark ? "hover:bg-[#232323]" : "hover:bg-[#e4dfd9]";
  const bgAction = isDark ? "bg-[#212121]" : "bg-[#c8c2bc]";
  const bgActionHover = isDark ? "hover:bg-[#282828]" : "hover:bg-[#beb8b1]";
  const borderCol = isDark ? "border-[#c2bcb6]/15" : "border-[#0f0f0f]/20";
  const textMain = isDark ? "text-[#c2bcb6]" : "text-[#0f0f0f]";
  const textMuted = isDark ? "text-[#c2bcb6]/60" : "text-[#0f0f0f]/65";
  const textSubtle = isDark ? "text-[#c2bcb6]/45" : "text-[#0f0f0f]/50";

  const activeMeta = ACTION_OPTIONS.find((opt) => opt.value === actionType) || ACTION_OPTIONS[0];

  return (
    <div className={`relative flex flex-col flex-1 min-h-0 overflow-hidden ${bgCanvas} transition-colors`}>
      {/* Compact Top Header Strip */}
      <div className={`h-9 flex items-center justify-between px-3 border-b ${borderCol} flex-shrink-0 gap-2`}>
        <div className="flex items-center gap-2 min-w-0">
          {onOpenMobileMenu && (
            <button
              type="button"
              onClick={onOpenMobileMenu}
              className={`md:hidden w-6 h-6 rounded-[3px] ${bgRow} border ${borderCol} flex items-center justify-center ${textMain}`}
              aria-label="Open menu"
            >
              <PanelLeftOpen className="w-3.5 h-3.5" />
            </button>
          )}
          <span className={`text-[12px] font-medium ${textMain}`}>Macros</span>
          <span
            className={`px-1.5 py-0.5 rounded-[3px] border ${borderCol} ${bgRow} text-[10px] font-mono ${textMuted} tabular-nums`}
          >
            {macros.length}
          </span>
        </div>

        <div className="flex items-center gap-1.5 flex-shrink-0">
          <button
            type="button"
            onClick={() => setCreateMode((prev) => (prev === "ai" ? "none" : "ai"))}
            className="h-6 px-2.5 rounded-[3px] bg-[#1e3c73] hover:bg-[#274b8e] border border-[#38bdf8]/40 text-[#f0f3f8] text-[10.5px] font-medium flex items-center gap-1 transition-colors"
          >
            <span>AI Draft</span>
          </button>

          <button
            type="button"
            onClick={() => setCreateMode((prev) => (prev === "blank" ? "none" : "blank"))}
            className={`h-6 px-2 rounded-[3px] border ${borderCol} ${bgRow} ${bgActionHover} text-[10.5px] font-medium ${textMain} flex items-center gap-1`}
          >
            <Plus className="w-3 h-3" />
            <span>New</span>
          </button>

          <button
            type="button"
            onClick={() => void fetchMacros()}
            disabled={loading}
            className={`w-6 h-6 rounded-[3px] border ${borderCol} ${bgRow} ${bgActionHover} ${textMuted} flex items-center justify-center`}
            title="Refresh workflows"
          >
            <RefreshCw className={`w-3 h-3 ${loading ? "animate-spin text-[#38bdf8]" : ""}`} />
          </button>

          {zoomControl}

          {onToggleInspector && (
            <button
              type="button"
              onClick={onToggleInspector}
              className={`hidden lg:flex items-center gap-1.5 h-6 px-2 rounded-[3px] border text-[10.5px] font-medium transition-colors ${
                inspectorOpen
                  ? "bg-[#1e3c73] border-[#c2bcb6]/30 text-[#c2bcb6]"
                  : `${bgRow} ${borderCol} ${textMain} hover:border-[#1e3c73]`
              }`}
              title="Toggle Workspace Inspector (Ctrl+.)"
            >
              {inspectorOpen ? (
                <PanelRightClose className="w-3 h-3" />
              ) : (
                <PanelRightOpen className="w-3 h-3" />
              )}
              <span>Inspector</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        {/* Left Workflows Column */}
        <div
          className={`w-full lg:w-72 border-b lg:border-b-0 lg:border-r ${borderCol} p-3 flex flex-col gap-2.5 overflow-hidden flex-shrink-0`}
        >
          {/* Search filter */}
          <div className="relative flex-shrink-0">
            <Search className={`w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 ${textSubtle}`} />
            <input
              type="text"
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              placeholder="Filter workflows..."
              className={`w-full h-7 pl-8 pr-7 rounded-[4px] border ${borderCol} ${bgRow} text-[11.5px] ${textMain} placeholder:opacity-50 focus:outline-none focus:border-[#1e3c73]`}
            />
            {filterText && (
              <button
                type="button"
                onClick={() => setFilterText("")}
                className={`absolute right-2 top-1/2 -translate-y-1/2 ${textSubtle}`}
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          {/* Inline AI Workflow Draft or Blank Create Card */}
          {createMode === "ai" && (
            <form
              onSubmit={handleDraftWithAi}
              className={`p-2.5 rounded-[5px] border border-[#1e3c73] ${bgRow} space-y-2 flex-shrink-0`}
            >
              <div className="flex items-center justify-between">
                <span className={`text-[11px] font-semibold ${textMain}`}>
                  Build Anything with Megan
                </span>
                <button type="button" onClick={() => setCreateMode("none")} className={textSubtle}>
                  <X className="w-3 h-3" />
                </button>
              </div>
              <input
                type="text"
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                placeholder="Name (optional)"
                className={`w-full h-7 px-2 rounded-[4px] border ${borderCol} ${bgCanvas} text-[11px] ${textMain}`}
              />
              <textarea
                value={draftGoal}
                onChange={(e) => setDraftGoal(e.target.value)}
                rows={3}
                placeholder="Describe any workflow (files, shell scripts, AI summary, web, clipboard, apps, hotkeys)..."
                className={`w-full px-2 py-1.5 rounded-[4px] border ${borderCol} ${bgCanvas} text-[11px] ${textMain} resize-none`}
              />
              <button
                type="submit"
                disabled={drafting || !draftGoal.trim()}
                className="w-full h-7 rounded-[4px] bg-[#1e3c73] hover:bg-[#274b8e] text-[#f0f3f8] text-[11px] font-medium disabled:opacity-45"
              >
                {drafting ? "Generating Steps..." : "Draft Workflow"}
              </button>
            </form>
          )}

          {createMode === "blank" && (
            <form
              onSubmit={handleCreateBlank}
              className={`p-2.5 rounded-[5px] border border-[#1e3c73] ${bgRow} space-y-2 flex-shrink-0`}
            >
              <div className="flex items-center justify-between">
                <span className={`text-[11px] font-semibold ${textMain}`}>New Workflow</span>
                <button type="button" onClick={() => setCreateMode("none")} className={textSubtle}>
                  <X className="w-3 h-3" />
                </button>
              </div>
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Workflow name"
                className={`w-full h-7 px-2 rounded-[4px] border ${borderCol} ${bgCanvas} text-[11px] ${textMain}`}
              />
              <input
                type="text"
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder="Short description"
                className={`w-full h-7 px-2 rounded-[4px] border ${borderCol} ${bgCanvas} text-[11px] ${textMain}`}
              />
              <button
                type="submit"
                disabled={!newName.trim()}
                className="w-full h-7 rounded-[4px] bg-[#1e3c73] hover:bg-[#274b8e] text-[#f0f3f8] text-[11px] font-medium disabled:opacity-45"
              >
                Create
              </button>
            </form>
          )}

          {/* Workflows List */}
          <div className="flex-1 overflow-y-auto space-y-1.5 pr-0.5">
            {visibleMacros.length === 0 ? (
              <div className={`p-4 rounded-[5px] border ${borderCol} ${bgRow} text-center text-[11px] ${textMuted}`}>
                No workflows found.
              </div>
            ) : (
              visibleMacros.map((m) => {
                const isSelected = m.id === selectedId;
                return (
                  <div
                    key={m.id}
                    onClick={() => {
                      setSelectedId(m.id);
                      setRunResult(null);
                      setError(null);
                    }}
                    className={`p-2.5 rounded-[4px] border cursor-pointer transition-colors space-y-1 ${
                      isSelected
                        ? `border-[#1e3c73] ${isDark ? "bg-[#1c1c1c]" : "bg-[#e3ded8]"}`
                        : `${borderCol} ${bgRow} ${bgRowHover}`
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className={`text-[12px] font-medium ${textMain} truncate`}>
                        {m.name}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded-[3px] border ${borderCol} ${bgAction} text-[9.5px] font-mono ${textMuted} flex-shrink-0`}
                      >
                        {m.steps.length} steps
                      </span>
                    </div>
                    {m.description && (
                      <p className={`text-[10.5px] ${textMuted} truncate`}>{m.description}</p>
                    )}
                    <div className={`flex items-center justify-between text-[10px] font-mono ${textSubtle} pt-0.5`}>
                      <span>Runs: {m.run_count}</span>
                      <span>{m.last_run ? m.last_run.slice(0, 10) : "Never"}</span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right Sequence & Output Area */}
        <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
          {!selectedMacro ? (
            <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
              <Zap className="w-6 h-6 text-[#38bdf8] mb-2" />
              <p className={`text-[13px] font-semibold ${textMain}`}>No workflow selected</p>
              <p className={`text-[11.5px] ${textMuted} mt-1`}>
                Use AI Draft or New to automate apps, files, shell tasks, web, AI prompts, and input actions.
              </p>
            </div>
          ) : (
            <>
              {/* Macro Toolbar */}
              <div className={`px-4 py-2.5 border-b ${borderCol} flex flex-wrap items-center justify-between gap-2 flex-shrink-0`}>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className={`text-[14px] font-semibold ${textMain} truncate`}>
                      {selectedMacro.name}
                    </h2>
                    <span className={`text-[10px] font-mono ${textSubtle}`}>[{selectedMacro.id}]</span>
                  </div>
                  <p className={`text-[11px] ${textMuted} truncate`}>
                    {selectedMacro.description || "Automate multi-step actions across desktop, web, files, commands, and AI."}
                  </p>
                </div>

                <div className="flex items-center gap-2 flex-shrink-0">
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={dryRun}
                    onClick={() => setDryRun((prev) => !prev)}
                    className={`flex items-center gap-1.5 text-[11px] ${textMuted} cursor-pointer select-none`}
                  >
                    <span
                      className={`w-3.5 h-3.5 rounded-[3px] border flex items-center justify-center transition-colors ${
                        dryRun
                          ? "bg-[#1e3c73] border-[#38bdf8]/40 text-[#f0f3f8]"
                          : `${bgRow} ${borderCol}`
                      }`}
                    >
                      {dryRun && <Check className="w-2.5 h-2.5" />}
                    </span>
                    <span>Dry Run</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleRunMacro(selectedMacro.id)}
                    disabled={running || selectedMacro.steps.length === 0}
                    className="h-7 px-3 rounded-[4px] bg-[#1e3c73] hover:bg-[#274b8e] border border-[#38bdf8]/40 text-[#f0f3f8] text-[11px] font-medium flex items-center gap-1.5 disabled:opacity-40"
                  >
                    <Play className={`w-3 h-3 fill-current ${running ? "animate-spin" : ""}`} />
                    <span>{running ? "Running..." : dryRun ? "Simulate" : "Run Workflow"}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleDeleteMacro(selectedMacro.id)}
                    className={`w-7 h-7 rounded-[4px] border ${borderCol} ${bgRow} ${bgActionHover} ${textMuted} hover:text-red-400 flex items-center justify-center`}
                    title="Delete workflow"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Error / Execution Results */}
              {error && (
                <div className="mx-4 mt-3 px-3 py-2 rounded-[4px] bg-red-500/10 border border-red-500/30 text-red-400 text-[11.5px] flex items-center justify-between gap-2">
                  <span>{error}</span>
                  <button type="button" onClick={() => setError(null)}>
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {runResult && (
                <div
                  className={`mx-4 mt-3 rounded-[5px] border p-3 space-y-2 text-[11.5px] flex-shrink-0 ${
                    runResult.success
                      ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400"
                      : "bg-red-500/10 border-red-500/30 text-red-400"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 font-medium">
                      {runResult.success ? <Check className="w-3.5 h-3.5" /> : <AlertCircle className="w-3.5 h-3.5" />}
                      <span>
                        {runResult.success ? "Completed" : "Failed"} · {runResult.steps_executed}/
                        {runResult.steps_total} steps in {runResult.duration_seconds}s
                        {runResult.dry_run ? " (Simulated)" : ""}
                      </span>
                    </div>
                    <button type="button" onClick={() => setRunResult(null)} className="opacity-75 hover:opacity-100">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="max-h-40 overflow-y-auto space-y-1.5 pr-1">
                    {runResult.step_results.map((sr, i) => (
                      <div
                        key={sr.step_id || i}
                        className={`px-2.5 py-1.5 rounded-[4px] border ${borderCol} ${bgCanvas} ${textMain} space-y-1`}
                      >
                        <div className="flex items-center justify-between gap-2 text-[10.5px] font-mono">
                          <span>
                            {i + 1}. {sr.action_type}
                          </span>
                          <span className={sr.success ? "text-emerald-400" : "text-red-400"}>
                            {sr.message || (sr.success ? "OK" : "Failed")}
                          </span>
                        </div>
                        {sr.output && (
                          <pre className={`text-[10.5px] font-mono ${textMuted} whitespace-pre-wrap leading-relaxed`}>
                            {sr.output}
                          </pre>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Steps Sequence List + Add Step Builder */}
              <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className={`text-[10px] font-mono uppercase tracking-wider ${textSubtle}`}>
                    Steps ({selectedMacro.steps.length}) · Supports &#123;prev_output&#125; chaining
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowAddStep((prev) => !prev)}
                    className={`h-7 px-2.5 rounded-[4px] border ${borderCol} ${bgRow} ${bgActionHover} text-[11px] font-medium ${textMain} flex items-center gap-1`}
                  >
                    <Plus className="w-3 h-3 text-[#38bdf8]" />
                    <span>{showAddStep ? "Cancel" : "Add Step"}</span>
                  </button>
                </div>

                {showAddStep && (
                  <form
                    onSubmit={handleAddStep}
                    className={`p-3.5 rounded-[5px] border border-[#1e3c73] ${bgRow} space-y-2.5`}
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className={`block text-[10px] font-mono uppercase ${textSubtle} mb-1`}>
                          Action Type
                        </label>
                        <select
                          value={actionType}
                          onChange={(e) => {
                            setActionType(e.target.value);
                            setParamPrimary("");
                          }}
                          className={`w-full h-8 px-2 rounded-[4px] border ${borderCol} ${bgCanvas} text-[11.5px] ${textMain}`}
                        >
                          {ACTION_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      {actionType === "file_op" ? (
                        <div>
                          <label className={`block text-[10px] font-mono uppercase ${textSubtle} mb-1`}>
                            File Action
                          </label>
                          <select
                            value={fileAction}
                            onChange={(e) => setFileAction(e.target.value)}
                            className={`w-full h-8 px-2 rounded-[4px] border ${borderCol} ${bgCanvas} text-[11.5px] ${textMain}`}
                          >
                            <option value="open">Open File / Folder</option>
                            <option value="read">Read File Text</option>
                            <option value="list">List Directory</option>
                            <option value="search">Search Files</option>
                            <option value="create_file">Create File</option>
                            <option value="create_folder">Create Folder</option>
                          </select>
                        </div>
                      ) : actionType === "click" ? (
                        <div className="grid grid-cols-3 gap-1.5">
                          <div>
                            <label className={`block text-[10px] font-mono uppercase ${textSubtle} mb-1`}>X</label>
                            <input
                              type="number"
                              value={clickX}
                              onChange={(e) => setClickX(e.target.value)}
                              placeholder="Auto"
                              className={`w-full h-8 px-2 rounded-[4px] border ${borderCol} ${bgCanvas} text-[11.5px] ${textMain}`}
                            />
                          </div>
                          <div>
                            <label className={`block text-[10px] font-mono uppercase ${textSubtle} mb-1`}>Y</label>
                            <input
                              type="number"
                              value={clickY}
                              onChange={(e) => setClickY(e.target.value)}
                              placeholder="Auto"
                              className={`w-full h-8 px-2 rounded-[4px] border ${borderCol} ${bgCanvas} text-[11.5px] ${textMain}`}
                            />
                          </div>
                          <div>
                            <label className={`block text-[10px] font-mono uppercase ${textSubtle} mb-1`}>Button</label>
                            <select
                              value={clickButton}
                              onChange={(e) => setClickButton(e.target.value)}
                              className={`w-full h-8 px-1.5 rounded-[4px] border ${borderCol} ${bgCanvas} text-[11.5px] ${textMain}`}
                            >
                              <option value="left">left</option>
                              <option value="right">right</option>
                            </select>
                          </div>
                        </div>
                      ) : (
                        <div>
                          <label className={`block text-[10px] font-mono uppercase ${textSubtle} mb-1`}>
                            Target / Input
                          </label>
                          <input
                            type="text"
                            value={paramPrimary}
                            onChange={(e) => setParamPrimary(e.target.value)}
                            placeholder={activeMeta.placeholder}
                            className={`w-full h-8 px-2.5 rounded-[4px] border ${borderCol} ${bgCanvas} text-[11.5px] ${textMain}`}
                          />
                        </div>
                      )}
                    </div>

                    {actionType === "file_op" && (
                      <div className="space-y-2">
                        <input
                          type="text"
                          value={paramPrimary}
                          onChange={(e) => setParamPrimary(e.target.value)}
                          placeholder={activeMeta.placeholder}
                          className={`w-full h-8 px-2.5 rounded-[4px] border ${borderCol} ${bgCanvas} text-[11.5px] ${textMain}`}
                        />
                        {fileAction === "create_file" && (
                          <textarea
                            value={fileContent}
                            onChange={(e) => setFileContent(e.target.value)}
                            rows={2}
                            placeholder="Initial file content (optional, supports {prev_output})..."
                            className={`w-full px-2.5 py-1.5 rounded-[4px] border ${borderCol} ${bgCanvas} text-[11.5px] ${textMain} resize-none`}
                          />
                        )}
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <input
                        type="text"
                        value={stepDesc}
                        onChange={(e) => setStepDesc(e.target.value)}
                        placeholder="Step label (optional)"
                        className={`sm:col-span-2 h-8 px-2.5 rounded-[4px] border ${borderCol} ${bgCanvas} text-[11.5px] ${textMain}`}
                      />
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        value={stepDelay}
                        onChange={(e) => setStepDelay(e.target.value)}
                        placeholder="Delay (s)"
                        className={`h-8 px-2.5 rounded-[4px] border ${borderCol} ${bgCanvas} text-[11.5px] font-mono ${textMain}`}
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={actionType !== "click" && !paramPrimary.trim()}
                      className="h-8 px-4 rounded-[4px] bg-[#1e3c73] hover:bg-[#274b8e] text-[#f0f3f8] text-[11.5px] font-medium disabled:opacity-45"
                    >
                      Save Step
                    </button>
                  </form>
                )}

                {selectedMacro.steps.length === 0 ? (
                  <div className={`p-6 rounded-[5px] border border-dashed ${borderCol} ${bgRow} text-center text-[11.5px] ${textMuted}`}>
                    No steps added yet. Click Add Step to build any automated workflow.
                  </div>
                ) : (
                  selectedMacro.steps.map((step, idx) => (
                    <div
                      key={step.step_id || idx}
                      className={`p-3 rounded-[4px] border ${borderCol} ${bgRow} flex items-center justify-between gap-3 group`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-5 h-5 rounded-[3px] border ${borderCol} ${bgAction} text-[10.5px] font-mono ${textMuted} flex items-center justify-center flex-shrink-0`}
                        >
                          {idx + 1}
                        </span>
                        <div className={`p-1.5 rounded-[3px] border ${borderCol} ${bgCanvas} flex-shrink-0`}>
                          {getStepIcon(step.action_type)}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className={`font-mono text-[11px] font-semibold ${textMain}`}>
                              {step.action_type}
                            </span>
                            {step.delay_before > 0 && (
                              <span className={`text-[10px] font-mono ${textSubtle}`}>
                                +{step.delay_before}s
                              </span>
                            )}
                          </div>
                          <p className={`text-[11px] ${textMuted} truncate`}>
                            {step.description || JSON.stringify(step.params)}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => void handleDeleteStep(idx)}
                        className={`opacity-60 group-hover:opacity-100 p-1 rounded-[3px] ${textSubtle} hover:text-red-400`}
                        title="Remove step"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
