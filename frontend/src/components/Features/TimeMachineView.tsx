import { useState, useEffect, useCallback } from "react";
import { Clock, Camera, Play, HelpCircle, Check, ArrowRight } from "lucide-react";
import { VisualTimeMachine } from "../Memory/VisualTimeMachine";

const API = "http://localhost:8000";

export function TimeMachineView() {
  const [isOpen, setIsOpen] = useState(false);
  const [snapping, setSnapping] = useState(false);
  const [snapMsg, setSnapMsg] = useState<string | null>(null);
  const [status, setStatus] = useState<any>(null);

  const fetchStatus = useCallback(async () => {
    try {
      const res = await fetch(`${API}/api/memory/status`);
      if (res.ok) {
        const data = await res.json();
        setStatus(data);
      }
    } catch {
      // silent
    }
  }, []);

  useEffect(() => {
    fetchStatus();
  }, [fetchStatus]);

  const handleSnapNow = async () => {
    setSnapping(true);
    setSnapMsg(null);
    try {
      const res = await fetch(`${API}/api/memory/capture-now`, { method: "POST" });
      if (res.ok) {
        setSnapMsg("Captured snapshot successfully.");
        fetchStatus();
      } else {
        setSnapMsg("Capture completed (or skipped if screen unchanged).");
      }
    } catch (e: any) {
      setSnapMsg(e.message || "Failed to capture snapshot.");
    } finally {
      setSnapping(false);
      setTimeout(() => setSnapMsg(null), 4000);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto bg-ag-canvas ag-grid-bg">
      <div className="max-w-4xl mx-auto px-6 py-8">
        {/* Header */}
        <div className="flex items-center gap-3 mb-2">
          <div className="w-10 h-10 rounded-xl bg-ag-accent/15 border border-ag-accent/30 flex items-center justify-center text-ag-accent shadow-ag-glow-sm">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-semibold text-ag-primary tracking-tight">
              Visual Time Machine
            </h1>
            <p className="text-xs text-ag-secondary">
              Temporal screen memory and searchable work history
            </p>
          </div>
        </div>

        <p className="text-xs md:text-sm text-ag-secondary mb-6 max-w-2xl leading-relaxed">
          A temporal visual memory engine that periodically snapshots what is visible on your screen, indexes text with local OCR, and lets you rewind and search past work sessions minute by minute.
        </p>

        {/* How to Use Guide */}
        <div className="mb-5 p-4 rounded-2xl bg-ag-panel border border-ag-border text-xs text-ag-secondary shadow-sm space-y-2">
          <div className="flex items-center gap-2 font-semibold text-ag-primary">
            <HelpCircle className="w-4 h-4 text-ag-accent" />
            <span>How Time Machine Works</span>
          </div>
          <ul className="list-disc list-inside space-y-1 pl-1">
            <li>
              <strong className="text-ag-primary">Snap Frame:</strong> Captures your current screen immediately and saves it into your visual history timeline.
            </li>
            <li>
              <strong className="text-ag-primary">Visual Scrubber:</strong> Open the interactive scrubber to drag through past desktop states frame by frame.
            </li>
            <li>
              <strong className="text-ag-primary">OCR Search:</strong> Search any word, command, or code snippet seen on screen to jump directly to that frame.
            </li>
            <li>
              <strong className="text-ag-primary">Privacy Filtering:</strong> Password managers and sensitive windows are filtered out in RAM before saving.
            </li>
          </ul>
        </div>

        {/* Status Telemetry */}
        {status && (
          <div className="mb-5 p-4 rounded-2xl bg-ag-panel border border-ag-border shadow-sm flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2.5">
              <span
                className={`w-2 h-2 rounded-full ${
                  status.running ? "bg-emerald-400 animate-pulse" : "bg-ag-muted"
                }`}
              />
              <span className="text-ag-primary font-medium">
                Engine Status: {status.running ? "Active (Recording frames)" : "Idle / Paused"}
              </span>
            </div>
            <div className="flex items-center gap-4 text-ag-secondary font-mono text-[11px] tabular-nums">
              <span>Snapshots: {status.total_snapshots ?? status.total_captures ?? 0}</span>
              <span>Indexed Words: {status.indexed_words ?? 0}</span>
            </div>
          </div>
        )}

        {/* Action Panel */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
          <div className="p-5 rounded-2xl bg-ag-panel border border-ag-border shadow-sm flex flex-col justify-between">
            <div>
              <h2 className="text-sm font-semibold text-ag-primary mb-1 flex items-center gap-2">
                <Play className="w-4 h-4 text-ag-accent" />
                <span>Interactive Time Machine</span>
              </h2>
              <p className="text-xs text-ag-secondary mb-5 leading-relaxed">
                Launch the temporal player to scrub through historical desktop frames and copy past OCR text.
              </p>
            </div>
            <button
              onClick={() => setIsOpen(true)}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-ag-accent hover:bg-ag-accent-hover text-white text-xs font-medium transition-all shadow-ag-glow-sm active:scale-[0.99]"
            >
              <span>Open Interactive Scrubber</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="p-5 rounded-2xl bg-ag-panel border border-ag-border shadow-sm flex flex-col justify-between">
            <div>
              <h2 className="text-sm font-semibold text-ag-primary mb-1 flex items-center gap-2">
                <Camera className="w-4 h-4 text-ag-accent" />
                <span>Manual Snapshot</span>
              </h2>
              <p className="text-xs text-ag-secondary mb-5 leading-relaxed">
                Take an immediate high-resolution frame of your current workspace and save it to the timeline.
              </p>
            </div>
            <button
              onClick={handleSnapNow}
              disabled={snapping}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-ag-elevated hover:bg-ag-hover border border-ag-border text-ag-primary text-xs font-medium transition-colors disabled:opacity-50"
            >
              <Camera className={`w-4 h-4 text-ag-accent ${snapping ? "animate-spin" : ""}`} />
              <span>{snapping ? "Snapping Screen..." : "Snap Screen Frame Now"}</span>
            </button>
          </div>
        </div>

        {snapMsg && (
          <div className="mb-6 p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs flex items-center gap-2 animate-fade-in">
            <Check className="w-4 h-4" />
            <span>{snapMsg}</span>
          </div>
        )}

        <VisualTimeMachine isOpen={isOpen} onClose={() => setIsOpen(false)} />
      </div>
    </div>
  );
}
