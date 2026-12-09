import { useState } from "react";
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
import type { SessionItem } from "../../hooks/useSessions";

type View = "chat" | "copilot" | "timemachine" | "standup" | "macros";

interface Props {
  collapsed: boolean;
  onToggle: () => void;
  sessions: SessionItem[];
  sessionsLoading?: boolean;
  onDeleteSession: (sessionId: string) => Promise<boolean>;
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
  onSetTheme?: (mode: "dark" | "light") => void;
}

const FEATURES: { id: View; label: string; icon: typeof Monitor; badge?: string }[] = [
  { id: "copilot", label: "Screen Copilot", icon: Monitor, badge: "Vision" },
  { id: "timemachine", label: "Time Machine", icon: Clock },
  { id: "standup", label: "Standup", icon: FileText },
  { id: "macros", label: "Macros", icon: Zap },
];

function formatDateGroup(iso: string): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "Recent";
    return d.toLocaleDateString([], { month: "short", day: "numeric" });
  } catch {
    return "Recent";
  }
}

function generateTitle(preview: string): string {
  if (!preview || preview.trim().length === 0) return "New conversation";
  const cleaned = preview.trim().slice(0, 42);
  return cleaned.length < preview.trim().length ? `${cleaned}...` : cleaned;
}

export function Sidebar({
  collapsed,
  onToggle,
  sessions,
  sessionsLoading = false,
  onDeleteSession,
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
  onSetTheme,
}: Props) {
  const [menuOpen, setMenuOpen] = useState<string | null>(null);

  const handleDelete = async (e: React.MouseEvent, sessionId: string) => {
    e.stopPropagation();
    const ok = await onDeleteSession(sessionId);
    if (ok && currentSessionId === sessionId) {
      onNewChat();
    }
    setMenuOpen(null);
  };

  // Strict palette helpers (#0f0f0f, #c2bcb6, #1e3c73)
  const bgSidebar = isDark ? "bg-[#0f0f0f]" : "bg-[#c2bcb6]";
  const bgSurface = isDark ? "bg-[#151515]" : "bg-[#b6afa8]";
  const bgHover = isDark ? "hover:bg-[#1b1b1b]" : "hover:bg-[#b0a9a2]";
  const borderCol = isDark ? "border-[#c2bcb6]/15" : "border-[#0f0f0f]/20";
  const hoverBorderCol = isDark ? "hover:border-[#c2bcb6]/15" : "hover:border-[#0f0f0f]/20";
  const borderStrong = isDark ? "border-[#c2bcb6]/25" : "border-[#0f0f0f]/35";
  const textMain = isDark ? "text-[#c2bcb6]" : "text-[#0f0f0f]";
  const hoverTextMain = isDark ? "hover:text-[#c2bcb6]" : "hover:text-[#0f0f0f]";
  const textMuted = isDark ? "text-[#c2bcb6]/60" : "text-[#0f0f0f]/65";
  const textSubtle = isDark ? "text-[#c2bcb6]/45" : "text-[#0f0f0f]/50";
  const activeNavClass = isDark
    ? "bg-[#191919] text-[#c2bcb6] font-medium border border-[#1e3c73] border-l-2 border-l-[#1e3c73]"
    : "bg-[#0f0f0f] text-[#c2bcb6] font-medium border border-[#1e3c73]";

  // Group sessions by date label
  const groupedSessions = sessions.reduce<{ date: string; items: SessionItem[] }[]>((acc, s) => {
    const label = formatDateGroup(s.updated_at || s.created_at);
    const existing = acc.find((g) => g.date === label);
    if (existing) {
      existing.items.push(s);
    } else {
      acc.push({ date: label, items: [s] });
    }
    return acc;
  }, []);

  const useInsetShell =
    currentView === "chat" || currentView === "copilot" || currentView === "timemachine";

  if (collapsed) {
    return (
      <aside
        className={`w-[48px] flex flex-col items-center py-2.5 ${bgSidebar} ${
          !useInsetShell ? `border-r ${borderCol}` : ""
        } h-full flex-shrink-0 transition-colors`}
      >
        <button
          onClick={onToggle}
          className={`w-8 h-8 rounded-[3px] flex items-center justify-center ${textMuted} ${hoverTextMain} ${bgHover} border border-transparent ${hoverBorderCol} transition-colors mb-2`}
          title="Expand sidebar"
        >
          <PanelLeftOpen className="w-3.5 h-3.5" />
        </button>

        <button
          onClick={onNewChat}
          className="w-8 h-8 rounded-[3px] flex items-center justify-center bg-[#1e3c73] hover:bg-[#274b8e] border border-[#c2bcb6]/25 text-[#c2bcb6] transition-colors mb-2.5"
          title="New Conversation"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>

        <div className="flex flex-col gap-1 flex-1 w-full px-1.5">
          <button
            onClick={() => onNavigate("chat")}
            className={`w-full h-8 rounded-[3px] flex items-center justify-center transition-colors ${
              currentView === "chat" ? activeNavClass : `${textMuted} ${bgHover}`
            }`}
            title="Assistant"
          >
            <MessageSquare className="w-3.5 h-3.5" />
          </button>

          {onOpenVoiceMode && (
            <button
              onClick={onOpenVoiceMode}
              className={`w-full h-8 rounded-[3px] flex items-center justify-center ${textMuted} ${bgHover} transition-colors`}
              title="Voice Live"
            >
              <Headphones className="w-3.5 h-3.5" />
            </button>
          )}

          {FEATURES.map((item) => {
            const Icon = item.icon;
            const isActive = currentView === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onNavigate(item.id)}
                className={`w-full h-8 rounded-[3px] flex items-center justify-center transition-colors ${
                  isActive ? activeNavClass : `${textMuted} ${bgHover}`
                }`}
                title={item.label}
              >
                <Icon className="w-3.5 h-3.5" />
              </button>
            );
          })}
        </div>

        {onSetTheme && (
          <button
            onClick={() => onSetTheme(isDark ? "light" : "dark")}
            className={`w-8 h-8 rounded-[3px] flex items-center justify-center ${textMuted} ${bgHover} transition-colors mb-1`}
            title={isDark ? "Switch to Light" : "Switch to Obsidian"}
          >
            {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
          </button>
        )}

        <button
          onClick={onOpenAuth}
          className={`w-8 h-8 rounded-[3px] flex items-center justify-center ${textMuted} ${bgHover} transition-colors`}
          title={currentUser ? currentUser.username : "Sign In"}
        >
          <User className="w-3.5 h-3.5" />
        </button>
      </aside>
    );
  }

  return (
    <aside
      className={`w-[220px] md:w-[196px] lg:w-[218px] flex flex-col ${bgSidebar} ${
        !useInsetShell ? `border-r ${borderCol}` : ""
      } h-full flex-shrink-0 select-none transition-colors`}
    >
      {/* Top Brand Header */}
      <div className="flex items-center justify-between px-3 py-2.5 flex-shrink-0">
        <div className="flex items-center gap-2">
          <MeganMark size={20} variant="brutalist" isDark={isDark} />
          <span className={`text-[12.5px] font-semibold tracking-tight ${textMain}`}>Megan</span>
        </div>
        <button
          onClick={onToggle}
          className={`w-6 h-6 rounded-[3px] flex items-center justify-center ${textMuted} ${bgHover} transition-colors`}
          aria-label="Collapse sidebar"
          title="Collapse sidebar"
        >
          <PanelLeftClose className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Search + New Conversation */}
      <div className="px-2.5 pb-2 space-y-1.5 flex-shrink-0">
        {onOpenPalette && (
          <button
            onClick={onOpenPalette}
            className={`w-full flex items-center justify-between px-2 py-1 rounded-[3px] ${bgSurface} border ${borderCol} hover:border-[#1e3c73] text-[11px] ${textMuted} transition-colors`}
          >
            <span className="flex items-center gap-1.5">
              <Search className="w-3 h-3" />
              <span>Search</span>
            </span>
            <kbd className={`px-1 py-0.5 text-[9.5px] font-mono ${textSubtle} rounded-[2px]`}>
              Ctrl K
            </kbd>
          </button>
        )}

        <button
          onClick={onNewChat}
          className={`w-full flex items-center gap-2 px-2 py-1 rounded-[3px] ${bgHover} text-[11.5px] font-medium ${textMain} transition-colors`}
        >
          <span className="w-4 h-4 rounded-[2px] bg-[#1e3c73] border border-[#c2bcb6]/25 text-[#c2bcb6] flex items-center justify-center flex-shrink-0">
            <Plus className="w-3 h-3" />
          </span>
          <span>New Conversation</span>
        </button>
      </div>

      {/* Navigation Tabs */}
      <div className="px-2 pb-2 flex flex-col gap-0.5 flex-shrink-0">
        <button
          onClick={() => onNavigate("chat")}
          className={`w-full flex items-center gap-2 px-2 py-1 rounded-[3px] text-[11.5px] transition-colors ${
            currentView === "chat"
              ? activeNavClass
              : `${textMuted} ${hoverTextMain} ${bgHover} border border-transparent`
          }`}
        >
          <MessageSquare className="w-3.5 h-3.5 flex-shrink-0" />
          <span>Assistant</span>
        </button>

        {onOpenVoiceMode && (
          <button
            onClick={onOpenVoiceMode}
            className={`w-full flex items-center justify-between px-2 py-1 rounded-[3px] text-[11.5px] transition-colors ${textMuted} ${hoverTextMain} ${bgHover} border border-transparent`}
          >
            <div className="flex items-center gap-2">
              <Headphones className="w-3.5 h-3.5 flex-shrink-0" />
              <span>Voice Live</span>
            </div>
            <span className="w-1.5 h-1.5 rounded-[2px] bg-[#1e3c73] border border-[#c2bcb6]/40" />
          </button>
        )}

        {FEATURES.map((item) => {
          const Icon = item.icon;
          const isActive = currentView === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              className={`w-full flex items-center justify-between px-2 py-1 rounded-[3px] text-[11.5px] transition-colors ${
                isActive
                  ? activeNavClass
                  : `${textMuted} ${hoverTextMain} ${bgHover} border border-transparent`
              }`}
            >
              <div className="flex items-center gap-2">
                <Icon className="w-3.5 h-3.5 flex-shrink-0" />
                <span>{item.label}</span>
              </div>
              {item.badge && (
                <span className={`text-[9.5px] font-mono ${textSubtle}`}>{item.badge}</span>
              )}
            </button>
          );
        })}
      </div>

      {/* Divider + Date-Grouped Recent Chats */}
      <div className={`flex-1 overflow-y-auto px-2 py-1.5 border-t ${borderCol} space-y-1.5`}>
        {sessionsLoading && sessions.length === 0 && (
          <div className={`px-2 py-2.5 text-[10.5px] font-mono ${textSubtle}`}>Loading...</div>
        )}

        {sessions.length === 0 && !sessionsLoading && (
          <div className={`px-2 py-5 text-[10.5px] ${textSubtle} text-center`}>
            No conversations yet
          </div>
        )}

        {groupedSessions.map((group) => (
          <div key={group.date} className="space-y-0.5">
            <div className={`px-2 pt-1 pb-0.5 text-[9.5px] font-mono ${textSubtle}`}>
              {group.date}
            </div>
            {group.items.map((session) => {
              const isActive = currentSessionId === session.session_id && currentView === "chat";
              const title = generateTitle(session.preview);

              return (
                <div key={session.session_id} className="relative group">
                  <button
                    onClick={() => onSelectSession(session.session_id)}
                    className={`w-full flex items-center justify-between gap-2 px-2 py-1 rounded-[3px] text-[11.5px] transition-colors ${
                      isActive
                        ? activeNavClass
                        : `${textMain} opacity-80 hover:opacity-100 ${bgHover} border border-transparent`
                    }`}
                  >
                    <span className="truncate flex-1 text-left">{title}</span>
                  </button>

                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setMenuOpen(menuOpen === session.session_id ? null : session.session_id);
                    }}
                    className={`absolute right-0.5 top-0.5 w-5 h-5 rounded-[3px] flex items-center justify-center ${textMuted} ${bgHover} opacity-0 group-hover:opacity-100 transition-opacity`}
                    aria-label="Conversation options"
                  >
                    <MoreVertical className="w-3 h-3" />
                  </button>

                  {menuOpen === session.session_id && (
                    <div
                      className={`absolute right-1 top-6 ${bgSurface} border ${borderStrong} rounded-[4px] shadow-lg py-1 z-30 min-w-[100px]`}
                    >
                      <button
                        onClick={(e) => handleDelete(e, session.session_id)}
                        className="w-full flex items-center gap-2 px-2.5 py-1 text-[11px] text-red-400 hover:bg-red-500/10 rounded-[3px] transition-colors"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Delete</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </div>

      {/* Bottom Footer: [ Light | Obsidian ] Toggle + User Card */}
      <div className={`p-2 border-t ${borderCol} space-y-1.5 flex-shrink-0`}>
        {onSetTheme && (
          <div className={`grid grid-cols-2 ${bgSurface} border ${borderCol} p-0.5 rounded-[4px]`}>
            <button
              type="button"
              onClick={() => onSetTheme("light")}
              className={`flex items-center justify-center gap-1 py-0.5 text-[10.5px] font-medium rounded-[3px] transition-colors ${
                !isDark
                  ? "bg-[#0f0f0f] text-[#c2bcb6] border border-[#1e3c73]"
                  : `${textMuted} ${hoverTextMain}`
              }`}
            >
              <Sun className="w-2.5 h-2.5" />
              <span>Light</span>
            </button>
            <button
              type="button"
              onClick={() => onSetTheme("dark")}
              className={`flex items-center justify-center gap-1 py-0.5 text-[10.5px] font-medium rounded-[3px] transition-colors ${
                isDark
                  ? "bg-[#1e3c73] text-[#c2bcb6] border border-[#c2bcb6]/20"
                  : `${textMuted} ${hoverTextMain}`
              }`}
            >
              <Moon className="w-2.5 h-2.5" />
              <span>Obsidian</span>
            </button>
          </div>
        )}

        {currentUser ? (
          <div
            className={`flex items-center justify-between p-1.5 rounded-[4px] ${bgSurface} border ${borderCol}`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-6 h-6 rounded-[3px] bg-[#1e3c73] border border-[#c2bcb6]/25 flex items-center justify-center text-[#c2bcb6] flex-shrink-0 font-mono font-semibold text-[10px]">
                {currentUser.username.slice(0, 2).toUpperCase()}
              </div>
              <div className="min-w-0">
                <div className={`text-[11px] font-medium ${textMain} truncate`}>
                  {currentUser.display_name || currentUser.username}
                </div>
                <div className={`text-[9.5px] font-mono ${textSubtle} truncate`}>
                  @{currentUser.username}
                </div>
              </div>
            </div>

            <button
              onClick={onLogout}
              className={`w-6 h-6 rounded-[3px] flex items-center justify-center ${textMuted} hover:text-red-400 ${bgHover} transition-colors`}
              title="Sign out"
            >
              <LogOut className="w-3 h-3" />
            </button>
          </div>
        ) : (
          <button
            onClick={onOpenAuth}
            className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-[4px] ${bgSurface} border ${borderCol} hover:border-[#1e3c73] ${textMain} transition-colors text-[11px] font-medium`}
          >
            <div className="flex items-center gap-1.5">
              <LogIn className="w-3 h-3" />
              <span>Sign In / Account</span>
            </div>
            <span className={`text-[9.5px] font-mono ${textSubtle}`}>Alt+Space</span>
          </button>
        )}
      </div>
    </aside>
  );
}
