import type { ReactNode } from "react";
import {
  Monitor,
  PanelLeftOpen,
  PanelRightOpen,
  PanelRightClose,
  RotateCcw,
} from "lucide-react";
import type { CopilotInspectionPreview } from "../Copilot/FloatingCopilotOrb";

interface ScreenCopilotViewProps {
  isDark?: boolean;
  zoomControl?: ReactNode;
  inspectorOpen?: boolean;
  onToggleInspector?: () => void;
  onOpenMobileMenu?: () => void;
  orbEnabled: boolean;
  onToggleOrb: () => void;
  onResetOrbPosition: () => void;
  lastPreview?: CopilotInspectionPreview | null;
}

/**
 * Redesigned Screen Copilot view matching Megan's Obsidian/Light inset sheet theme:
 * single-line description, floating light-blue orb toggle, and optional last preview.
 */
export function ScreenCopilotView({
  isDark = true,
  zoomControl,
  inspectorOpen = false,
  onToggleInspector,
  onOpenMobileMenu,
  orbEnabled,
  onToggleOrb,
  onResetOrbPosition,
  lastPreview,
}: ScreenCopilotViewProps) {
  const bgCanvas = isDark ? "bg-[#171717]" : "bg-[#d4cfc9]";
  const bgRow = isDark ? "bg-[#1c1c1c]" : "bg-[#dcd7d1]";
  const bgAction = isDark ? "bg-[#212121]" : "bg-[#c8c2bc]";
  const bgActionHover = isDark ? "hover:bg-[#282828]" : "hover:bg-[#beb8b1]";
  const borderCol = isDark ? "border-[#c2bcb6]/18" : "border-[#0f0f0f]/20";
  const textMain = isDark ? "text-[#c2bcb6]" : "text-[#0f0f0f]";
  const textMuted = isDark ? "text-[#c2bcb6]/60" : "text-[#0f0f0f]/65";

  return (
    <div className={`relative flex flex-col flex-1 min-h-0 overflow-hidden ${bgCanvas} transition-colors`}>
      {/* Compact Top Strip matching Assistant view */}
      <div className={`h-9 flex items-center justify-between px-3 border-b ${borderCol} flex-shrink-0`}>
        <div className="flex items-center gap-2">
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
          <span className={`text-[12px] font-medium ${textMain}`}>Screen Copilot</span>
        </div>

        <div className="flex items-center gap-1.5">
          {zoomControl}
          {onToggleInspector && (
            <button
              type="button"
              onClick={onToggleInspector}
              className={`flex items-center gap-1.5 h-6 px-2 rounded-[3px] border text-[10.5px] font-medium transition-colors ${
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

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-8 sm:py-10 flex items-start justify-center">
        <div className="w-full max-w-[540px] space-y-5">
          {/* Title + 1-Line Only */}
          <div className="flex items-start gap-3">
            <div
              className={`w-9 h-9 rounded-[4px] border ${borderCol} ${bgRow} flex items-center justify-center flex-shrink-0`}
            >
              <Monitor className="w-4 h-4 text-[#38bdf8]" />
            </div>
            <div className="min-w-0">
              <h1 className={`text-[18px] font-semibold tracking-tight ${textMain}`}>
                Screen Copilot
              </h1>
              <p className={`text-[12.5px] ${textMuted} mt-0.5 truncate sm:whitespace-normal`}>
                Toggle the light-blue orb to snap any screen, describe an issue, and get guided or automated help.
              </p>
            </div>
          </div>

          {/* Floating Orb Control Card */}
          <div className={`rounded-[5px] border ${borderCol} ${bgRow} p-4 flex flex-wrap items-center justify-between gap-3`}>
            <div className="flex items-center gap-3 min-w-0">
              {/* Small Light-Blue Orb Preview */}
              <div
                className={`relative w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 transition-opacity ${
                  orbEnabled ? "opacity-100" : "opacity-55"
                }`}
                style={{
                  background:
                    "radial-gradient(circle at 32% 28%, #e0f2fe 0%, #7dd3fc 36%, #38bdf8 70%, #0284c7 100%)",
                  boxShadow: orbEnabled
                    ? "0 0 14px rgba(56, 189, 248, 0.45)"
                    : "none",
                }}
              >
                <span className="w-2 h-2 rounded-full bg-white/80 blur-[0.5px] -translate-x-1 -translate-y-1" />
              </div>

              <div>
                <div className="flex items-center gap-2">
                  <span className={`text-[13px] font-medium ${textMain}`}>
                    Floating Screen Orb
                  </span>
                  <span
                    className={`px-1.5 py-0.5 rounded-[3px] text-[10px] font-mono border ${
                      orbEnabled
                        ? "bg-[#1e3c73] border-[#38bdf8]/40 text-[#e0f2fe]"
                        : `${bgAction} ${borderCol} ${textMuted}`
                    }`}
                  >
                    {orbEnabled ? "ON" : "OFF"}
                  </span>
                </div>
                <p className={`text-[11px] ${textMuted} mt-0.5`}>
                  {orbEnabled ? "Drag anywhere • Click orb to inspect" : "Design preview ready"}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {orbEnabled && (
                <button
                  type="button"
                  onClick={onResetOrbPosition}
                  className={`h-8 px-2.5 rounded-[4px] border ${borderCol} ${bgAction} ${bgActionHover} text-[11.5px] font-medium ${textMuted} flex items-center gap-1.5 transition-colors`}
                  title="Reset orb position"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
              )}

              <button
                type="button"
                onClick={onToggleOrb}
                className={`h-8 px-3.5 rounded-[4px] border text-[12px] font-medium transition-colors flex items-center gap-2 ${
                  orbEnabled
                    ? `${bgAction} ${bgActionHover} ${borderCol} ${textMain}`
                    : "bg-[#1e3c73] hover:bg-[#274b8e] border-[#38bdf8]/40 text-[#f0f3f8]"
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    orbEnabled ? "bg-[#38bdf8] shadow-[0_0_6px_#38bdf8]" : "bg-[#7dd3fc]/70"
                  }`}
                />
                <span>{orbEnabled ? "Turn Off Orb" : "Turn On Orb"}</span>
              </button>
            </div>
          </div>

          {/* Latest Design Preview Submission (only shown after user tests the orb form) */}
          {lastPreview && (
            <div className={`rounded-[5px] border ${borderCol} ${bgRow} p-3.5 space-y-1.5`}>
              <div className="flex items-center justify-between gap-2">
                <span className={`text-[12px] font-medium ${textMain}`}>
                  {lastPreview.responseTitle}
                </span>
                <span className={`text-[10.5px] font-mono ${textMuted}`}>
                  {lastPreview.capturedAt}
                </span>
              </div>
              <p className={`text-[11.5px] ${textMuted} leading-relaxed`}>
                {lastPreview.responseBody}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
