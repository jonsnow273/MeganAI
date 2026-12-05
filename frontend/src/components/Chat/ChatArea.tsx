import { useRef, useEffect } from "react";
import { Terminal, Monitor, FileText, Headphones } from "lucide-react";
import type { Message } from "../../types/chat";
import type { Attachment } from "../../hooks/useChat";
import { MessageBubble } from "./MessageBubble";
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
  isSpeaking?: boolean;
  speakingId?: string | null;
  onSpeak?: (text: string, id: string) => void;
  onStopSpeech?: () => void;
  autoSpeak?: boolean;
  onToggleAutoSpeak?: () => void;
}

function TypingIndicator() {
  return (
    <div className="flex items-center gap-3.5 mb-6 animate-fade-in">
      <MeganMark size={26} glow />
      <div className="flex items-center gap-2 py-1.5">
        <div className="flex gap-1.5 items-center">
          <span className="w-1.5 h-1.5 rounded-full bg-ag-accent animate-pulse" />
          <span
            className="w-1.5 h-1.5 rounded-full bg-ag-indigo animate-pulse"
            style={{ animationDelay: "0.2s" }}
          />
          <span
            className="w-1.5 h-1.5 rounded-full bg-ag-cyan animate-pulse"
            style={{ animationDelay: "0.4s" }}
          />
        </div>
        <span className="text-[11px] font-mono text-ag-muted">Thinking</span>
      </div>
    </div>
  );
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
  isSpeaking,
  speakingId,
  onSpeak,
  onStopSpeech,
  autoSpeak,
  onToggleAutoSpeak,
}: Props) {
  const bottomRef = useRef<HTMLDivElement>(null);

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

  const QUICK_PROMPTS = [
    { icon: Headphones, label: "Voice Live", action: () => onOpenVoiceMode?.() },
    { icon: Monitor, label: "Analyze Screen", prompt: "Analyze what is visible on my screen and diagnose any issues." },
    { icon: FileText, label: "Daily Standup", prompt: "Synthesize today's standup report from my git commits and activity." },
    { icon: Terminal, label: "Open VS Code", prompt: "can u please open vs code for me" },
  ];

  // Find index of last assistant message for Regenerate button
  let lastAssistantIdx = -1;
  for (let i = visibleMessages.length - 1; i >= 0; i--) {
    if (visibleMessages[i].role === "assistant") {
      lastAssistantIdx = i;
      break;
    }
  }

  return (
    <div className="relative flex flex-col flex-1 min-h-0 overflow-hidden bg-ag-canvas ag-grid-bg">
      {!hasMessages ? (
        /* Centered Empty State */
        <div className="flex-1 flex flex-col items-center justify-center px-4 py-8 w-full animate-fade-in -mt-4">
          <div className="w-full max-w-xl mx-auto flex flex-col items-center text-center">
            <div className="mb-3.5">
              <MeganMark size={44} glow />
            </div>

            <h1 className="text-xl md:text-2xl font-medium tracking-tight text-ag-primary mb-1.5">
              Welcome back, <span className="text-ag-accent font-semibold">{displayName}</span>
            </h1>
            <p className="text-xs md:text-sm text-ag-secondary font-normal mb-5 max-w-md">
              Ask a question, drop a screenshot, or type <span className="font-mono text-ag-accent">/</span> for workspace commands.
            </p>

            {/* Centered Rectangular Composer */}
            <div className="w-full">
              <InputBar
                onSend={onSend}
                disabled={loading}
                placeholder="Ask Megan anything, or type / for commands..."
                isCentered={true}
                onOpenVoiceMode={onOpenVoiceMode}
                onNavigate={onNavigate}
                autoSpeak={autoSpeak}
                onToggleAutoSpeak={onToggleAutoSpeak}
              />
            </div>

            {/* Clean Quick Action Pills */}
            <div className="flex flex-wrap items-center justify-center gap-2 mt-4 w-full">
              {QUICK_PROMPTS.map((item, idx) => {
                const Icon = item.icon;
                return (
                  <button
                    key={idx}
                    onClick={() => {
                      if (item.action) {
                        item.action();
                      } else if (item.prompt) {
                        onSend(item.prompt);
                      }
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-ag-panel hover:bg-ag-elevated border border-ag-border hover:border-ag-accent/40 text-xs font-medium text-ag-secondary hover:text-ag-primary shadow-sm transition-all"
                  >
                    <Icon className="w-3.5 h-3.5 text-ag-accent" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        /* Active Conversation Feed */
        <div className="flex flex-col flex-1 min-h-0 overflow-hidden">
          <div className="flex-1 overflow-y-auto px-4 py-6">
            <div className="max-w-2xl mx-auto">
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
                />
              ))}

              {showTyping && <TypingIndicator />}

              <div ref={bottomRef} />
            </div>
          </div>

          {error && (
            <div className="max-w-2xl mx-auto w-full px-4 mb-2">
              <div className="px-3.5 py-2 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs shadow-sm">
                {error}
              </div>
            </div>
          )}

          <div className="w-full px-4 pb-3 flex-shrink-0">
            <InputBar
              onSend={onSend}
              disabled={loading}
              placeholder="Reply to Megan, or type / for commands..."
              isCentered={false}
              onOpenVoiceMode={onOpenVoiceMode}
              onNavigate={onNavigate}
              autoSpeak={autoSpeak}
              onToggleAutoSpeak={onToggleAutoSpeak}
            />
          </div>
        </div>
      )}
    </div>
  );
}
