/// <reference types="vite/client" />

export interface CopilotOrbWindowState {
  isDark: boolean;
  expanded: boolean;
  orbOffsetX: number;
  orbOffsetY: number;
  openAbove: boolean;
  alignRight: boolean;
}

export interface CopilotOrbPreviewPayload {
  id: string;
  problem: string;
  mode: "guide" | "auto";
  responseTitle: string;
  responseBody: string;
  capturedAt: string;
}

declare global {
  interface Window {
    electronAPI?: {
      isElectron: boolean;
      platform: string;
      minimize: () => void;
      maximize: () => void;
      close: () => void;
      isMaximized: () => Promise<boolean>;
      getAppVersion: () => Promise<string>;
      openExternal: (url: string) => void;
      setZoomFactor?: (factor: number) => void;
      getZoomFactor?: () => number;
      setCopilotOrbEnabled?: (enabled: boolean, isDark: boolean) => void;
      setCopilotOrbTheme?: (isDark: boolean) => void;
      resetCopilotOrbPosition?: () => void;
      dragCopilotOrbStart?: () => void;
      dragCopilotOrbMove?: (dx: number, dy: number) => void;
      setCopilotOrbExpanded?: (expanded: boolean) => void;
      submitCopilotOrbPreview?: (preview: CopilotOrbPreviewPayload) => void;
      getCopilotOrbState?: () => Promise<CopilotOrbWindowState>;
      onCopilotOrbState?: (callback: (state: CopilotOrbWindowState) => void) => () => void;
      onCopilotOrbPreview?: (callback: (preview: CopilotOrbPreviewPayload) => void) => () => void;
    };
  }
}
