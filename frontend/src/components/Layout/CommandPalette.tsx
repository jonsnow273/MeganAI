import { useState, useEffect, useRef, useMemo } from "react";
import {
  Search,
  Plus,
  MessageSquare,
  Monitor,
  Clock,
  FileText,
  Zap,
  Headphones,
  PanelRight,
  Sun,
  Moon,
  Sparkles,
  Terminal,
  X,
} from "lucide-react";

type View = "chat" | "copilot" | "timemachine" | "standup" | "macros";

export interface PaletteAction {
  id: string;
  label: string;
  description: string;
  category: "Navigation" | "Workflows" | "Workspace";
  shortcut?: string;
  icon: typeof Search;
  run: () => void;
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onNewChat: () => void;
  onNavigate: (view: View) => void;
  onOpenVoiceMode: () => void;
  onToggleInspector: () => void;
  onToggleTheme: () => void;
  isDark: boolean;
  onQuickPrompt: (prompt: string) => void;
}

export function CommandPalette({
  isOpen,
  onClose,
  onNewChat,
  onNavigate,
  onOpenVoiceMode,
  onToggleInspector,
  onToggleTheme,
  isDark,
  onQuickPrompt,
}: Props) {
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const actions: PaletteAction[] = useMemo(
    () => [
      {
        id: "new-chat",
        label: "New Conversation",
        description: "Start a fresh chat thread with Megan",
        category: "Workflows",
        shortcut: "N",
        icon: Plus,
        run: () => {
          onNewChat();
          onClose();
        },
      },
      {
        id: "voice-mode",
        label: "Launch Voice Live Mode",
        description: "Open real-time hands-free neural speech orb",
        category: "Workflows",
        icon: Headphones,
        run: () => {
          onClose();
          onOpenVoiceMode();
        },
      },
      {
        id: "toggle-inspector",
        label: "Toggle Workspace Inspector",
        description: "Show or hide right auxiliary pane (Focus, Git, Screen Copilot)",
        category: "Workspace",
        shortcut: "Ctrl+.",
        icon: PanelRight,
        run: () => {
          onToggleInspector();
          onClose();
        },
      },
      {
        id: "toggle-theme",
        label: isDark ? "Switch to Daylight Light Theme" : "Switch to Obsidian Dark Theme",
        description: "Change workspace appearance across all panels",
        category: "Workspace",
        icon: isDark ? Sun : Moon,
        run: () => {
          onToggleTheme();
          onClose();
        },
      },
      {
        id: "nav-chat",
        label: "Go to Assistant Chat",
        description: "Main conversational and command canvas",
        category: "Navigation",
        icon: MessageSquare,
        run: () => {
          onNavigate("chat");
          onClose();
        },
      },
      {
        id: "nav-copilot",
        label: "Go to Screen Copilot",
        description: "Capture active desktop monitor and run multimodal vision diagnosis",
        category: "Navigation",
        icon: Monitor,
        run: () => {
          onNavigate("copilot");
          onClose();
        },
      },
      {
        id: "nav-timemachine",
        label: "Go to Visual Time Machine",
        description: "Scrub historical screen timeline and search OCR text",
        category: "Navigation",
        icon: Clock,
        run: () => {
          onNavigate("timemachine");
          onClose();
        },
      },
      {
        id: "nav-standup",
        label: "Go to Daily Standup",
        description: "Synthesize Git commits, Focus sessions, and Memory into a report",
        category: "Navigation",
        icon: FileText,
        run: () => {
          onNavigate("standup");
          onClose();
        },
      },
      {
        id: "nav-macros",
        label: "Go to Workflow Macros",
        description: "Manage and execute automated multi-step desktop sequences",
        category: "Navigation",
        icon: Zap,
        run: () => {
          onNavigate("macros");
          onClose();
        },
      },
      {
        id: "prompt-vscode",
        label: "Open VS Code on Desktop",
        description: "Dispatch OS automation to launch editor",
        category: "Workflows",
        icon: Terminal,
        run: () => {
          onNavigate("chat");
          onQuickPrompt("can u please open vs code for me");
          onClose();
        },
      },
      {
        id: "prompt-takeover",
        label: "Trigger Presentation Takeover",
        description: "Run Megan introduction speech",
        category: "Workflows",
        icon: Sparkles,
        run: () => {
          onNavigate("chat");
          onQuickPrompt("hey megan, take over");
          onClose();
        },
      },
    ],
    [isDark, onClose, onNavigate, onNewChat, onOpenVoiceMode, onQuickPrompt, onToggleInspector, onToggleTheme]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return actions;
    return actions.filter(
      (a) =>
        a.label.toLowerCase().includes(q) ||
        a.description.toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q)
    );
  }, [actions, query]);

  useEffect(() => {
    if (isOpen) {
      setQuery("");
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [isOpen]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setSelectedIndex((prev) => (filtered.length > 0 ? (prev + 1) % filtered.length : 0));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setSelectedIndex((prev) =>
          filtered.length > 0 ? (prev - 1 + filtered.length) % filtered.length : 0
        );
      } else if (e.key === "Enter" && filtered[selectedIndex]) {
        e.preventDefault();
        filtered[selectedIndex].run();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [isOpen, filtered, selectedIndex, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4 bg-black/60 backdrop-blur-sm animate-fade-in"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-ag-panel border border-ag-strong rounded-2xl shadow-ag-panel overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input Row */}
        <div className="flex items-center gap-3 px-4 py-3 border-b border-ag-border">
          <Search className="w-4 h-4 text-ag-accent flex-shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search views, workflows, or commands..."
            className="flex-1 bg-transparent text-sm text-ag-primary placeholder-ag-muted focus:outline-none"
          />
          <button
            onClick={onClose}
            className="p-1 rounded-md text-ag-muted hover:text-ag-primary hover:bg-ag-hover transition-colors"
            aria-label="Close palette"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Results */}
        <div className="max-h-80 overflow-y-auto p-2 space-y-0.5">
          {filtered.length === 0 ? (
            <div className="py-10 text-center text-xs text-ag-muted">
              No matching commands found.
            </div>
          ) : (
            filtered.map((item, idx) => {
              const Icon = item.icon;
              const isSelected = idx === selectedIndex;
              return (
                <button
                  key={item.id}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  onClick={item.run}
                  className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-left transition-colors ${
                    isSelected
                      ? "bg-ag-accent/15 text-ag-primary border border-ag-accent/30"
                      : "text-ag-secondary hover:bg-ag-elevated border border-transparent"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 ${
                        isSelected
                          ? "bg-ag-accent text-white"
                          : "bg-ag-elevated text-ag-secondary border border-ag-border"
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-ag-primary truncate">
                        {item.label}
                      </div>
                      <div className="text-[11px] text-ag-muted truncate">
                        {item.description}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <span className="text-[10px] font-mono text-ag-muted uppercase">
                      {item.category}
                    </span>
                    {item.shortcut && (
                      <kbd className="px-1.5 py-0.5 rounded bg-ag-elevated border border-ag-border text-[10px] font-mono text-ag-secondary">
                        {item.shortcut}
                      </kbd>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Footer Hint */}
        <div className="px-4 py-2 border-t border-ag-border bg-ag-sidebar/60 flex items-center justify-between text-[10px] text-ag-muted font-mono">
          <span>Use Up/Down arrows and Enter to execute</span>
          <span>ESC to close</span>
        </div>
      </div>
    </div>
  );
}
