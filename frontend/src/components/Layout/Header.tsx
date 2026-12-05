import { PanelLeftOpen, PanelLeftClose } from "lucide-react";

interface Props {
  sidebarCollapsed: boolean;
  onToggleSidebar: () => void;
  title?: string;
}

export function Header({ sidebarCollapsed, onToggleSidebar, title }: Props) {
  return (
    <header className="h-12 flex items-center justify-between px-4 border-b border-ag-border bg-ag-sidebar flex-shrink-0 z-10">
      <div className="flex items-center gap-3">
        <button
          onClick={onToggleSidebar}
          className="w-8 h-8 rounded-lg flex items-center justify-center text-ag-secondary hover:text-ag-primary hover:bg-ag-hover transition-colors"
          aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {sidebarCollapsed ? (
            <PanelLeftOpen className="w-4 h-4" />
          ) : (
            <PanelLeftClose className="w-4 h-4" />
          )}
        </button>

        {title ? (
          <span className="text-xs md:text-sm text-ag-primary font-medium truncate max-w-md">
            {title}
          </span>
        ) : (
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-ag-primary tracking-tight">Megan</span>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-ag-accent/12 text-ag-accent border border-ag-accent/25">
              Gateway Ready
            </span>
          </div>
        )}
      </div>

      <div className="flex items-center gap-2">
        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-[11px] font-mono text-emerald-400">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
          <span>Online</span>
        </div>
      </div>
    </header>
  );
}
