import { useState, useEffect, useCallback } from "react";

const STORAGE_KEY = "megan_zoom";
export const MIN_ZOOM = 0.7;
export const MAX_ZOOM = 1.4;
export const ZOOM_STEP = 0.1;

function clampZoom(value: number): number {
  const rounded = Math.round(value * 10) / 10;
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, rounded));
}

export function useZoom() {
  const [zoom, setZoomState] = useState<number>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = parseFloat(saved);
        if (!Number.isNaN(parsed)) return clampZoom(parsed);
      }
    } catch {
      // Ignore storage errors
    }
    return 1.0;
  });

  const electronAPI = typeof window !== "undefined" ? (window as any).electronAPI : undefined;
  const hasNativeZoom = typeof electronAPI?.setZoomFactor === "function";

  useEffect(() => {
    if (hasNativeZoom) {
      try {
        electronAPI.setZoomFactor(zoom);
      } catch {
        // Ignore Electron webFrame errors
      }
    }
    try {
      localStorage.setItem(STORAGE_KEY, String(zoom));
    } catch {
      // Ignore storage errors
    }
  }, [zoom, hasNativeZoom, electronAPI]);

  const setZoom = useCallback((value: number) => {
    setZoomState(clampZoom(value));
  }, []);

  const zoomIn = useCallback(() => {
    setZoomState((prev) => clampZoom(prev + ZOOM_STEP));
  }, []);

  const zoomOut = useCallback(() => {
    setZoomState((prev) => clampZoom(prev - ZOOM_STEP));
  }, []);

  const resetZoom = useCallback(() => {
    setZoomState(1.0);
  }, []);

  // Keyboard shortcuts: Ctrl+Plus, Ctrl+Minus, Ctrl+0
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      if (e.key === "=" || e.key === "+") {
        e.preventDefault();
        zoomIn();
      } else if (e.key === "-" || e.key === "_") {
        e.preventDefault();
        zoomOut();
      } else if (e.key === "0") {
        e.preventDefault();
        resetZoom();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [zoomIn, zoomOut, resetZoom]);

  return {
    zoom,
    zoomPercent: Math.round(zoom * 100),
    canZoomIn: zoom < MAX_ZOOM - 0.001,
    canZoomOut: zoom > MIN_ZOOM + 0.001,
    setZoom,
    zoomIn,
    zoomOut,
    resetZoom,
    useCssZoom: !hasNativeZoom,
  };
}
