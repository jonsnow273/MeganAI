import { useState } from "react";
import { Camera, RefreshCw, CheckCircle, AlertTriangle, Monitor } from "lucide-react";

const API = "http://localhost:8000";

export function ScreenCopilotPanel() {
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
    } catch (e: any) {
      setError(e.message || "Failed to analyze screen");
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <div className="space-y-3.5">
      {/* Header */}
      <div className="flex items-center justify-between pb-2.5 border-b border-ag-border">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-ag-accent/15 border border-ag-accent/30 text-ag-accent">
            <Monitor className="w-3.5 h-3.5" />
          </div>
          <div>
            <h3 className="text-xs font-semibold text-ag-primary flex items-center gap-1.5">
              Screen Copilot
              <span className="text-[9px] px-1.5 py-0.5 rounded bg-ag-accent/15 text-ag-accent border border-ag-accent/25 font-mono">
                Vision
              </span>
            </h3>
            <p className="text-[11px] text-ag-muted">Real-time desktop diagnosis</p>
          </div>
        </div>
      </div>

      {/* Main Action Button */}
      <button
        onClick={() => handleInspectScreen()}
        disabled={analyzing}
        className="w-full flex items-center justify-center gap-2 py-2.5 px-3.5 rounded-xl font-medium text-xs bg-ag-accent hover:bg-ag-accent-hover disabled:opacity-50 disabled:cursor-not-allowed text-white shadow-ag-glow-sm transition-all"
      >
        {analyzing ? (
          <>
            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
            <span>Analyzing Screen...</span>
          </>
        ) : (
          <>
            <Camera className="w-3.5 h-3.5" />
            <span>Inspect Active Screen Now</span>
          </>
        )}
      </button>

      {/* Quick Prompt Chips */}
      <div className="space-y-1.5">
        <label className="text-[10px] font-mono font-medium text-ag-muted uppercase tracking-wider">
          Quick Actions
        </label>
        <div className="grid grid-cols-1 gap-1.5">
          {[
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
          ].map((action, idx) => (
            <button
              key={idx}
              disabled={analyzing}
              onClick={() => {
                setQuery(action.prompt);
                handleInspectScreen(action.prompt);
              }}
              className="text-left px-3 py-2 rounded-lg text-xs bg-ag-panel hover:bg-ag-elevated border border-ag-border hover:border-ag-accent/40 text-ag-secondary hover:text-ag-primary transition-colors"
            >
              {action.label}
            </button>
          ))}
        </div>
      </div>

      {/* Custom Question Input */}
      <div className="space-y-1.5 pt-1">
        <label className="text-[10px] font-mono font-medium text-ag-muted uppercase tracking-wider">
          Ask About Screen
        </label>
        <textarea
          rows={2}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="e.g. How do I fix the warning shown here?"
          className="w-full px-3 py-2 text-xs rounded-xl bg-ag-canvas border border-ag-border focus:border-ag-accent/65 focus:outline-none text-ag-primary placeholder-ag-muted resize-none"
        />
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
          <div className="flex-1">{error}</div>
        </div>
      )}

      {result && (
        <div className="rounded-xl border border-ag-border bg-ag-panel p-3 space-y-2.5 animate-fade-in">
          <div className="flex items-center justify-between text-xs text-ag-muted">
            <span className="flex items-center gap-1.5 font-medium text-emerald-400">
              <CheckCircle className="w-3.5 h-3.5" />
              Analysis Complete
            </span>
            <span className="font-mono text-[10px]">{result.dimensions}</span>
          </div>

          {result.preview_thumbnail && (
            <div className="relative rounded-lg overflow-hidden border border-ag-border bg-ag-sidebar">
              <img
                src={result.preview_thumbnail}
                alt="Captured Screen"
                className="w-full h-auto object-contain max-h-36"
              />
              <div className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/70 text-[9px] text-white font-mono">
                Live Capture
              </div>
            </div>
          )}

          <div className="p-2.5 rounded-lg bg-ag-canvas border border-ag-border max-h-64 overflow-y-auto">
            <p className="text-xs text-ag-primary leading-relaxed whitespace-pre-wrap font-sans">
              {result.diagnosis}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
