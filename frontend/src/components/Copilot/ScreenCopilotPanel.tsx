import { useState } from "react";
import { Camera, RefreshCw, CheckCircle, AlertTriangle, Monitor } from "lucide-react";

const API = "http://localhost:8000";

interface ScreenCopilotPanelProps {
  isDark?: boolean;
}

const QUICK_PROMPTS = [
  {
    label: "Diagnose Terminal Error",
    prompt:
      "Look at the terminal or error dialog on my screen. Why did it fail and give me the exact command to fix it.",
  },
  {
    label: "Review Code on Screen",
    prompt:
      "Review the code currently visible in my editor. Spot any bugs, syntax issues, or potential optimizations.",
  },
  {
    label: "Explain What I am Looking At",
    prompt:
      "Summarize what application or webpage is active and explain key details.",
  },
];

export function ScreenCopilotPanel({ isDark = true }: ScreenCopilotPanelProps) {
  const [query, setQuery] = useState("");
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState<{
    diagnosis: string;
    query: string;
    dimensions: string;
    preview_thumbnail: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleInspectScreen = async (customPrompt?: string) => {
    setAnalyzing(true);
    setError(null);
    try {
      const promptToSend = customPrompt !== undefined ? customPrompt : query;
      const res = await fetch(`${API}/api/copilot/analyze`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query:
            promptToSend ||
            "Analyze my current screen. What is happening, identify any errors or issues, and provide the exact fix.",
        }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.detail || `HTTP ${res.status}`);
      }

      const data = await res.json();
      setResult(data);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to analyze screen");
    } finally {
      setAnalyzing(false);
    }
  };

  // Megan Obsidian / Light theme tokens
  const bgCanvas = isDark ? "bg-[#171717]" : "bg-[#d4cfc9]";
  const bgRow = isDark ? "bg-[#1c1c1c]" : "bg-[#dcd7d1]";
  const bgRowHover = isDark ? "hover:bg-[#232323]" : "hover:bg-[#e4dfd9]";
  const bgAction = isDark ? "bg-[#212121]" : "bg-[#c8c2bc]";
  const borderCol = isDark ? "border-[#c2bcb6]/15" : "border-[#0f0f0f]/20";
  const textMain = isDark ? "text-[#c2bcb6]" : "text-[#0f0f0f]";
  const hoverTextMain = isDark ? "hover:text-[#c2bcb6]" : "hover:text-[#0f0f0f]";
  const textMuted = isDark ? "text-[#c2bcb6]/60" : "text-[#0f0f0f]/65";
  const textSubtle = isDark ? "text-[#c2bcb6]/45" : "text-[#0f0f0f]/50";
  const accentText = isDark ? "text-[#38bdf8]" : "text-[#1e3c73]";
  const okText = isDark ? "text-emerald-400" : "text-emerald-800";
  const errText = isDark ? "text-red-400" : "text-red-700";

  return (
    <div className="space-y-3">
      {/* Header Summary */}
      <div className={`flex items-center justify-between pb-2.5 border-b ${borderCol}`}>
        <div className="flex items-center gap-2 min-w-0">
          <div className={`p-1.5 rounded-[4px] border ${borderCol} ${bgRow} ${accentText} flex-shrink-0`}>
            <Monitor className="w-3.5 h-3.5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className={`text-[12px] font-semibold ${textMain}`}>Screen Copilot</span>
              <span
                className={`text-[9.5px] px-1.5 py-0.5 rounded-[3px] border ${borderCol} ${bgAction} ${accentText} font-mono`}
              >
                Vision
              </span>
            </div>
            <p className={`text-[10.5px] ${textMuted} truncate`}>Real-time desktop diagnosis</p>
          </div>
        </div>
      </div>

      {/* Main Action Button */}
      <button
        type="button"
        onClick={() => void handleInspectScreen()}
        disabled={analyzing}
        className="w-full h-8 flex items-center justify-center gap-1.5 px-3 rounded-[4px] font-medium text-[11.5px] bg-[#1e3c73] hover:bg-[#274b8e] border border-[#38bdf8]/40 text-[#f0f3f8] disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
      >
        {analyzing ? (
          <>
            <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#7dd3fc]" />
            <span>Analyzing Screen...</span>
          </>
        ) : (
          <>
            <Camera className="w-3.5 h-3.5 text-[#7dd3fc]" />
            <span>Inspect Active Screen Now</span>
          </>
        )}
      </button>

      {/* Quick Prompt Chips */}
      <div className="space-y-1.5">
        <label className={`block text-[10px] font-mono font-medium ${textSubtle} uppercase tracking-wider`}>
          Quick Actions
        </label>
        <div className="grid grid-cols-1 gap-1.5">
          {QUICK_PROMPTS.map((action, idx) => (
            <button
              key={idx}
              type="button"
              disabled={analyzing}
              onClick={() => {
                setQuery(action.prompt);
                void handleInspectScreen(action.prompt);
              }}
              className={`text-left px-2.5 py-2 rounded-[4px] text-[11.5px] ${bgRow} ${bgRowHover} border ${borderCol} hover:border-[#1e3c73] ${textMuted} ${hoverTextMain} transition-colors disabled:opacity-50`}
            >
              {action.label}
            </button>
          ))}
        </div>
      </div>

      {/* Custom Question Input */}
      <div className="space-y-1.5">
        <label className={`block text-[10px] font-mono font-medium ${textSubtle} uppercase tracking-wider`}>
          Ask About Screen
        </label>
        <textarea
          rows={2}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="e.g. How do I fix the warning shown here?"
          className={`w-full px-2.5 py-1.5 text-[11.5px] rounded-[4px] ${bgRow} border ${borderCol} focus:border-[#1e3c73] focus:outline-none ${textMain} placeholder:opacity-45 resize-none`}
        />
      </div>

      {error && (
        <div className={`p-2.5 rounded-[4px] bg-red-500/10 border border-red-500/30 ${errText} text-[11px] flex items-start gap-2`}>
          <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
          <div className="flex-1 min-w-0 break-words">{error}</div>
        </div>
      )}

      {result && (
        <div className={`rounded-[5px] border ${borderCol} ${bgRow} p-2.5 space-y-2 animate-fade-in`}>
          <div className={`flex items-center justify-between text-[11px] ${textMuted}`}>
            <span className={`flex items-center gap-1.5 font-medium ${okText}`}>
              <CheckCircle className="w-3.5 h-3.5" />
              Analysis Complete
            </span>
            <span className="font-mono text-[10px] tabular-nums">{result.dimensions}</span>
          </div>

          {result.preview_thumbnail && (
            <div className={`relative rounded-[4px] overflow-hidden border ${borderCol} ${bgCanvas}`}>
              <img
                src={result.preview_thumbnail}
                alt="Captured Screen"
                className="w-full h-auto object-contain max-h-36"
              />
              <div className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded-[3px] bg-[#0f0f0f]/80 text-[9px] text-[#c2bcb6] font-mono">
                Live Capture
              </div>
            </div>
          )}

          <div className={`p-2 rounded-[4px] ${bgCanvas} border ${borderCol} max-h-64 overflow-y-auto`}>
            <p className={`text-[11.5px] ${textMain} leading-relaxed whitespace-pre-wrap font-sans`}>
              {result.diagnosis}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
