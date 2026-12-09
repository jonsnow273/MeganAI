import { useState, useEffect, useCallback, useRef, type ReactNode } from "react";
import {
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
  Calendar,
  PanelLeftOpen,
  PanelRightOpen,
  PanelRightClose,
  Radio,
} from "lucide-react";
import type { TimelineItem, MemoryStatus, MemoryDayItem } from "../../types/memory";

const API_BASE = "http://localhost:8000";

interface VisualTimeMachineProps {
  isDark?: boolean;
  zoomControl?: ReactNode;
  inspectorOpen?: boolean;
  onToggleInspector?: () => void;
  onOpenMobileMenu?: () => void;
}

function getAuthHeaders(): Record<string, string> {
  try {
    const token = localStorage.getItem("megan_token");
    if (token) return { Authorization: `Bearer ${token}` };
  } catch {
    // Ignore storage errors
  }
  return {};
}

function buildScreenshotSrc(urlPath: string): string {
  try {
    const token = localStorage.getItem("megan_token");
    if (token) {
      const sep = urlPath.includes("?") ? "&" : "?";
      return `${API_BASE}${urlPath}${sep}token=${encodeURIComponent(token)}`;
    }
  } catch {
    // Ignore storage errors
  }
  return `${API_BASE}${urlPath}`;
}

function formatTimestamp(ts: string): string {
  if (!ts) return "Unknown";
  try {
    const d = new Date(ts);
    if (Number.isNaN(d.getTime())) return ts;
    return (
      d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }) +
      " · " +
      d.toLocaleDateString([], { month: "short", day: "numeric" })
    );
  } catch {
    return ts;
  }
}

function formatClockOnly(ts: string): string {
  if (!ts) return "--:--";
  try {
    const d = new Date(ts);
    if (Number.isNaN(d.getTime())) return ts;
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
  } catch {
    return ts;
  }
}

function formatDayLabel(dayStr: string): string {
  const now = new Date();
  const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
    now.getDate()
  ).padStart(2, "0")}`;
  if (dayStr === todayIso) return "Today";
  try {
    const [y, m, d] = dayStr.split("-").map(Number);
    const dt = new Date(y, (m || 1) - 1, d || 1);
    return dt.toLocaleDateString([], { month: "short", day: "numeric" });
  } catch {
    return dayStr;
  }
}

/**
 * Interactive Visual Time Machine scrubber embedded directly in Megan's inset workspace.
 * Supports background screen inspection toggle, day selector, text search, app filtering,
 * real-time timeline slider scrubbing, and extracted OCR inspection.
 */
export function VisualTimeMachine({
  isDark = true,
  zoomControl,
  inspectorOpen = false,
  onToggleInspector,
  onOpenMobileMenu,
}: VisualTimeMachineProps) {
  const [timeline, setTimeline] = useState<TimelineItem[]>([]);
  const [availableDays, setAvailableDays] = useState<MemoryDayItem[]>([]);
  const [selectedDay, setSelectedDay] = useState<string>("");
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
  const [togglingDaemon, setTogglingDaemon] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const playTimerRef = useRef<number | null>(null);
  const timelineLengthRef = useRef<number>(0);
  const currentIndexRef = useRef<number>(0);

  timelineLengthRef.current = timeline.length;
  currentIndexRef.current = currentIndex;

  const fetchDays = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/api/memory/days`, {
        headers: getAuthHeaders(),
      });
      if (res.ok) {
        const data: MemoryDayItem[] = await res.json();
        setAvailableDays(data);
      }
    } catch {
      // Ignore silent telemetry failures
    }
  }, []);

  const fetchStatus = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/api/memory/status`, {
        headers: getAuthHeaders(),
      });
      if (res.ok) {
        const data: MemoryStatus = await res.json();
        setStatus(data);
      }
    } catch {
      // Ignore silent status failures
    }
  }, []);

  const fetchTimeline = useCallback(
    async (preservePosition = false) => {
      if (!preservePosition) setLoading(true);
      try {
        const params = new URLSearchParams({ limit: "500", order: "asc" });
        if (searchQuery.trim()) params.append("q", searchQuery.trim());
        if (appFilter.trim()) params.append("app", appFilter.trim());
        if (selectedDay.trim()) params.append("date", selectedDay.trim());

        const res = await fetch(`${API_BASE}/api/memory/timeline?${params.toString()}`, {
          headers: getAuthHeaders(),
        });
        if (res.ok) {
          const data: TimelineItem[] = await res.json();
          const wasAtEnd =
            timelineLengthRef.current === 0 ||
            currentIndexRef.current >= timelineLengthRef.current - 1;

          setTimeline(data);
          if (data.length === 0) {
            setCurrentIndex(0);
          } else if (!preservePosition || wasAtEnd) {
            setCurrentIndex(data.length - 1);
          } else {
            setCurrentIndex((prev) => Math.min(prev, data.length - 1));
          }
        }
      } catch {
        // Ignore network errors cleanly
      } finally {
        if (!preservePosition) setLoading(false);
      }
    },
    [searchQuery, appFilter, selectedDay]
  );

  // Initial load and filter updates
  useEffect(() => {
    void fetchStatus();
    void fetchDays();
  }, [fetchStatus, fetchDays]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchTimeline(false);
    }, 120);
    return () => window.clearTimeout(timer);
  }, [fetchTimeline]);

  // Live background refresh while screen inspection recording is ON
  useEffect(() => {
    if (!status?.running) return;
    const pollId = window.setInterval(() => {
      void fetchStatus();
      void fetchDays();
      void fetchTimeline(true);
    }, 4000);
    return () => window.clearInterval(pollId);
  }, [status?.running, fetchStatus, fetchDays, fetchTimeline]);

  // Playback loop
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
      window.clearInterval(playTimerRef.current);
      playTimerRef.current = null;
    }

    return () => {
      if (playTimerRef.current) window.clearInterval(playTimerRef.current);
    };
  }, [isPlaying, timeline.length, playSpeed]);

  // Arrow key + spacebar timeline scrubbing
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        setIsPlaying(false);
        setCurrentIndex((prev) => Math.max(0, prev - 1));
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        setIsPlaying(false);
        setCurrentIndex((prev) => Math.min(Math.max(0, timeline.length - 1), prev + 1));
      } else if (e.key === " ") {
        e.preventDefault();
        if (timeline.length > 1) setIsPlaying((prev) => !prev);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [timeline.length]);

  const showNotice = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => {
      setFeedback((cur) => (cur === msg ? null : cur));
    }, 3200);
  };

  const handleToggleInspecting = async () => {
    if (togglingDaemon) return;
    setTogglingDaemon(true);
    const turningOn = !status?.running;
    try {
      const endpoint = turningOn ? "/api/memory/start" : "/api/memory/stop";
      const res = await fetch(`${API_BASE}${endpoint}`, {
        method: "POST",
        headers: getAuthHeaders(),
      });
      if (res.ok) {
        await fetchStatus();
        if (turningOn) {
          // Wait briefly for initial frame then refresh days/timeline
          window.setTimeout(() => {
            void fetchDays();
            void fetchTimeline(true);
            void fetchStatus();
          }, 900);
          showNotice("Inspecting active — capturing screen changes automatically.");
        } else {
          showNotice("Inspecting stopped.");
        }
      }
    } catch {
      showNotice("Failed to toggle background inspector.");
    } finally {
      setTogglingDaemon(false);
    }
  };

  const handleSnapNow = async () => {
    if (capturingNow) return;
    setCapturingNow(true);
    try {
      const res = await fetch(`${API_BASE}/api/memory/capture-now`, {
        method: "POST",
        headers: getAuthHeaders(),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.status === "captured") {
        await Promise.all([fetchDays(), fetchStatus(), fetchTimeline(false)]);
        showNotice("Screen frame captured.");
      } else if (data?.reason) {
        showNotice(`Skipped (${data.reason}).`);
      } else {
        await Promise.all([fetchDays(), fetchStatus(), fetchTimeline(false)]);
      }
    } catch {
      showNotice("Failed to capture current screen.");
    } finally {
      setCapturingNow(false);
    }
  };

  const handleCopyText = (text: string) => {
    if (!text) return;
    void navigator.clipboard?.writeText(text);
    setCopiedText(true);
    window.setTimeout(() => setCopiedText(false), 1800);
  };

  const currentItem = timeline[currentIndex] || null;
  const totalStored = status?.total_snapshots ?? status?.total_indexed ?? timeline.length;
  const hasFilters = Boolean(searchQuery.trim() || appFilter.trim() || selectedDay.trim());

  // Megan Obsidian/Light theme tokens
  const bgCanvas = isDark ? "bg-[#171717]" : "bg-[#d4cfc9]";
  const bgRow = isDark ? "bg-[#1c1c1c]" : "bg-[#dcd7d1]";
  const bgAction = isDark ? "bg-[#212121]" : "bg-[#c8c2bc]";
  const bgActionHover = isDark ? "hover:bg-[#282828]" : "hover:bg-[#beb8b1]";
  const bgStage = isDark ? "bg-[#121212]" : "bg-[#cbc5be]";
  const borderCol = isDark ? "border-[#c2bcb6]/18" : "border-[#0f0f0f]/20";
  const textMain = isDark ? "text-[#c2bcb6]" : "text-[#0f0f0f]";
  const textMuted = isDark ? "text-[#c2bcb6]/60" : "text-[#0f0f0f]/65";
  const textSubtle = isDark ? "text-[#c2bcb6]/45" : "text-[#0f0f0f]/50";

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
          <span className={`text-[12px] font-medium ${textMain} truncate`}>Time Machine</span>
          <span
            className={`hidden sm:inline-flex items-center gap-1.5 px-1.5 py-0.5 rounded-[3px] border ${borderCol} ${bgRow} text-[10px] font-mono ${textMuted}`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                status?.running ? "bg-emerald-400 animate-pulse" : isDark ? "bg-[#c2bcb6]/40" : "bg-[#0f0f0f]/40"
              }`}
            />
            <span>{status?.running ? "Inspecting" : "Idle"}</span>
            <span>·</span>
            <span className="tabular-nums">{totalStored}</span>
          </span>
        </div>

        <div className="flex items-center gap-1.5 flex-shrink-0">
          {/* Background Inspection Toggle Button */}
          <button
            type="button"
            onClick={handleToggleInspecting}
            disabled={togglingDaemon}
            className={`flex items-center gap-1.5 h-6 px-2.5 rounded-[3px] border text-[10.5px] font-medium transition-colors disabled:opacity-50 ${
              status?.running
                ? "bg-[#1e3c73] border-[#38bdf8]/45 text-[#f0f3f8]"
                : `${bgRow} ${borderCol} ${textMain} hover:border-[#1e3c73]`
            }`}
            title={
              status?.running
                ? "Stop automatic background PC inspection"
                : "Start inspecting screen changes and storing snapshots automatically"
            }
          >
            <Radio className={`w-3 h-3 ${status?.running ? "text-emerald-400 animate-pulse" : textMuted}`} />
            <span>{status?.running ? "Inspecting On" : "Inspect PC"}</span>
          </button>

          <button
            type="button"
            onClick={handleSnapNow}
            disabled={capturingNow}
            className={`flex items-center gap-1.5 h-6 px-2 rounded-[3px] border ${borderCol} ${bgRow} ${bgActionHover} text-[10.5px] font-medium ${textMain} transition-colors disabled:opacity-50`}
            title="Capture screen frame right now"
          >
            <Camera className={`w-3 h-3 text-[#38bdf8] ${capturingNow ? "animate-spin" : ""}`} />
            <span className="hidden sm:inline">{capturingNow ? "Snapping..." : "Snap"}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowOcrPanel((prev) => !prev)}
            className={`hidden md:flex items-center gap-1 h-6 px-2 rounded-[3px] border text-[10.5px] font-medium transition-colors ${
              showOcrPanel
                ? "bg-[#1e3c73] border-[#c2bcb6]/30 text-[#c2bcb6]"
                : `${bgRow} ${borderCol} ${textMain} hover:border-[#1e3c73]`
            }`}
            title="Toggle OCR text panel"
          >
            <FileText className="w-3 h-3" />
            <span>OCR</span>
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

      {/* Filter & Day Selection Strip */}
      <div className={`px-3 py-2 border-b ${borderCol} flex flex-wrap items-center gap-2 flex-shrink-0`}>
        {/* Search OCR & window text */}
        <div className="relative flex-1 min-w-[180px]">
          <Search className={`w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 ${textSubtle}`} />
          <input
            type="text"
            placeholder="Search text in screen history..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className={`w-full h-7 pl-8 pr-7 rounded-[4px] border ${borderCol} ${bgRow} text-[11.5px] ${textMain} placeholder:opacity-50 focus:outline-none focus:border-[#1e3c73]`}
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className={`absolute right-2 top-1/2 -translate-y-1/2 ${textSubtle} hover:opacity-100`}
              aria-label="Clear search"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>

        {/* Filter App */}
        <div className="relative w-36 sm:w-44">
          <input
            type="text"
            placeholder="Filter app (e.g. code)"
            value={appFilter}
            onChange={(e) => setAppFilter(e.target.value)}
            className={`w-full h-7 px-2.5 pr-6 rounded-[4px] border ${borderCol} ${bgRow} text-[11.5px] ${textMain} placeholder:opacity-50 focus:outline-none focus:border-[#1e3c73]`}
          />
          {appFilter && (
            <button
              type="button"
              onClick={() => setAppFilter("")}
              className={`absolute right-2 top-1/2 -translate-y-1/2 ${textSubtle}`}
              aria-label="Clear app filter"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>

        {/* Day Selector */}
        <div className="flex items-center gap-1.5">
          <div className={`flex items-center gap-1 h-7 px-2 rounded-[4px] border ${borderCol} ${bgRow}`}>
            <Calendar className={`w-3 h-3 ${textSubtle} flex-shrink-0`} />
            <input
              type="date"
              value={selectedDay}
              onChange={(e) => setSelectedDay(e.target.value)}
              aria-label="Choose day"
              className={`bg-transparent text-[11px] font-mono ${textMain} focus:outline-none cursor-pointer`}
            />
          </div>

          {availableDays.length > 0 && (
            <select
              value={selectedDay}
              onChange={(e) => setSelectedDay(e.target.value)}
              aria-label="Saved capture days"
              className={`h-7 px-2 rounded-[4px] border ${borderCol} ${bgRow} text-[11px] ${textMain} focus:outline-none focus:border-[#1e3c73] cursor-pointer`}
            >
              <option value="">All Days ({totalStored})</option>
              {availableDays.map((d) => (
                <option key={d.date} value={d.date}>
                  {formatDayLabel(d.date)} ({d.count})
                </option>
              ))}
            </select>
          )}

          {selectedDay && (
            <button
              type="button"
              onClick={() => setSelectedDay("")}
              className={`h-7 px-2 rounded-[4px] border ${borderCol} ${bgAction} ${bgActionHover} text-[10.5px] font-medium ${textMuted}`}
              title="Show all days"
            >
              All
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 ml-auto">
          {feedback && (
            <span className={`hidden xl:inline text-[10.5px] ${textMuted}`}>{feedback}</span>
          )}
          <button
            type="button"
            onClick={() => {
              void fetchStatus();
              void fetchDays();
              void fetchTimeline(false);
            }}
            className={`w-7 h-7 rounded-[4px] border ${borderCol} ${bgRow} ${bgActionHover} flex items-center justify-center ${textMuted}`}
            title="Refresh timeline"
            aria-label="Refresh timeline"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin text-[#38bdf8]" : ""}`} />
          </button>
          <span className={`text-[11px] font-mono tabular-nums ${textMuted}`}>
            {timeline.length > 0 ? `${currentIndex + 1} / ${timeline.length}` : "0 frames"}
          </span>
        </div>
      </div>

      {/* Main Split Viewport (Frame + Collapsible OCR Inspector) */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        <div className="flex-1 flex flex-col min-w-0 p-3 gap-2.5 overflow-hidden">
          {timeline.length === 0 ? (
            <div className={`flex-1 rounded-[5px] border ${borderCol} ${bgRow} flex flex-col items-center justify-center text-center p-6`}>
              <div className={`w-11 h-11 rounded-[5px] border ${borderCol} ${bgAction} flex items-center justify-center mb-3`}>
                <Monitor className="w-5 h-5 text-[#38bdf8]" />
              </div>
              <p className={`text-[13px] font-semibold ${textMain}`}>
                {hasFilters ? "No snapshots match your filters" : "No screen snapshots recorded yet"}
              </p>
              <p className={`text-[11.5px] ${textMuted} mt-1 max-w-sm`}>
                {hasFilters
                  ? "Adjust the search text, app filter, or selected day to view captures."
                  : "Turn on Inspect PC to automatically capture changes or snap your current screen."}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2 mt-4">
                {hasFilters ? (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery("");
                      setAppFilter("");
                      setSelectedDay("");
                    }}
                    className={`h-8 px-3 rounded-[4px] border ${borderCol} ${bgAction} ${bgActionHover} text-[11.5px] font-medium ${textMain}`}
                  >
                    Clear Filters
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={handleToggleInspecting}
                      disabled={togglingDaemon}
                      className="h-8 px-3 rounded-[4px] bg-[#1e3c73] hover:bg-[#274b8e] border border-[#38bdf8]/40 text-[#f0f3f8] text-[11.5px] font-medium flex items-center gap-1.5"
                    >
                      <Radio className="w-3.5 h-3.5" />
                      <span>{status?.running ? "Inspecting On" : "Start Inspecting"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleSnapNow}
                      disabled={capturingNow}
                      className={`h-8 px-3 rounded-[4px] border ${borderCol} ${bgAction} ${bgActionHover} text-[11.5px] font-medium ${textMain} flex items-center gap-1.5`}
                    >
                      <Camera className="w-3.5 h-3.5 text-[#38bdf8]" />
                      <span>Snap Screen Frame</span>
                    </button>
                  </>
                )}
              </div>
            </div>
          ) : currentItem ? (
            <>
              {/* Active Window Metadata Bar */}
              <div
                className={`px-3 py-1.5 rounded-[4px] border ${borderCol} ${bgRow} flex flex-wrap items-center justify-between gap-2 text-[11.5px] flex-shrink-0`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="px-2 py-0.5 rounded-[3px] font-mono text-[10.5px] bg-[#1e3c73] text-[#f0f3f8] flex-shrink-0">
                    {currentItem.process_name || "desktop"}
                  </span>
                  <span className={`font-medium ${textMain} truncate`} title={currentItem.window_title}>
                    {currentItem.window_title || "Desktop"}
                  </span>
                </div>

                <div className={`flex items-center gap-2 font-mono text-[10.5px] ${textMuted} tabular-nums flex-shrink-0`}>
                  <span className={textMain}>{formatTimestamp(currentItem.timestamp)}</span>
                  <span className={`px-1.5 py-0.5 rounded-[3px] border ${borderCol} ${bgAction}`}>
                    Diff {Number(currentItem.diff_percent || 0).toFixed(1)}%
                  </span>
                  <span className={`px-1.5 py-0.5 rounded-[3px] border ${borderCol} ${bgAction}`}>
                    {currentItem.word_count || 0} words
                  </span>
                </div>
              </div>

              {/* Screenshot Condition Viewport */}
              <div
                className={`flex-1 min-h-0 rounded-[5px] border ${borderCol} ${bgStage} flex items-center justify-center overflow-hidden relative group p-2`}
              >
                <img
                  key={currentItem.id}
                  src={buildScreenshotSrc(currentItem.screenshot_url)}
                  alt={currentItem.window_title || "Captured screen frame"}
                  className="max-h-full max-w-full object-contain rounded-[3px] shadow-lg"
                />
                <a
                  href={buildScreenshotSrc(currentItem.screenshot_url)}
                  target="_blank"
                  rel="noreferrer"
                  className="absolute top-3 right-3 p-1.5 rounded-[4px] bg-black/65 hover:bg-black/85 text-white/85 hover:text-white opacity-0 group-hover:opacity-100 transition-opacity"
                  title="Open full resolution"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </>
          ) : null}
        </div>

        {/* Collapsible OCR Text Sidebar */}
        {showOcrPanel && (
          <div className={`hidden md:flex w-72 lg:w-80 border-l ${borderCol} ${bgRow} flex-col min-h-0`}>
            <div className={`flex items-center justify-between px-3 py-2 border-b ${borderCol} flex-shrink-0`}>
              <div className="flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-[#38bdf8]" />
                <span className={`text-[11.5px] font-semibold ${textMain}`}>OCR Extracted Text</span>
              </div>
              {currentItem?.text && (
                <button
                  type="button"
                  onClick={() => handleCopyText(currentItem.text)}
                  className={`flex items-center gap-1 px-2 py-0.5 rounded-[3px] border ${borderCol} ${bgAction} ${bgActionHover} text-[10.5px] font-medium ${textMain}`}
                >
                  {copiedText ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-400" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              )}
            </div>

            <div className={`flex-1 p-3 overflow-y-auto font-mono text-[11px] ${textMuted} leading-relaxed whitespace-pre-wrap select-text`}>
              {currentItem?.text ? (
                currentItem.text
              ) : (
                <div className={`h-full flex flex-col items-center justify-center text-center ${textSubtle}`}>
                  <p>No text recorded for this frame.</p>
                </div>
              )}
            </div>

            <div className={`px-3 py-2 border-t ${borderCol} text-[10.5px] ${textSubtle} space-y-1 flex-shrink-0`}>
              <div className="flex justify-between gap-2">
                <span>Memory ID</span>
                <span className={`font-mono ${textMain} truncate`}>{currentItem?.id || "-"}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span>Capture File</span>
                <span className={`font-mono ${textMain} truncate`}>
                  {currentItem?.screenshot_filename || "-"}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Interactive Timeline Slider & Playback Strip */}
      <div className={`px-4 py-2.5 border-t ${borderCol} ${bgRow} flex flex-col gap-2 flex-shrink-0`}>
        <div className="flex items-center gap-3">
          <span className={`text-[10.5px] font-mono ${textSubtle} w-20 text-left tabular-nums`}>
            {timeline.length > 0 ? formatClockOnly(timeline[0].timestamp) : "Past"}
          </span>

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
            aria-label="Time Machine timeline slider"
            className={`flex-1 h-1.5 rounded-[3px] appearance-none cursor-pointer accent-[#38bdf8] disabled:opacity-40 ${
              isDark ? "bg-[#2c2c2c]" : "bg-[#b8b1a9]"
            }`}
          />

          <span className={`text-[10.5px] font-mono ${textSubtle} w-20 text-right tabular-nums`}>
            {timeline.length > 0
              ? formatClockOnly(timeline[timeline.length - 1].timestamp)
              : "Present"}
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                setCurrentIndex(0);
                setIsPlaying(false);
              }}
              disabled={currentIndex === 0 || timeline.length === 0}
              className={`w-7 h-7 rounded-[3px] flex items-center justify-center ${textMuted} ${bgActionHover} disabled:opacity-30 transition-colors`}
              title="Oldest frame"
            >
              <ChevronsLeft className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => {
                setCurrentIndex((prev) => Math.max(0, prev - 1));
                setIsPlaying(false);
              }}
              disabled={currentIndex === 0 || timeline.length === 0}
              className={`w-7 h-7 rounded-[3px] flex items-center justify-center ${textMuted} ${bgActionHover} disabled:opacity-30 transition-colors`}
              title="Previous frame (Left Arrow)"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => setIsPlaying((prev) => !prev)}
              disabled={timeline.length <= 1}
              className={`h-7 px-3 rounded-[4px] border text-[11px] font-medium flex items-center gap-1.5 transition-colors disabled:opacity-40 ${
                isPlaying
                  ? "bg-amber-600/20 border-amber-500/40 text-amber-400"
                  : "bg-[#1e3c73] hover:bg-[#274b8e] border-[#38bdf8]/40 text-[#f0f3f8]"
              }`}
              title="Play or pause timeline (Space)"
            >
              {isPlaying ? (
                <>
                  <Pause className="w-3 h-3 fill-current" />
                  <span>Pause</span>
                </>
              ) : (
                <>
                  <Play className="w-3 h-3 fill-current" />
                  <span>Replay Reel</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setCurrentIndex((prev) => Math.min(timeline.length - 1, prev + 1));
                setIsPlaying(false);
              }}
              disabled={currentIndex >= timeline.length - 1 || timeline.length === 0}
              className={`w-7 h-7 rounded-[3px] flex items-center justify-center ${textMuted} ${bgActionHover} disabled:opacity-30 transition-colors`}
              title="Next frame (Right Arrow)"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => {
                setCurrentIndex(Math.max(0, timeline.length - 1));
                setIsPlaying(false);
              }}
              disabled={currentIndex >= timeline.length - 1 || timeline.length === 0}
              className={`w-7 h-7 rounded-[3px] flex items-center justify-center ${textMuted} ${bgActionHover} disabled:opacity-30 transition-colors`}
              title="Latest frame"
            >
              <ChevronsRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className={`flex items-center gap-1.5 text-[10.5px] ${textSubtle}`}>
            <span>Speed:</span>
            {[2500, 1500, 800].map((speed) => (
              <button
                key={speed}
                type="button"
                onClick={() => setPlaySpeed(speed)}
                className={`px-1.5 py-0.5 rounded-[3px] font-mono border transition-colors ${
                  playSpeed === speed
                    ? "bg-[#1e3c73] border-[#38bdf8]/40 text-[#f0f3f8]"
                    : `${bgAction} ${borderCol} ${textMuted}`
                }`}
              >
                {speed === 2500 ? "0.5x" : speed === 1500 ? "1.0x" : "2.0x"}
              </button>
            ))}
            <span className="hidden sm:inline font-mono ml-1">
              Left / Right or Drag Slider
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
