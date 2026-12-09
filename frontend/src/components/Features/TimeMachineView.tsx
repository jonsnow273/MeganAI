import type { ReactNode } from "react";
import { VisualTimeMachine } from "../Memory/VisualTimeMachine";

interface TimeMachineViewProps {
  isDark?: boolean;
  zoomControl?: ReactNode;
  inspectorOpen?: boolean;
  onToggleInspector?: () => void;
  onOpenMobileMenu?: () => void;
}

/**
 * Time Machine workspace view rendering the embedded VisualTimeMachine scrubber
 * inside Megan's Obsidian/Light inset layout.
 */
export function TimeMachineView({
  isDark = true,
  zoomControl,
  inspectorOpen = false,
  onToggleInspector,
  onOpenMobileMenu,
}: TimeMachineViewProps) {
  return (
    <VisualTimeMachine
      isDark={isDark}
      zoomControl={zoomControl}
      inspectorOpen={inspectorOpen}
      onToggleInspector={onToggleInspector}
      onOpenMobileMenu={onOpenMobileMenu}
    />
  );
}
