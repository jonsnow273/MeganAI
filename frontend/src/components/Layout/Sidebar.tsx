import { useEffect, useState, useCallback } from "react";
import {
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Monitor,
  Clock,
  FileText,
  Zap,
  MoreVertical,
  Trash2,
  User,
  LogOut,
  LogIn,
  MessageSquare,
  Headphones,
  Search,
  Sun,
  Moon,
} from "lucide-react";
import { MeganMark } from "../Brand/MeganMark";

const API = "http://localhost:8000";

interface Session {
  session_id: string;
  created_at: string;
  message_count: number;
  preview: string;
}

type View = "chat" | "copilot" | "timemachine" | "standup" | "macros";

interface Props {
  collapsed: boolean;
  onToggle: () => void;
  currentSessionId: string | null;
  currentView: View;
  onNewChat: () => void;
  onSelectSession: (sessionId: string) => void;
  onNavigate: (view: View) => void;
  currentUser?: { username: string; display_name?: string } | null;
  onOpenAuth: () => void;
  onLogout: () => void;
  onOpenVoiceMode?: () => void;
  onOpenPalette?: () => void;
  isDark?: boolean;
  onToggleTheme?: () => void;
}

const FEATURES: { id: View; label: string; icon: typeof Monitor; badge?: string }[] = [
  { id: "copilot", label: "Screen Copilot", icon: Monitor, badge: "Vision" },
  { id: "timemachine", label: "Time Machine", icon: Clock },
  { id: "standup", label: "Standup", icon: FileText },
  { id: "macros", label: "Macros", icon: Zap },
];

function formatRelative(iso: string): string {
  try {
    const diff = Date.now() - new Date(iso).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return "now";
    if (mins < 60) return `${mins}m`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h`;
    const days = Math.floor(hrs / 24);
    if (days < 7) return `${days}d`;
    return new Date(iso).toLocaleDateString([], { month: "short", day: "numeric" });
  } catch {
    return "";
  }
}

function generateTitle(preview: string): string {
  if (!preview || preview.trim().length === 0) return "New conversation";
  const cleaned = preview.trim().slice(0, 46);
  return cleaned.length < preview.trim().length ? `${cleaned}...` : cleaned;
}

function getAuthHeader(): Record<string, string> {
  const token = localStorage.getItem("megan_token");
  if (token) {
    return { Authorization: `Bearer ${token}` };
  }
  return {};
}

export function Sidebar({
  collapsed,
  onToggle,
  currentSessionId,
  currentView,
  onNewChat,
  onSelectSession,
  onNavigate,
  currentUser,
  onOpenAuth,
  onLogout,
  onOpenVoiceMode,
  onOpenPalette,
  isDark = true,
  onToggleTheme,
}: Props) {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(false);
  const [menuOpen, setMenuOpen] = useState<string | null>(null);

  const fetchSessions = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API}/api/chat/sessions`, {
        headers: getAuthHeader(),
      });
      if (res.ok) {
        const data = await res.json();
        setSessions(Array.isArray(data) ? data : []);
      }
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!collapsed) fetchSessions();
  }, [collapsed, fetchSessions, currentSessionId, currentUser]);

  const handleDelete = async (e: React.MouseEvent, sessionId: string) => {
    e.stopPropagation();
    try {
      const res = await fetch(`${API}/api/chat/sessions/${sessionId}`, {
        method: "DELETE",
        headers: getAuthHeader(),
      });
      if (res.ok) {
        setSessions((prev) => prev.filter((s) => s.session_id !== sessionId));
        if (currentSessionId === sessionId) {
          onNewChat();
        }
      }
    } catch {
      // silent
    } finally {
      setMenuOpen(null);
    }
  };

  if (collapsed) {
    return (
      <aside className="w-[60px] flex flex-col items-center py-3 bg-ag-sidebar border-r border-ag-border h-full flex-shrink-0 transition-all duration-200">
        <button
          onClick={onToggle}
          className="w-9 h-9 rounded-xl flex items-center justify-center text-ag-secondary hover:text-ag-primary hover:bg-ag-hover transition-colors mb-2.5"
          title="Expand sidebar"
        >
          <PanelLeftOpen className="w-4 h-4" />
        </button>

        <button
          onClick={onNewChat}
          className="w-9 h-9 rounded-xl flex items-center justify-center bg-ag-panel hover:bg-ag-hover border border-ag-border hover:border-ag-accent/50 text-ag-accent transition-colors mb-3"
          title="New conversation"
        >
          <Plus className="w-4 h-4" />
        </button>

        <div className="flex flex-col gap-1.5 flex-1 w-full px-2">
          <button
            onClick={() => onNavigate("chat")}
            className={`w-full h-9 rounded-xl flex items-center justify-center transition-colors ${
              currentView === "chat"
                ? "bg-ag-accent/15 text-ag-accent border border-ag-accent/30"
                : "text-ag-secondary hover:text-ag-primary hover:bg-ag-hover"
            }`}
            title="Assistant Chat"
          >
            <MessageSquare className="w-4 h-4" />
          </button>

          {onOpenVoiceMode && (
            <button
              onClick={onOpenVoiceMode}
              className="w-full h-9 rounded-xl flex items-center justify-center text-ag-secondary hover:text-ag-accent hover:bg-ag-hover transition-colors"
              title="Voice Live Mode"
            >
              <Headphones className="w-4 h-4" />
            </button>
          )}

          {FEATURES.map((item) => {
            const Icon = item.icon;
            const isActive = currentView === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onNavigate(item.id)}
                className={`w-full h-9 rounded-xl flex items-center justify-center transition-colors ${
                  isActive
                    ? "bg-ag-accent/15 text-ag-accent border border-ag-accent/30"
                    : "text-ag-secondary hover:text-ag-primary hover:bg-ag-hover"
                }`}
                title={item.label}
              >
                <Icon className="w-4 h-4" />
              </button>
            );
          })}
        </div>

        {onToggleTheme && (
          <button
            onClick={onToggleTheme}
            className="w-9 h-9 rounded-xl flex items-center justify-center text-ag-secondary hover:text-ag-primary hover:bg-ag-hover transition-colors mb-1.5"
            title={isDark ? "Switch to Light theme" : "Switch to Dark theme"}
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        )}

        <button
          onClick={onOpenAuth}
          className="w-9 h-9 rounded-xl flex items-center justify-center text-ag-secondary hover:text-ag-primary hover:bg-ag-hover transition-colors"
          title={currentUser ? currentUser.username : "Sign In / Register"}
        >
          <User className="w-4 h-4" />
        </button>
      </aside>
    );
  }

  return (
    <aside className="w-[260px] flex flex-col bg-ag-sidebar border-r border-ag-border h-full flex-shrink-0 transition-all duration-200 select-none">
      {/* Top Brand Bar */}
      <div className="flex items-center justify-between px-3.5 py-3 border-b border-ag-border flex-shrink-0">
        <div className="flex items-center gap-2.5">
          <MeganMark size={26} />
          <div className="flex items-center gap-1.5">
            <span className="text-[13px] font-semibold text-ag-primary tracking-tight">
              Megan
            </span>
            <span className="px-1.5 py-0.5 rounded-md text-[9px] font-mono bg-ag-panel border border-ag-border text-ag-muted">
              Desktop
            </span>
          </div>
        </div>
        <button
          onClick={onToggle}
          className="w-7 h-7 rounded-lg flex items-center justify-center text-ag-muted hover:text-ag-primary hover:bg-ag-hover transition-colors"
          aria-label="Collapse sidebar"
          title="Collapse sidebar"
        >
          <PanelLeftClose className="w-4 h-4" />
        </button>
      </div>

      {/* Quick Command Search & New Conversation */}
      <div className="p-3 space-y-2 flex-shrink-0">
        {onOpenPalette && (
          <button
            onClick={onOpenPalette}
            className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-ag-panel border border-ag-border hover:border-ag-strong text-[11px] text-ag-muted hover:text-ag-secondary transition-colors"
          >
            <span className="flex items-center gap-2">
              <Search className="w-3.5 h-3.5" />
              <span>Command palette...</span>
            </span>
            <kbd className="px-1.5 py-0.5 rounded bg-ag-elevated border border-ag-border text-[9px] font-mono text-ag-muted">
              Ctrl+K
            </kbd>
          </button>
        )}

        <button
          onClick={onNewChat}
          className="w-full flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl bg-ag-elevated hover:bg-ag-hover border border-ag-border hover:border-ag-accent/50 text-ag-primary text-xs font-medium transition-all active:scale-[0.99]"
        >
          <Plus className="w-3.5 h-3.5 text-ag-accent" />
          <span>New Conversation</span>
        </button>
      </div>

      {/* Workspace Navigation */}
      <div className="px-2.5 pb-2 flex flex-col gap-0.5 flex-shrink-0">
        <div className="px-2.5 py-1 text-[10px] font-mono font-medium text-ag-muted uppercase tracking-wider">
          Workspace
        </div>

        <button
          onClick={() => onNavigate("chat")}
          className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-xl text-xs transition-colors ${
            currentView === "chat"
              ? "bg-ag-accent/12 text-ag-primary font-medium border border-ag-accent/25"
              : "text-ag-secondary hover:text-ag-primary hover:bg-ag-hover/70 border border-transparent"
          }`}
        >
          <MessageSquare
            className={`w-3.5 h-3.5 ${currentView === "chat" ? "text-ag-accent" : "text-ag-muted"}`}
          />
          <span>Assistant</span>
        </button>

        {onOpenVoiceMode && (
          <button
            onClick={onOpenVoiceMode}
            className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-xs transition-colors text-ag-secondary hover:text-ag-primary hover:bg-ag-hover/70 border border-transparent"
          >
            <div className="flex items-center gap-2.5">
              <Headphones className="w-3.5 h-3.5 text-ag-accent flex-shrink-0" />
              <span>Voice Live</span>
            </div>
            <span className="flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9px] font-mono bg-ag-accent/12 text-ag-accent border border-ag-accent/25">
              <span className="w-1.5 h-1.5 rounded-full bg-ag-accent animate-pulse" />
              Live
            </span>
          </button>
        )}

        {FEATURES.map((item) => {
          const Icon = item.icon;
          const isActive = currentView === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-xs transition-colors ${
                isActive
                  ? "bg-ag-accent/12 text-ag-primary font-medium border border-ag-accent/25"
                  : "text-ag-secondary hover:text-ag-primary hover:bg-ag-hover/70 border border-transparent"
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Icon
                  className={`w-3.5 h-3.5 flex-shrink-0 ${isActive ? "text-ag-accent" : "text-ag-muted"}`}
                />
                <span>{item.label}</span>
              </div>
              {item.badge && (
                <span className="px-1.5 py-0.5 rounded text-[9px] font-mono bg-ag-panel border border-ag-border text-ag-secondary">
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Recent Threads */}
      <div className="flex-1 overflow-y-auto px-2.5 py-2 space-y-0.5 border-t border-ag-border/60 mt-1">
        <div className="px-2.5 py-1 text-[10px] font-mono font-medium text-ag-muted uppercase tracking-wider flex items-center justify-between">
          <span>Conversations</span>
          {loading && <span className="text-[9px] lowercase">sync...</span>}
        </div>

        {sessions.length === 0 && !loading && (
          <div className="px-3 py-6 text-[11px] text-ag-muted text-center">
            No conversations yet
          </div>
        )}

        {sessions.map((session) => {
          const isActive = currentSessionId === session.session_id && currentView === "chat";
          const title = generateTitle(session.preview);
          const relTime = formatRelative(session.created_at);

          return (
            <div key={session.session_id} className="relative group">
              <button
                onClick={() => onSelectSession(session.session_id)}
                className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl text-xs transition-colors ${
                  isActive
                    ? "bg-ag-accent/12 text-ag-primary font-medium border border-ag-accent/25"
                    : "text-ag-secondary hover:text-ag-primary hover:bg-ag-hover/60 border border-transparent"
                }`}
              >
                <span className="truncate flex-1 text-left">{title}</span>
                <span className="text-[10px] font-mono text-ag-muted flex-shrink-0 group-hover:opacity-0 transition-opacity">
                  {relTime}
                </span>
              </button>

              <button
                onClick={() => setMenuOpen(menuOpen === session.session_id ? null : session.session_id)}
                className="absolute right-1.5 top-1.5 w-5 h-5 rounded flex items-center justify-center text-ag-muted hover:text-ag-primary hover:bg-ag-hover opacity-0 group-hover:opacity-100 transition-opacity"
                aria-label="Conversation options"
              >
                <MoreVertical className="w-3 h-3" />
              </button>

              {menuOpen === session.session_id && (
                <div className="absolute right-2 top-8 bg-ag-panel border border-ag-strong rounded-xl shadow-ag-panel py-1 z-20 min-w-[115px] animate-fade-in">
                  <button
                    onClick={(e) => handleDelete(e, session.session_id)}
                    className="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-red-400 hover:bg-red-500/10 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete</span>
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Bottom Footer: Appearance + Account */}
      <div className="p-2.5 border-t border-ag-border bg-ag-sidebar space-y-2 flex-shrink-0">
        {onToggleTheme && (
          <div className="flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-ag-panel border border-ag-border text-[11px]">
            <span className="text-ag-secondary font-medium">Appearance</span>
            <button
              onClick={onToggleTheme}
              className="flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-ag-elevated hover:bg-ag-hover border border-ag-border text-ag-primary transition-colors font-mono text-[10px]"
            >
              {isDark ? (
                <>
                  <Moon className="w-3 h-3 text-ag-accent" />
                  <span>Obsidian</span>
                </>
              ) : (
                <>
                  <Sun className="w-3 h-3 text-amber-500" />
                  <span>Daylight</span>
                </>
              )}
            </button>
          </div>
        )}

        {currentUser ? (
          <div className="flex items-center justify-between p-2 rounded-xl bg-ag-panel border border-ag-border">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-7 h-7 rounded-lg bg-ag-accent/15 border border-ag-accent/30 flex items-center justify-center text-ag-accent flex-shrink-0 font-semibold text-[11px]">
                {currentUser.username.slice(0, 2).toUpperCase()}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-medium text-ag-primary truncate">
                  {currentUser.display_name || currentUser.username}
                </div>
                <div className="text-[10px] font-mono text-ag-muted truncate">
                  @{currentUser.username}
                </div>
              </div>
            </div>

            <button
              onClick={onLogout}
              className="w-7 h-7 rounded-lg flex items-center justify-center text-ag-muted hover:text-red-400 hover:bg-ag-hover transition-colors"
              title="Sign out"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <button
            onClick={onOpenAuth}
            className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-ag-panel border border-ag-border hover:border-ag-accent/50 text-ag-secondary hover:text-ag-primary transition-all text-xs font-medium"
          >
            <div className="flex items-center gap-2">
              <LogIn className="w-3.5 h-3.5 text-ag-accent" />
              <span>Sign In / Account</span>
            </div>
            <span className="text-[9px] font-mono text-ag-muted">Alt+Space</span>
          </button>
        )}
      </div>
    </aside>
  );
}
