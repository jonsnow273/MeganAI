import { useState, useRef, useEffect, type ReactNode } from "react";
import {
  Terminal,
  Monitor,
  FileText,
  Headphones,
  Clock,
  Zap,
  Sparkles,
  MessageSquare,
  PanelLeftOpen,
  PanelRightOpen,
  PanelRightClose,
} from "lucide-react";
import type { Message } from "../../types/chat";
import type { Attachment } from "../../hooks/useChat";
import type { SessionItem } from "../../hooks/useSessions";
import { MessageBubble } from "./MessageBubble";
import { TypingIndicator } from "./TypingIndicator";
import { InputBar } from "./InputBar";
import { MeganMark } from "../Brand/MeganMark";

type View = "chat" | "copilot" | "timemachine" | "standup" | "macros";

interface Props {
  messages: Message[];
  loading: boolean;
  error: string | null;
  onSend: (message: string, attachment?: Attachment | null) => void;
  onRegenerate?: () => void;
  currentUser?: { username: string; display_name?: string } | null;
  onOpenVoiceMode?: () => void;
  onNavigate?: (view: View) => void;
  sessions?: SessionItem[];
  onSelectSession?: (sessionId: string) => void;
  inspectorOpen?: boolean;
  onToggleInspector?: () => void;
  onOpenMobileMenu?: () => void;
  isSpeaking?: boolean;
  speakingId?: string | null;
  onSpeak?: (text: string, id: string) => void;
  onStopSpeech?: () => void;
  autoSpeak?: boolean;
  onToggleAutoSpeak?: () => void;
  isDark?: boolean;
  zoomControl?: ReactNode;
}

function getTimeGreeting(): string {
  const hr = new Date().getHours();
  if (hr < 12) return "Morning";
  if (hr < 17) return "Afternoon";
  return "Evening";
}

function formatShortDate(iso: string): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleDateString([], { month: "short", day: "numeric" });
  } catch {
    return "";
  }
}

export function ChatArea({
  messages,
  loading,
  error,
  onSend,
  onRegenerate,
  currentUser,
  onOpenVoiceMode,
  onNavigate,
  sessions = [],
  onSelectSession,
  inspectorOpen = false,
  onToggleInspector,
  onOpenMobileMenu,
  isSpeaking,
  speakingId,
  onSpeak,
  onStopSpeech,
  autoSpeak,
  onToggleAutoSpeak,
  isDark = true,
  zoomControl,
}: Props) {
  const bottomRef = useRef<HTMLDivElement>(null);
  const [showMoreActions, setShowMoreActions] = useState(false);
  const [showAllRecent, setShowAllRecent] = useState(false);

  const visibleMessages = messages.filter(
    (msg) => !(msg.role === "assistant" && msg.content === "")
  );

  const showTyping =
    loading && (messages.length === 0 || messages[messages.length - 1].content === "");

  const hasMessages = visibleMessages.length > 0 || loading;
  const displayName = currentUser?.display_name || currentUser?.username || "there";

  useEffect(() => {
    if (hasMessages) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, loading, hasMessages]);

  const PRIMARY_ACTIONS = [
    {
      icon: Headphones,
      label: "Voice Live",
      desc: "Talk hands-free with Megan in real time",
      action: () => onOpenVoiceMode?.(),
    },
    {
      icon: Monitor,
      label: "Analyze Screen",
      desc: "Let Screen Copilot read what is on your display",
      prompt: "Analyze what is visible on my screen and diagnose any issues.",
    },
    {
      icon: FileText,
      label: "Daily Standup",
      desc: "Summarize yesterday and plan today",
      prompt: "Synthesize today's standup report from my git commits and activity.",
    },
    {
      icon: Terminal,
      label: "Open VS Code",
      desc: "Launch your editor and pick up where you left off",
      prompt: "can u please open vs code for me",
    },
  ];

  const EXTRA_ACTIONS = [
    {
      icon: Clock,
      label: "Time Machine",
      desc: "Search OCR screen history and rewind desktop frames",
      action: () => onNavigate?.("timemachine"),
    },
    {
      icon: Zap,
      label: "Workflow Macros",
      desc: "Run automated multi-step desktop sequences",
      action: () => onNavigate?.("macros"),
    },
    {
      icon: Sparkles,
      label: "Presentation Intro",
      desc: "Trigger Megan's spoken introduction demo",
      prompt: "hey megan, take over",
    },
  ];

  const displayedActions = showMoreActions
    ? [...PRIMARY_ACTIONS, ...EXTRA_ACTIONS]
    : PRIMARY_ACTIONS;

  const displayedSessions = showAllRecent ? sessions : sessions.slice(0, 3);

  let lastAssistantIdx = -1;
  for (let i = visibleMessages.length - 1; i >= 0; i--) {
    if (visibleMessages[i].role === "assistant") {
      lastAssistantIdx = i;
      break;
    }
  }

  // Palette helpers (#0f0f0f, #c2bcb6, #1e3c73, brighter Main Screen layer)
  const bgCanvas = isDark ? "bg-[#171717]" : "bg-[#d4cfc9]";
  const bgRow = isDark ? "bg-[#1c1c1c]" : "bg-[#dcd7d1]";
  const bgRowHover = isDark ? "hover:bg-[#232323]" : "hover:bg-[#e4dfd9]";
  const bgAction = isDark ? "bg-[#212121]" : "bg-[#c8c2bc]";
  const bgActionHover = isDark ? "hover:bg-[#282828]" : "hover:bg-[#beb8b1]";
  const borderCol = isDark ? "border-[#c2bcb6]/18" : "border-[#0f0f0f]/20";
  const textMain = isDark ? "text-[#c2bcb6]" : "text-[#0f0f0f]";
  const hoverTextMain = isDark ? "hover:text-[#c2bcb6]" : "hover:text-[#0f0f0f]";
  const textMuted = isDark ? "text-[#c2bcb6]/60" : "text-[#0f0f0f]/65";
  const textSubtle = isDark ? "text-[#c2bcb6]/45" : "text-[#0f0f0f]/50";

  return (
    <div className={`relative flex flex-col flex-1 min-h-0 overflow-hidden ${bgCanvas} transition-colors`}>
      {/* Compact Assistant Top Strip */}
      <div
        className={`h-9 flex items-center justify-between px-3 border-b ${borderCol} flex-shrink-0`}
      >
        <div className="flex items-center gap-2">
          {onOpenMobileMenu && (
            <button
              onClick={onOpenMobileMenu}
              className={`md:hidden w-6 h-6 rounded-[3px] ${bgRow} border ${borderCol} flex items-center justify-center ${textMain}`}
              aria-label="Open menu"
            >
              <PanelLeftOpen className="w-3.5 h-3.5" />
            </button>
          )}
          <span className={`text-[12px] font-medium ${textMain}`}>Assistant</span>
        </div>

        <div className="flex items-center gap-1.5">
          {zoomControl}
          {onToggleInspector && (
            <button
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

      {!hasMessages ? (
        /* Scrollable Assistant Home View */
        <div className="flex-1 overflow-y-auto px-3 sm:px-5 py-4 sm:py-6">
          <div className="w-full max-w-[510px] lg:max-w-[560px] mx-auto flex flex-col">
            {/* Mark + Two-line Greeting */}
            <div className="mb-3.5">
              <div className="mb-2.5">
                <MeganMark size={28} variant="brutalist" isDark={isDark} />
              </div>
              <div className={`text-[15px] sm:text-[17px] font-medium tracking-tight ${textMuted}`}>
                {getTimeGreeting()}, {displayName}
              </div>
              <h1 className={`text-[17px] sm:text-[20px] font-semibold tracking-tight ${textMain} mt-0.5`}>
                What can I help with?
              </h1>
            </div>

            {/* Composer */}
            <div className="mb-2.5">
              <InputBar
                onSend={onSend}
                disabled={loading}
                placeholder="Ask Megan anything, or type / for commands..."
                isCentered={true}
                onOpenVoiceMode={onOpenVoiceMode}
                onNavigate={onNavigate}
                autoSpeak={autoSpeak}
                onToggleAutoSpeak={onToggleAutoSpeak}
                isDark={isDark}
              />
            </div>

            {/* 4 Stacked Full-Width Prompt Action Rows */}
            <div className="space-y-1">
              {displayedActions.map((item, idx) => {
                const Icon = item.icon;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      if (item.action) item.action();
                      else if (item.prompt) onSend(item.prompt);
                    }}
                    className={`w-full flex items-center gap-2 px-3 py-1.5 rounded-[4px] ${bgAction} ${bgActionHover} border ${borderCol} hover:border-[#1e3c73] text-left transition-colors`}
                  >
                    <Icon className={`w-3 h-3 ${textMuted} flex-shrink-0`} />
                    <span className={`text-[11.5px] font-semibold ${textMain} flex-shrink-0`}>
                      {item.label}
                    </span>
                    <span className={`text-[11.5px] ${textMuted} truncate`}>
                      — {item.desc}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* See more toggle */}
            <div className="flex justify-center mt-2 mb-4 sm:mb-5">
              <button
                type="button"
                onClick={() => setShowMoreActions((prev) => !prev)}
                className={`px-2.5 py-0.5 rounded-[3px] ${bgAction} ${bgActionHover} border ${borderCol} text-[10.5px] font-medium ${textMuted} ${hoverTextMain} transition-colors`}
              >
                {showMoreActions ? "Show less" : "See more"}
              </button>
            </div>

            {/* Recent conversations */}
            <div className="mb-4 sm:mb-5">
              <div className="flex items-center justify-between mb-1.5">
                <div className="flex items-center gap-1.5">
                  <span className={`text-[11.5px] font-semibold ${textMain}`}>
                    Recent conversations
                  </span>
                  <span
                    className={`px-1 py-0.5 rounded-[2px] ${bgRow} border ${borderCol} text-[9.5px] font-mono ${textMuted} tabular-nums`}
                  >
                    {sessions.length}
                  </span>
                </div>
                {sessions.length > 3 && (
                  <button
                    type="button"
                    onClick={() => setShowAllRecent((prev) => !prev)}
                    className={`text-[11px] font-medium ${
                      isDark
                        ? "text-[#c2bcb6]/75 hover:text-[#c2bcb6]"
                        : "text-[#1e3c73] hover:underline"
                    } underline-offset-4 hover:underline`}
                  >
                    {showAllRecent ? "Show top 3" : "See all"}
                  </button>
                )}
              </div>

              <div className={`rounded-[4px] overflow-hidden border ${borderCol} ${bgRow} divide-y ${isDark ? "divide-[#c2bcb6]/12" : "divide-[#0f0f0f]/15"}`}>
                {displayedSessions.length === 0 ? (
                  <div className={`px-3 py-3 text-[11px] ${textSubtle}`}>
                    No recent conversations yet. Start typing above to begin.
                  </div>
                ) : (
                  displayedSessions.map((session) => (
                    <button
                      key={session.session_id}
                      type="button"
                      onClick={() => onSelectSession?.(session.session_id)}
                      className={`w-full flex items-center justify-between gap-2.5 px-3 py-1.5 rounded-none ${bgRowHover} text-left transition-colors`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <MessageSquare className={`w-3 h-3 ${textSubtle} flex-shrink-0`} />
                        <span className={`text-[11.5px] ${textMain} truncate`}>
                          {session.preview?.trim() || "New conversation"}
                        </span>
                      </span>
                      <span className={`text-[10px] font-mono ${textSubtle} flex-shrink-0 tabular-nums`}>
                        {formatShortDate(session.updated_at || session.created_at)}
                      </span>
                    </button>
                  ))
                )}
              </div>
            </div>

            {/* Workspace tools */}
            <div>
              <h2 className={`text-[11.5px] font-semibold ${textMain} mb-2`}>Workspace tools</h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pb-3">
                <button
                  type="button"
                  onClick={() => onOpenVoiceMode?.()}
                  className="p-2.5 rounded-[4px] bg-[#1e3c73] hover:bg-[#25498b] border border-[#c2bcb6]/30 text-left flex flex-col gap-1.5 transition-colors"
                >
                  <div className="w-6 h-6 rounded-[3px] bg-[#0f0f0f] border border-[#c2bcb6]/25 flex items-center justify-center text-[#c2bcb6]">
                    <Headphones className="w-3 h-3" />
                  </div>
                  <div>
                    <div className="text-[11.5px] font-semibold text-[#c2bcb6]">Voice Live</div>
                    <div className="text-[10px] text-[#c2bcb6]/75 mt-0.5">
                      Real-time voice mode
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate?.("copilot")}
                  className={`p-2.5 rounded-[4px] ${bgRow} ${bgRowHover} border ${borderCol} hover:border-[#1e3c73] text-left flex flex-col gap-1.5 transition-colors`}
                >
                  <div
                    className={`w-6 h-6 rounded-[3px] border ${borderCol} flex items-center justify-center ${textMain}`}
                  >
                    <Monitor className="w-3 h-3" />
                  </div>
                  <div>
                    <div className={`text-[11.5px] font-semibold ${textMain}`}>Screen Copilot</div>
                    <div className={`text-[10px] ${textMuted} mt-0.5`}>
                      Desktop vision inspector
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate?.("timemachine")}
                  className={`p-2.5 rounded-[4px] ${bgRow} ${bgRowHover} border ${borderCol} hover:border-[#1e3c73] text-left flex flex-col gap-1.5 transition-colors`}
                >
                  <div
                    className={`w-6 h-6 rounded-[3px] border ${borderCol} flex items-center justify-center ${textMain}`}
                  >
                    <Clock className="w-3 h-3" />
                  </div>
                  <div>
                    <div className={`text-[11.5px] font-semibold ${textMain}`}>Time Machine</div>
                    <div className={`text-[10px] ${textMuted} mt-0.5`}>
                      Visual memory & OCR
                    </div>
                  </div>
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Active Conversation Feed */
        <div className="flex flex-col flex-1 min-h-0 overflow-hidden">
          <div className="flex-1 overflow-y-auto px-3 sm:px-5 py-3 sm:py-4">
            <div className="max-w-[660px] lg:max-w-[700px] mx-auto">
              {visibleMessages.map((msg, idx) => (
                <MessageBubble
                  key={msg.id}
                  message={msg}
                  onRegenerate={
                    idx === lastAssistantIdx && !loading ? onRegenerate : undefined
                  }
                  isSpeaking={isSpeaking && speakingId === msg.id}
                  onSpeak={onSpeak}
                  onStopSpeech={onStopSpeech}
                  isDark={isDark}
                />
              ))}

              {showTyping && <TypingIndicator isDark={isDark} />}

              <div ref={bottomRef} />
            </div>
          </div>

          {error && (
            <div className="max-w-[660px] lg:max-w-[700px] mx-auto w-full px-3 sm:px-5 mb-1.5">
              <div className="px-3 py-1.5 rounded-[4px] bg-red-500/10 border border-red-500/35 text-red-400 text-[11.5px]">
                {error}
              </div>
            </div>
          )}

          <div className="w-full px-3 sm:px-5 pb-2 pt-0.5 flex-shrink-0">
            <InputBar
              onSend={onSend}
              disabled={loading}
              placeholder="Reply to Megan, or type / for commands..."
              isCentered={false}
              onOpenVoiceMode={onOpenVoiceMode}
              onNavigate={onNavigate}
              autoSpeak={autoSpeak}
              onToggleAutoSpeak={onToggleAutoSpeak}
              isDark={isDark}
            />
          </div>
        </div>
      )}
    </div>
  );
}
