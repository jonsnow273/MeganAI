import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  Clock,
  Play,
  Pause,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Copy,
  Check,
  Search,
  Camera,
  X,
  RefreshCw,
  FileText,
  Monitor,
  ExternalLink,
} from "lucide-react";
import type { TimelineItem, MemoryStatus } from "../../types/memory";

const API_BASE = "http://localhost:8000";

interface VisualTimeMachineProps {
  isOpen: boolean;
  onClose: () => void;
}

export const VisualTimeMachine: React.FC<VisualTimeMachineProps> = ({
  isOpen,
  onClose,
}) => {
  const [timeline, setTimeline] = useState<TimelineItem[]>([]);
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [appFilter, setAppFilter] = useState<string>("");
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [playSpeed, setPlaySpeed] = useState<number>(1500);
  const [copiedText, setCopiedText] = useState<boolean>(false);
  const [status, setStatus] = useState<MemoryStatus | null>(null);
  const [showOcrPanel, setShowOcrPanel] = useState<boolean>(true);
  const [capturingNow, setCapturingNow] = useState<boolean>(false);

  const playTimerRef = useRef<number | null>(null);

  const fetchTimeline = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ limit: "150", order: "asc" });
      if (searchQuery.trim()) params.append("q", searchQuery.trim());
      if (appFilter.trim()) params.append("app", appFilter.trim());

      const res = await fetch(`${API_BASE}/api/memory/timeline?${params.toString()}`);
      if (res.ok) {
        const data: TimelineItem[] = await res.json();
        setTimeline(data);
        if (data.length > 0) {
          setCurrentIndex(data.length - 1);
        } else {
          setCurrentIndex(0);
        }
      }
    } catch (err) {
      console.error("Error fetching memory timeline:", err);
    } finally {
      setLoading(false);
    }
  }, [searchQuery, appFilter]);

  const fetchStatus = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/api/memory/status`);
      if (res.ok) {
        const data: MemoryStatus = await res.json();
        setStatus(data);
      }
    } catch (err) {
      console.error("Error fetching memory status:", err);
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      fetchTimeline();
      fetchStatus();
    } else {
      setIsPlaying(false);
    }
  }, [isOpen, fetchTimeline, fetchStatus]);

  useEffect(() => {
    if (isPlaying && timeline.length > 0) {
      playTimerRef.current = window.setInterval(() => {
        setCurrentIndex((prev) => {
          if (prev >= timeline.length - 1) {
            setIsPlaying(false);
            return prev;
          }
          return prev + 1;
        });
      }, playSpeed);
    } else if (playTimerRef.current) {
      clearInterval(playTimerRef.current);
      playTimerRef.current = null;
    }

    return () => {
      if (playTimerRef.current) clearInterval(playTimerRef.current);
    };
  }, [isPlaying, timeline.length, playSpeed]);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        setCurrentIndex((prev) => Math.max(0, prev - 1));
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        setCurrentIndex((prev) => Math.min(timeline.length - 1, prev + 1));
      } else if (e.key === " ") {
        e.preventDefault();
        setIsPlaying((prev) => !prev);
      } else if (e.key === "Escape") {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, timeline.length, onClose]);

  const handleCopyText = (text: string) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedText(true);
    setTimeout(() => setCopiedText(false), 2000);
  };

  const handleSnapNow = async () => {
    setCapturingNow(true);
    try {
      const res = await fetch(`${API_BASE}/api/memory/capture-now`, { method: "POST" });
      if (res.ok) {
        await fetchTimeline();
        await fetchStatus();
      }
    } catch (err) {
      console.error("Failed to capture now:", err);
    } finally {
      setCapturingNow(false);
    }
  };

  if (!isOpen) return null;

  const currentItem = timeline[currentIndex] || null;

  const formatTimestamp = (ts: string) => {
    if (!ts) return "Unknown";
    try {
      const d = new Date(ts);
      return (
        d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }) +
        " · " +
        d.toLocaleDateString([], { month: "short", day: "numeric" })
      );
    } catch {
      return ts;
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4 animate-fade-in">
      <div className="flex flex-col w-full max-w-7xl h-[92vh] bg-ag-sidebar border border-ag-strong rounded-2xl shadow-ag-panel overflow-hidden">
        {/* Top Header */}
        <div className="flex items-center justify-between px-6 py-3 border-b border-ag-border bg-ag-panel">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-ag-accent/15 text-ag-accent border border-ag-accent/30">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm md:text-base font-semibold text-ag-primary flex items-center gap-2">
                Visual Time Machine
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-ag-accent/12 text-ag-accent border border-ag-accent/25">
                  Digital Memory Scrubber
                </span>
              </h2>
              <p className="text-xs text-ag-secondary">
                Rewind and inspect past workspace frames, OCR text streams, and active applications
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={handleSnapNow}
              disabled={capturingNow}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-ag-elevated hover:bg-ag-hover text-ag-primary border border-ag-border transition"
              title="Force immediate screen capture"
            >
              <Camera className={`w-3.5 h-3.5 text-ag-accent ${capturingNow ? "animate-spin" : ""}`} />
              <span>{capturingNow ? "Snapping..." : "Snap Frame"}</span>
            </button>

            <button
              onClick={() => {
                fetchTimeline();
                fetchStatus();
              }}
              className="p-1.5 rounded-lg text-ag-muted hover:text-ag-primary hover:bg-ag-hover transition"
              title="Refresh timeline"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin text-ag-accent" : ""}`} />
            </button>

            <button
              onClick={() => setShowOcrPanel(!showOcrPanel)}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition ${
                showOcrPanel
                  ? "bg-ag-accent/15 border-ag-accent/35 text-ag-accent"
                  : "bg-ag-elevated border-ag-border text-ag-secondary hover:text-ag-primary"
              }`}
              title="Toggle OCR Text Inspector"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>OCR Inspector</span>
            </button>

            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-ag-muted hover:text-ag-primary hover:bg-ag-hover transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="flex flex-wrap items-center justify-between px-6 py-2.5 border-b border-ag-border bg-ag-panel/50 gap-4 text-xs">
          <div className="flex items-center gap-3 flex-1">
            <div className="relative flex-1 max-w-md">
              <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-ag-muted" />
              <input
                type="text"
                placeholder="Search text in screen history (e.g. error, git, function)..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-ag-canvas border border-ag-border rounded-lg pl-9 pr-3 py-1.5 text-xs text-ag-primary placeholder-ag-muted focus:border-ag-accent"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  className="absolute right-2.5 top-2 text-ag-muted hover:text-ag-primary"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <input
              type="text"
              placeholder="Filter app (e.g. code, chrome)..."
              value={appFilter}
              onChange={(e) => setAppFilter(e.target.value)}
              className="w-48 bg-ag-canvas border border-ag-border rounded-lg px-3 py-1.5 text-xs text-ag-primary placeholder-ag-muted focus:border-ag-accent"
            />
          </div>

          <div className="flex items-center gap-4 text-ag-secondary">
            {status && (
              <span className="flex items-center gap-1.5">
                <span
                  className={`w-2 h-2 rounded-full ${
                    status.running ? "bg-emerald-400 animate-pulse" : "bg-ag-muted"
                  }`}
                />
                <span>{status.running ? "Daemon Live" : "Daemon Idle"}</span>
                <span className="text-ag-muted">·</span>
                <span>{status.total_captures} Frames Stored</span>
              </span>
            )}
            <span className="text-ag-muted font-mono tabular-nums">
              {timeline.length > 0 ? `${currentIndex + 1} / ${timeline.length}` : "0 frames"}
            </span>
          </div>
        </div>

        {/* Main Split Content */}
        <div className="flex flex-1 overflow-hidden relative">
          <div className="flex-1 flex flex-col bg-ag-canvas items-center justify-center p-4 overflow-hidden relative">
            {timeline.length === 0 ? (
              <div className="flex flex-col items-center justify-center text-center p-8 max-w-md">
                <div className="p-4 rounded-2xl bg-ag-panel text-ag-accent mb-4 border border-ag-border">
                  <Monitor className="w-10 h-10" />
                </div>
                <h3 className="text-base font-medium text-ag-primary mb-1">
                  No Frame Snapshots Found
                </h3>
                <p className="text-xs text-ag-secondary mb-6">
                  Digital memory captures your screen when content changes, or capture a frame right now.
                </p>
                <button
                  onClick={handleSnapNow}
                  disabled={capturingNow}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-medium bg-ag-accent hover:bg-ag-accent-hover text-white transition shadow-ag-glow-sm"
                >
                  <Camera className="w-4 h-4" />
                  <span>Capture Current Screen</span>
                </button>
              </div>
            ) : currentItem ? (
              <div className="flex flex-col w-full h-full justify-between items-center">
                <div className="w-full flex items-center justify-between px-4 py-2 bg-ag-panel border border-ag-border rounded-xl mb-3 text-xs">
                  <div className="flex items-center gap-2.5 overflow-hidden">
                    <span className="px-2 py-0.5 rounded-md font-mono bg-ag-accent/15 text-ag-accent border border-ag-accent/30">
                      {currentItem.process_name || "desktop"}
                    </span>
                    <span
                      className="font-medium text-ag-primary truncate max-w-lg"
                      title={currentItem.window_title}
                    >
                      {currentItem.window_title || "Desktop"}
                    </span>
                  </div>

                  <div className="flex items-center gap-3 text-ag-secondary flex-shrink-0 font-mono text-[11px] tabular-nums">
                    <span className="text-ag-primary">{formatTimestamp(currentItem.timestamp)}</span>
                    <span className="px-2 py-0.5 rounded bg-ag-elevated text-ag-secondary">
                      Diff {currentItem.diff_percent?.toFixed(1)}%
                    </span>
                    <span className="px-2 py-0.5 rounded bg-ag-elevated text-ag-secondary">
                      {currentItem.word_count || 0} words
                    </span>
                  </div>
                </div>

                <div className="flex-1 w-full flex items-center justify-center overflow-hidden rounded-xl border border-ag-border bg-ag-sidebar/60 relative group">
                  <img
                    src={`${API_BASE}${currentItem.screenshot_url}`}
                    alt={currentItem.window_title || "Memory snapshot"}
                    className="max-h-full max-w-full object-contain rounded-lg shadow-xl transition duration-150"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src =
                        "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='400' height='200' viewBox='0 0 400 200'><rect fill='%23161920' width='400' height='200'/><text fill='%239aa2b1' x='50%25' y='50%25' text-anchor='middle'>Snapshot image unavailable</text></svg>";
                    }}
                  />
                  <a
                    href={`${API_BASE}${currentItem.screenshot_url}`}
                    target="_blank"
                    rel="noreferrer"
                    className="absolute top-3 right-3 p-2 rounded-lg bg-black/60 hover:bg-black/80 text-white/80 hover:text-white opacity-0 group-hover:opacity-100 transition backdrop-blur-sm"
                    title="Open full resolution"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </a>
                </div>
              </div>
            ) : null}
          </div>

          {showOcrPanel && (
            <div className="w-80 md:w-96 border-l border-ag-border bg-ag-panel/50 flex flex-col h-full">
              <div className="flex items-center justify-between px-4 py-3 border-b border-ag-border bg-ag-panel">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-ag-accent" />
                  <span className="text-xs font-semibold text-ag-primary">OCR Extracted Text</span>
                </div>
                {currentItem?.text && (
                  <button
                    onClick={() => handleCopyText(currentItem.text)}
                    className="flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-ag-accent/15 hover:bg-ag-accent/25 text-ag-accent border border-ag-accent/30 transition"
                  >
                    {copiedText ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        <span className="text-emerald-400">Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy Text</span>
                      </>
                    )}
                  </button>
                )}
              </div>

              <div className="flex-1 p-4 overflow-y-auto font-mono text-xs text-ag-secondary leading-relaxed whitespace-pre-wrap select-text">
                {currentItem?.text ? (
                  currentItem.text
                ) : (
                  <div className="flex flex-col items-center justify-center h-full text-center text-ag-muted">
                    <p>No OCR text extracted for this frame.</p>
                    <p className="text-[11px] mt-1">
                      Frame captured in visual metadata mode.
                    </p>
                  </div>
                )}
              </div>

              <div className="p-3 border-t border-ag-border bg-ag-panel text-[11px] text-ag-muted flex flex-col gap-1">
                <div className="flex justify-between">
                  <span>Memory ID</span>
                  <span className="font-mono text-ag-primary truncate max-w-[180px]">
                    {currentItem?.id || "-"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Capture Path</span>
                  <span className="font-mono text-ag-primary truncate max-w-[180px]">
                    {currentItem?.screenshot_filename || "-"}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Bottom Scrubber */}
        <div className="px-6 py-4 border-t border-ag-border bg-ag-panel flex flex-col gap-3">
          <div className="flex items-center gap-4">
            <span className="text-[11px] font-mono text-ag-muted w-20 text-left tabular-nums">
              {timeline.length > 0 ? formatTimestamp(timeline[0]?.timestamp).split("·")[0] : "Past"}
            </span>

            <div className="flex-1 relative flex items-center">
              <input
                type="range"
                min={0}
                max={Math.max(0, timeline.length - 1)}
                value={currentIndex}
                onChange={(e) => {
                  setCurrentIndex(Number(e.target.value));
                  setIsPlaying(false);
                }}
                disabled={timeline.length <= 1}
                className="w-full h-2 bg-ag-elevated rounded-lg appearance-none cursor-pointer accent-blue-500 focus:outline-none"
              />
            </div>

            <span className="text-[11px] font-mono text-ag-muted w-20 text-right tabular-nums">
              {timeline.length > 0
                ? formatTimestamp(timeline[timeline.length - 1]?.timestamp).split("·")[0]
                : "Present"}
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => {
                  setCurrentIndex(0);
                  setIsPlaying(false);
                }}
                disabled={currentIndex === 0 || timeline.length === 0}
                className="p-1.5 rounded-lg text-ag-secondary hover:text-ag-primary hover:bg-ag-hover disabled:opacity-30 transition"
                title="Jump to oldest frame"
              >
                <ChevronsLeft className="w-4 h-4" />
              </button>

              <button
                onClick={() => {
                  setCurrentIndex((prev) => Math.max(0, prev - 1));
                  setIsPlaying(false);
                }}
                disabled={currentIndex === 0 || timeline.length === 0}
                className="p-1.5 rounded-lg text-ag-secondary hover:text-ag-primary hover:bg-ag-hover disabled:opacity-30 transition"
                title="Step backward (Left Arrow)"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <button
                onClick={() => setIsPlaying(!isPlaying)}
                disabled={timeline.length <= 1}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                  isPlaying
                    ? "bg-amber-500/15 text-amber-400 border border-amber-500/30"
                    : "bg-ag-accent hover:bg-ag-accent-hover text-white shadow-ag-glow-sm"
                }`}
                title="Auto-scrub slideshow (Spacebar)"
              >
                {isPlaying ? (
                  <>
                    <Pause className="w-3.5 h-3.5 fill-current" />
                    <span>Pause Reel</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Replay Reel</span>
                  </>
                )}
              </button>

              <button
                onClick={() => {
                  setCurrentIndex((prev) => Math.min(timeline.length - 1, prev + 1));
                  setIsPlaying(false);
                }}
                disabled={currentIndex >= timeline.length - 1 || timeline.length === 0}
                className="p-1.5 rounded-lg text-ag-secondary hover:text-ag-primary hover:bg-ag-hover disabled:opacity-30 transition"
                title="Step forward (Right Arrow)"
              >
                <ChevronRight className="w-4 h-4" />
              </button>

              <button
                onClick={() => {
                  setCurrentIndex(timeline.length - 1);
                  setIsPlaying(false);
                }}
                disabled={currentIndex >= timeline.length - 1 || timeline.length === 0}
                className="p-1.5 rounded-lg text-ag-secondary hover:text-ag-primary hover:bg-ag-hover disabled:opacity-30 transition"
                title="Jump to latest frame"
              >
                <ChevronsRight className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-2 text-xs text-ag-secondary">
              <span>Speed:</span>
              {[2500, 1500, 800].map((speed) => (
                <button
                  key={speed}
                  onClick={() => setPlaySpeed(speed)}
                  className={`px-2 py-0.5 rounded text-[11px] font-mono transition ${
                    playSpeed === speed
                      ? "bg-ag-accent text-white font-semibold"
                      : "bg-ag-elevated text-ag-secondary hover:text-ag-primary"
                  }`}
                >
                  {speed === 2500 ? "0.5x" : speed === 1500 ? "1.0x" : "2.0x"}
                </button>
              ))}
              <span className="text-ag-border ml-1">|</span>
              <span className="text-[11px] font-mono text-ag-muted">
                Arrow Left / Right or Drag Slider
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
