import { useState, useRef, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import { X, Compass, Wand2, Send, Camera, RotateCcw } from "lucide-react";
import type { CopilotOrbWindowState } from "../../vite-env";

export type CopilotResolutionMode = "guide" | "auto";

export interface CopilotOrbPosition {
  x: number;
  y: number;
}

export interface CopilotInspectionPreview {
  id: string;
  problem: string;
  mode: CopilotResolutionMode;
  responseTitle: string;
  responseBody: string;
  capturedAt: string;
}

interface FloatingCopilotOrbProps {
  enabled: boolean;
  position: CopilotOrbPosition;
  onChangePosition: (pos: CopilotOrbPosition) => void;
  onSubmitPreview?: (item: CopilotInspectionPreview) => void;
  isDark?: boolean;
}

const ORB_SIZE = 44;
const VIEWPORT_MARGIN = 12;

export function clampOrbPosition(pos: CopilotOrbPosition): CopilotOrbPosition {
  if (typeof window === "undefined") return pos;
  const maxX = Math.max(VIEWPORT_MARGIN, window.innerWidth - ORB_SIZE - VIEWPORT_MARGIN);
  const maxY = Math.max(VIEWPORT_MARGIN, window.innerHeight - ORB_SIZE - VIEWPORT_MARGIN);
  const rawX = Number.isFinite(pos?.x) ? pos.x : window.innerWidth - ORB_SIZE - 32;
  const rawY = Number.isFinite(pos?.y) ? pos.y : window.innerHeight - ORB_SIZE - 52;
  return {
    x: Math.min(maxX, Math.max(VIEWPORT_MARGIN, rawX)),
    y: Math.min(maxY, Math.max(VIEWPORT_MARGIN, rawY)),
  };
}

function buildPreviewResult(
  problemText: string,
  mode: CopilotResolutionMode,
  capturedAt: string
): CopilotInspectionPreview {
  return mode === "guide"
    ? {
        id: `${Date.now()}`,
        problem: problemText,
        mode,
        capturedAt,
        responseTitle: "Guided Solution Preview",
        responseBody: `Megan will inspect the captured frame for "${problemText}" and walk you step-by-step through the exact fix.`,
      }
    : {
        id: `${Date.now()}`,
        problem: problemText,
        mode,
        capturedAt,
        responseTitle: "Auto-Fix Action Preview",
        responseBody: `Megan will analyze the captured frame for "${problemText}" and execute the verified fix automatically after confirmation.`,
      };
}

interface OrbVisualProps {
  capturing: boolean;
  panelOpen: boolean;
  isDragging: boolean;
  onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => void;
  onPointerMove: (e: React.PointerEvent<HTMLButtonElement>) => void;
  onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => void;
}

function CopilotOrbButton({
  capturing,
  panelOpen,
  isDragging,
  onPointerDown,
  onPointerMove,
  onPointerUp,
}: OrbVisualProps) {
  return (
    <button
      type="button"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      style={{ width: ORB_SIZE, height: ORB_SIZE }}
      aria-label="Screen Copilot Orb — drag to move, click to capture screen"
      title="Drag to move • Click to capture screen"
      className={`relative rounded-full flex items-center justify-center touch-none select-none focus:outline-none transition-transform ${
        isDragging ? "cursor-grabbing scale-105" : "cursor-grab hover:scale-105"
      }`}
    >
      {/* Outer soft light-blue glow */}
      <span
        className={`absolute inset-0 rounded-full transition-all duration-200 ${
          capturing
            ? "scale-150 bg-[#7dd3fc]/50 blur-[6px]"
            : panelOpen
            ? "scale-125 bg-[#38bdf8]/35 blur-[5px]"
            : "scale-110 bg-[#38bdf8]/25 blur-[4px]"
        }`}
      />
      {/* Crisp spherical light-blue orb body */}
      <span
        className="relative w-full h-full rounded-full border border-[#e0f2fe]/70 shadow-[0_4px_18px_rgba(56,189,248,0.45)] flex items-center justify-center overflow-hidden"
        style={{
          background:
            "radial-gradient(circle at 32% 28%, #e0f2fe 0%, #7dd3fc 34%, #38bdf8 68%, #0284c7 100%)",
        }}
      >
        <span className="w-2.5 h-2.5 rounded-full bg-white/80 blur-[1px] -translate-x-1.5 -translate-y-1.5" />
      </span>
    </button>
  );
}

interface CaptureCardProps {
  isDark: boolean;
  capturedAt: string | null;
  problem: string;
  mode: CopilotResolutionMode;
  previewResult: CopilotInspectionPreview | null;
  onChangeProblem: (val: string) => void;
  onChangeMode: (val: CopilotResolutionMode) => void;
  onResetPreview: () => void;
  onSubmit: (e: React.FormEvent) => void;
  onClose: () => void;
}

function CopilotCaptureCard({
  isDark,
  capturedAt,
  problem,
  mode,
  previewResult,
  onChangeProblem,
  onChangeMode,
  onResetPreview,
  onSubmit,
  onClose,
}: CaptureCardProps) {
  const panelBg = isDark ? "bg-[#171717]" : "bg-[#d4cfc9]";
  const innerBg = isDark ? "bg-[#1c1c1c]" : "bg-[#dcd7d1]";
  const subBg = isDark ? "bg-[#212121]" : "bg-[#c8c2bc]";
  const borderCol = isDark ? "border-[#c2bcb6]/22" : "border-[#0f0f0f]/25";
  const textMain = isDark ? "text-[#c2bcb6]" : "text-[#0f0f0f]";
  const textMuted = isDark ? "text-[#c2bcb6]/65" : "text-[#0f0f0f]/65";

  return (
    <div
      className={`rounded-[5px] border ${borderCol} ${panelBg} shadow-2xl p-3 space-y-2.5 animate-fade-in`}
    >
      {/* Compact Top Strip */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-2.5 h-2.5 rounded-full bg-[#38bdf8] shadow-[0_0_8px_rgba(56,189,248,0.8)] flex-shrink-0" />
          <span className={`text-[12px] font-semibold tracking-tight ${textMain} truncate`}>
            Screen Capture
          </span>
          {capturedAt && (
            <span
              className={`px-1.5 py-0.5 rounded-[3px] border ${borderCol} ${innerBg} text-[10px] font-mono ${textMuted}`}
            >
              {capturedAt}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          className={`w-6 h-6 rounded-[3px] flex items-center justify-center ${textMuted} hover:${textMain} ${subBg} border ${borderCol} transition-colors`}
          aria-label="Close screen capture dialog"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Placeholder Screenshot Preview Strip */}
      <div
        className={`rounded-[4px] border ${borderCol} ${innerBg} px-2.5 py-2 flex items-center justify-between gap-2`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <div
            className={`w-8 h-6 rounded-[3px] border ${borderCol} ${subBg} flex items-center justify-center flex-shrink-0`}
          >
            <Camera className="w-3.5 h-3.5 text-[#38bdf8]" />
          </div>
          <span className={`text-[11px] ${textMuted} truncate`}>Frame ready (preview mode)</span>
        </div>
        {previewResult && (
          <button
            type="button"
            onClick={onResetPreview}
            className={`flex items-center gap-1 px-1.5 py-0.5 rounded-[3px] border ${borderCol} ${subBg} text-[10px] font-medium ${textMain} transition-colors`}
          >
            <RotateCcw className="w-2.5 h-2.5" />
            <span>New</span>
          </button>
        )}
      </div>

      {!previewResult ? (
        <form onSubmit={onSubmit} className="space-y-2.5">
          <div>
            <label className={`block text-[10.5px] font-medium ${textMuted} mb-1`}>
              Describe the problem
            </label>
            <textarea
              value={problem}
              onChange={(e) => onChangeProblem(e.target.value)}
              rows={3}
              autoFocus
              placeholder="What went wrong or what should Megan handle on this screen?"
              className={`w-full px-2.5 py-2 rounded-[4px] border ${borderCol} ${innerBg} text-[12px] ${textMain} placeholder:opacity-45 focus:outline-none focus:border-[#1e3c73] resize-none transition-colors`}
            />
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => onChangeMode("guide")}
              className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-[4px] border text-[11px] font-medium transition-colors ${
                mode === "guide"
                  ? "bg-[#1e3c73] border-[#38bdf8]/45 text-[#f0f3f8]"
                  : `${innerBg} ${borderCol} ${textMuted}`
              }`}
            >
              <Compass className="w-3.5 h-3.5" />
              <span>Guide Me</span>
            </button>

            <button
              type="button"
              onClick={() => onChangeMode("auto")}
              className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-[4px] border text-[11px] font-medium transition-colors ${
                mode === "auto"
                  ? "bg-[#1e3c73] border-[#38bdf8]/45 text-[#f0f3f8]"
                  : `${innerBg} ${borderCol} ${textMuted}`
              }`}
            >
              <Wand2 className="w-3.5 h-3.5" />
              <span>Do It For Me</span>
            </button>
          </div>

          <button
            type="submit"
            disabled={!problem.trim()}
            className="w-full flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-[4px] bg-[#1e3c73] hover:bg-[#274b8e] border border-[#38bdf8]/35 text-[#f0f3f8] text-[11.5px] font-medium transition-colors disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Submit</span>
          </button>
        </form>
      ) : (
        <div className={`rounded-[4px] border ${borderCol} ${innerBg} p-2.5 space-y-1.5`}>
          <div className="flex items-center justify-between gap-2">
            <span className={`text-[11.5px] font-semibold ${textMain}`}>
              {previewResult.responseTitle}
            </span>
            <span className="px-1.5 py-0.5 rounded-[3px] bg-[#1e3c73] text-[#f0f3f8] text-[9.5px] font-medium uppercase">
              {previewResult.mode === "guide" ? "Guide" : "Auto"}
            </span>
          </div>
          <p className={`text-[11px] ${textMuted} leading-relaxed`}>{previewResult.responseBody}</p>
        </div>
      )}
    </div>
  );
}

/**
 * In-page browser fallback orb (used when running outside Electron desktop).
 */
export function FloatingCopilotOrb({
  enabled,
  position,
  onChangePosition,
  onSubmitPreview,
  isDark = true,
}: FloatingCopilotOrbProps) {
  const [panelOpen, setPanelOpen] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [capturedAt, setCapturedAt] = useState<string | null>(null);
  const [problem, setProblem] = useState("");
  const [mode, setMode] = useState<CopilotResolutionMode>("guide");
  const [previewResult, setPreviewResult] = useState<CopilotInspectionPreview | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const captureTimerRef = useRef<number | null>(null);
  const dragStateRef = useRef({
    active: false,
    moved: false,
    startX: 0,
    startY: 0,
    originX: 0,
    originY: 0,
  });

  useEffect(() => {
    if (!enabled) {
      setPanelOpen(false);
      setCapturing(false);
      setProblem("");
      setPreviewResult(null);
      if (captureTimerRef.current !== null) {
        window.clearTimeout(captureTimerRef.current);
        captureTimerRef.current = null;
      }
    }
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return;
    const handleResize = () => {
      const clamped = clampOrbPosition(position);
      if (clamped.x !== position.x || clamped.y !== position.y) {
        onChangePosition(clamped);
      }
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [enabled, position, onChangePosition]);

  useEffect(() => {
    return () => {
      if (captureTimerRef.current !== null) {
        window.clearTimeout(captureTimerRef.current);
      }
    };
  }, []);

  const triggerOrbCapture = useCallback(() => {
    if (panelOpen) {
      setPanelOpen(false);
      return;
    }

    if (captureTimerRef.current !== null) {
      window.clearTimeout(captureTimerRef.current);
    }
    setCapturing(true);
    setPreviewResult(null);
    captureTimerRef.current = window.setTimeout(() => {
      setCapturing(false);
      setCapturedAt(
        new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        })
      );
      setPanelOpen(true);
    }, 220);
  }, [panelOpen]);

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      active: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      originX: position.x,
      originY: position.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const drag = dragStateRef.current;
    if (!drag.active) return;

    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (!drag.moved && Math.hypot(dx, dy) > 4) {
      drag.moved = true;
      setIsDragging(true);
    }

    if (drag.moved) {
      onChangePosition(
        clampOrbPosition({
          x: drag.originX + dx,
          y: drag.originY + dy,
        })
      );
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    const drag = dragStateRef.current;
    if (!drag.active) return;
    drag.active = false;
    setIsDragging(false);

    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    if (!drag.moved) {
      triggerOrbCapture();
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = problem.trim();
    if (!trimmed) return;
    const stamp =
      capturedAt ||
      new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      });
    const preview = buildPreviewResult(trimmed, mode, stamp);
    setPreviewResult(preview);
    onSubmitPreview?.(preview);
  };

  if (!enabled) return null;

  const clampedPos = clampOrbPosition(position);
  const vw = typeof window !== "undefined" ? window.innerWidth : 1200;
  const vh = typeof window !== "undefined" ? window.innerHeight : 780;
  const panelWidth = Math.min(340, vw - VIEWPORT_MARGIN * 2);
  const placeLeft =
    clampedPos.x > vw / 2
      ? Math.max(VIEWPORT_MARGIN, clampedPos.x + ORB_SIZE - panelWidth)
      : Math.min(vw - panelWidth - VIEWPORT_MARGIN, clampedPos.x);
  const openAbove = clampedPos.y > vh / 2;
  const popoverStyle: React.CSSProperties = openAbove
    ? {
        left: placeLeft,
        bottom: Math.max(VIEWPORT_MARGIN, vh - clampedPos.y + 10),
        width: panelWidth,
      }
    : {
        left: placeLeft,
        top: clampedPos.y + ORB_SIZE + 10,
        width: panelWidth,
      };

  const content = (
    <div className="fixed inset-0 pointer-events-none z-[9999]">
      <div
        style={{
          transform: `translate3d(${clampedPos.x}px, ${clampedPos.y}px, 0)`,
        }}
        className="pointer-events-auto fixed left-0 top-0"
      >
        <CopilotOrbButton
          capturing={capturing}
          panelOpen={panelOpen}
          isDragging={isDragging}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
        />
      </div>

      {panelOpen && (
        <div style={popoverStyle} className="pointer-events-auto fixed">
          <CopilotCaptureCard
            isDark={isDark}
            capturedAt={capturedAt}
            problem={problem}
            mode={mode}
            previewResult={previewResult}
            onChangeProblem={setProblem}
            onChangeMode={setMode}
            onResetPreview={() => setPreviewResult(null)}
            onSubmit={handleSubmit}
            onClose={() => setPanelOpen(false)}
          />
        </div>
      )}
    </div>
  );

  if (typeof document !== "undefined") {
    return createPortal(content, document.body);
  }
  return content;
}

/**
 * Dedicated Electron always-on-top transparent floating orb window (?window=copilot-orb).
 * Remains pinned over the Windows desktop even when the main Megan window is minimized.
 */
export function DesktopCopilotOrbWindow() {
  const [winState, setWinState] = useState<CopilotOrbWindowState>({
    isDark: true,
    expanded: false,
    orbOffsetX: 0,
    orbOffsetY: 0,
    openAbove: true,
    alignRight: true,
  });
  const [capturing, setCapturing] = useState(false);
  const [capturedAt, setCapturedAt] = useState<string | null>(null);
  const [problem, setProblem] = useState("");
  const [mode, setMode] = useState<CopilotResolutionMode>("guide");
  const [previewResult, setPreviewResult] = useState<CopilotInspectionPreview | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const captureTimerRef = useRef<number | null>(null);
  const dragRef = useRef({
    active: false,
    moved: false,
    startScreenX: 0,
    startScreenY: 0,
  });

  useEffect(() => {
    let mounted = true;
    void window.electronAPI?.getCopilotOrbState?.().then((initial) => {
      if (mounted && initial) setWinState(initial);
    });
    const unsub = window.electronAPI?.onCopilotOrbState?.((next) => {
      setWinState(next);
    });
    return () => {
      mounted = false;
      unsub?.();
      if (captureTimerRef.current !== null) {
        window.clearTimeout(captureTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && winState.expanded) {
        window.electronAPI?.setCopilotOrbExpanded?.(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [winState.expanded]);

  const toggleExpandCapture = useCallback(() => {
    if (winState.expanded) {
      window.electronAPI?.setCopilotOrbExpanded?.(false);
      return;
    }

    if (captureTimerRef.current !== null) {
      window.clearTimeout(captureTimerRef.current);
    }
    setCapturing(true);
    setPreviewResult(null);
    captureTimerRef.current = window.setTimeout(() => {
      setCapturing(false);
      setCapturedAt(
        new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        })
      );
      window.electronAPI?.setCopilotOrbExpanded?.(true);
    }, 220);
  }, [winState.expanded]);

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    window.electronAPI?.dragCopilotOrbStart?.();
    dragRef.current = {
      active: true,
      moved: false,
      startScreenX: e.screenX,
      startScreenY: e.screenY,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    if (!drag.active) return;

    const dx = e.screenX - drag.startScreenX;
    const dy = e.screenY - drag.startScreenY;
    if (!drag.moved && Math.hypot(dx, dy) > 4) {
      drag.moved = true;
      setIsDragging(true);
    }

    if (drag.moved) {
      window.electronAPI?.dragCopilotOrbMove?.(dx, dy);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    if (!drag.active) return;
    drag.active = false;
    setIsDragging(false);

    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    if (!drag.moved) {
      toggleExpandCapture();
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = problem.trim();
    if (!trimmed) return;
    const stamp =
      capturedAt ||
      new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      });
    const preview = buildPreviewResult(trimmed, mode, stamp);
    setPreviewResult(preview);
    window.electronAPI?.submitCopilotOrbPreview?.(preview);
  };

  const orbLeft = winState.expanded ? winState.orbOffsetX : 0;
  const orbTop = winState.expanded ? winState.orbOffsetY : 0;

  const cardStyle: React.CSSProperties = {
    width: 340,
    ...(winState.alignRight ? { right: 10 } : { left: 10 }),
    ...(winState.openAbove
      ? { bottom: Math.max(8, 388 - orbTop + 4) }
      : { top: orbTop + 68 + 4 }),
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-transparent select-none">
      {/* 68x68 transparent orb slot keeps 12px margin for outer glow */}
      <div
        style={{ left: orbLeft, top: orbTop, width: 68, height: 68 }}
        className="absolute flex items-center justify-center"
      >
        <CopilotOrbButton
          capturing={capturing}
          panelOpen={winState.expanded}
          isDragging={isDragging}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
        />
      </div>

      {winState.expanded && (
        <div style={cardStyle} className="absolute">
          <CopilotCaptureCard
            isDark={winState.isDark}
            capturedAt={capturedAt}
            problem={problem}
            mode={mode}
            previewResult={previewResult}
            onChangeProblem={setProblem}
            onChangeMode={setMode}
            onResetPreview={() => setPreviewResult(null)}
            onSubmit={handleSubmit}
            onClose={() => window.electronAPI?.setCopilotOrbExpanded?.(false)}
          />
        </div>
      )}
    </div>
  );
}
