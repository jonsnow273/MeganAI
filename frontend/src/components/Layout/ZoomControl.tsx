import { useState, useRef, useEffect } from "react";
import { ZoomIn, ZoomOut, Minus, Plus, RotateCcw } from "lucide-react";

interface Props {
  zoom: number;
  zoomPercent: number;
  canZoomIn: boolean;
  canZoomOut: boolean;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetZoom: () => void;
  isDark?: boolean;
}

/**
 * Compact top-right zoom selector modeled after Chrome's page-zoom control.
 * Opens a minimal popover with -, percentage readout, +, and Reset.
 */
export function ZoomControl({
  zoom,
  zoomPercent,
  canZoomIn,
  canZoomOut,
  onZoomIn,
  onZoomOut,
  onResetZoom,
  isDark = true,
}: Props) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  const isAdjusted = zoomPercent !== 100;
  const TriggerIcon = zoom < 1 ? ZoomOut : ZoomIn;

  const btnBase = isDark
    ? "bg-[#1c1c1c] border-[#c2bcb6]/18 text-[#c2bcb6] hover:border-[#1e3c73]"
    : "bg-[#dcd7d1] border-[#0f0f0f]/20 text-[#0f0f0f] hover:border-[#1e3c73]";

  const popBg = isDark
    ? "bg-[#161616] border-[#c2bcb6]/22 text-[#c2bcb6]"
    : "bg-[#dcd7d1] border-[#0f0f0f]/25 text-[#0f0f0f]";

  const stepBtnBg = isDark
    ? "bg-[#222222] hover:bg-[#2c2c2c] border-[#c2bcb6]/18 text-[#c2bcb6]"
    : "bg-[#cbc5be] hover:bg-[#bfb8b0] border-[#0f0f0f]/20 text-[#0f0f0f]";

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`flex items-center gap-1 h-6 px-1.5 rounded-[3px] border text-[10.5px] font-medium transition-colors ${
          open || isAdjusted
            ? "bg-[#1e3c73] border-[#c2bcb6]/30 text-[#c2bcb6]"
            : btnBase
        }`}
        title={`Adjust UI zoom (${zoomPercent}%) · Ctrl+ / Ctrl- / Ctrl+0`}
        aria-label="Adjust zoom"
      >
        <TriggerIcon className="w-3.5 h-3.5" />
        {isAdjusted && (
          <span className="font-mono text-[10px] tabular-nums">{zoomPercent}%</span>
        )}
      </button>

      {open && (
        <div
          className={`absolute right-0 top-full mt-1.5 z-50 ${popBg} border rounded-[4px] shadow-xl p-1.5 flex items-center gap-1 whitespace-nowrap`}
        >
          <button
            type="button"
            onClick={onZoomOut}
            disabled={!canZoomOut}
            className={`w-6 h-6 rounded-[3px] border flex items-center justify-center transition-colors disabled:opacity-35 disabled:cursor-not-allowed ${stepBtnBg}`}
            title="Zoom out (Ctrl+-)"
            aria-label="Zoom out"
          >
            <Minus className="w-3 h-3" />
          </button>

          <span className="min-w-[44px] text-center font-mono text-[11px] font-medium tabular-nums select-none">
            {zoomPercent}%
          </span>

          <button
            type="button"
            onClick={onZoomIn}
            disabled={!canZoomIn}
            className={`w-6 h-6 rounded-[3px] border flex items-center justify-center transition-colors disabled:opacity-35 disabled:cursor-not-allowed ${stepBtnBg}`}
            title="Zoom in (Ctrl+=)"
            aria-label="Zoom in"
          >
            <Plus className="w-3 h-3" />
          </button>

          <div
            className={`w-px h-4 mx-0.5 ${
              isDark ? "bg-[#c2bcb6]/18" : "bg-[#0f0f0f]/20"
            }`}
          />

          <button
            type="button"
            onClick={onResetZoom}
            disabled={!isAdjusted}
            className={`h-6 px-2 rounded-[3px] border text-[10.5px] font-medium flex items-center gap-1 transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${stepBtnBg}`}
            title="Reset zoom to 100% (Ctrl+0)"
          >
            <RotateCcw className="w-2.5 h-2.5" />
            <span>Reset</span>
          </button>
        </div>
      )}
    </div>
  );
}
