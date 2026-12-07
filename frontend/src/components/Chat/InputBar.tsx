import { useState, useRef, useEffect, useMemo } from "react";
import {
  Plus,
  Mic,
  MicOff,
  ArrowUp,
  X,
  Film,
  Headphones,
  Volume2,
  VolumeX,
  Slash,
  AtSign,
  Monitor,
  Clock,
  FileText,
  Zap,
  Sparkles,
  Terminal,
} from "lucide-react";
import type { Attachment } from "../../hooks/useChat";

type View = "chat" | "copilot" | "timemachine" | "standup" | "macros";

interface Props {
  onSend: (message: string, attachment?: Attachment | null) => void;
  disabled: boolean;
  placeholder?: string;
  isCentered?: boolean;
  onOpenVoiceMode?: () => void;
  onNavigate?: (view: View) => void;
  autoSpeak?: boolean;
  onToggleAutoSpeak?: () => void;
}

interface SlashItem {
  cmd: string;
  label: string;
  description: string;
  icon: typeof Terminal;
  action: "send" | "fill" | "voice" | "view";
  payload?: string;
  targetView?: View;
}

const SLASH_COMMANDS: SlashItem[] = [
  {
    cmd: "/capture",
    label: "Screen Copilot",
    description: "Inspect active monitor with multimodal vision",
    icon: Monitor,
    action: "view",
    targetView: "copilot",
  },
  {
    cmd: "/standup",
    label: "Daily Standup",
    description: "Synthesize today's Git, Focus, and Memory report",
    icon: FileText,
    action: "send",
    payload: "Synthesize today's standup report from my git commits and activity.",
  },
  {
    cmd: "/voice",
    label: "Voice Live Mode",
    description: "Start real-time voice conversation",
    icon: Headphones,
    action: "voice",
  },
  {
    cmd: "/macros",
    label: "Workflow Macros",
    description: "Open macro automation studio",
    icon: Zap,
    action: "view",
    targetView: "macros",
  },
  {
    cmd: "/memory",
    label: "Time Machine",
    description: "Open visual screen history & OCR search",
    icon: Clock,
    action: "view",
    targetView: "timemachine",
  },
  {
    cmd: "/open",
    label: "Launch Desktop App",
    description: "Open VS Code, Terminal, or desktop application",
    icon: Terminal,
    action: "fill",
    payload: "open ",
  },
  {
    cmd: "/takeover",
    label: "Presentation Intro",
    description: "Trigger Megan's live project presentation speech",
    icon: Sparkles,
    action: "send",
    payload: "hey megan, take over",
  },
];

const MENTION_ITEMS = [
  {
    tag: "@screen",
    label: "Active Screen Context",
    description: "Ask Megan to inspect visible windows on screen",
    insert: "Analyze what is visible on my screen: ",
    icon: Monitor,
  },
  {
    tag: "@git",
    label: "Today's Git Telemetry",
    description: "Reference local commits and branch activity",
    insert: "Based on my git commits today, ",
    icon: FileText,
  },
  {
    tag: "@memory",
    label: "Visual Screen History",
    description: "Search recent captured desktop frames",
    insert: "Search my screen memory for ",
    icon: Clock,
  },
];

export function InputBar({
  onSend,
  disabled,
  placeholder = "Ask anything, or type / for commands...",
  isCentered = false,
  onOpenVoiceMode,
  onNavigate,
  autoSpeak = false,
  onToggleAutoSpeak,
}: Props) {
  const [text, setText] = useState("");
  const [attachment, setAttachment] = useState<Attachment | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [activeMenu, setActiveMenu] = useState<"slash" | "mention" | null>(null);
  const [menuIndex, setMenuIndex] = useState(0);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (SpeechRecognition) {
      setSpeechSupported(true);
      const recog = new SpeechRecognition();
      recog.continuous = true;
      recog.interimResults = true;
      recog.lang = "en-US";

      recog.onresult = (event: any) => {
        for (let i = event.resultIndex; i < event.results.length; ++i) {
          if (event.results[i].isFinal) {
            setText((prev) => {
              const cleaned = prev.trim();
              const newWord = event.results[i][0].transcript.trim();
              return cleaned ? `${cleaned} ${newWord}` : newWord;
            });
          }
        }
      };

      recog.onerror = () => setIsListening(false);
      recog.onend = () => setIsListening(false);

      recognitionRef.current = recog;
    }
  }, []);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [text]);

  useEffect(() => {
    if (!disabled) textareaRef.current?.focus();
  }, [disabled]);

  useEffect(() => {
    const trimmedStart = text.trimStart();
    if (trimmedStart.startsWith("/") && !trimmedStart.includes(" ")) {
      setActiveMenu("slash");
      setMenuIndex(0);
    } else if (/(?:^|\s)@[a-zA-Z]*$/.test(text)) {
      setActiveMenu("mention");
      setMenuIndex(0);
    } else {
      setActiveMenu(null);
    }
  }, [text]);

  const filteredSlash = useMemo(() => {
    const q = text.trimStart().toLowerCase();
    if (!q.startsWith("/")) return SLASH_COMMANDS;
    return SLASH_COMMANDS.filter(
      (c) => c.cmd.includes(q) || c.label.toLowerCase().includes(q.slice(1))
    );
  }, [text]);

  const filteredMentions = useMemo(() => {
    const match = /(?:^|\s)(@[a-zA-Z]*)$/.exec(text);
    const q = match ? match[1].toLowerCase() : "@";
    return MENTION_ITEMS.filter(
      (m) => m.tag.includes(q) || m.label.toLowerCase().includes(q.slice(1))
    );
  }, [text]);

  const toggleListening = () => {
    if (!speechSupported || !recognitionRef.current) {
      alert("Speech recognition is not supported in this browser. Please use Chrome, Edge, or Electron.");
      return;
    }

    if (isListening) {
      recognitionRef.current.stop();
      setIsListening(false);
    } else {
      try {
        recognitionRef.current.start();
        setIsListening(true);
      } catch (err) {
        console.warn("Could not start speech recognition:", err);
      }
    }
  };

  const attachMediaFile = (file: File) => {
    const isVideo = file.type.startsWith("video/");
    const isImage = file.type.startsWith("image/");

    if (!isImage && !isVideo) {
      alert("Please select an image or video file.");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      setAttachment({
        file,
        preview: result,
        type: isVideo ? "video" : "image",
        base64: result,
      });
    };
    reader.readAsDataURL(file);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) attachMediaFile(file);
    e.target.value = "";
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (const item of items) {
      if (item.type.startsWith("image/")) {
        const file = item.getAsFile();
        if (file) {
          e.preventDefault();
          attachMediaFile(file);
          return;
        }
      }
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer?.files?.[0];
    if (file && (file.type.startsWith("image/") || file.type.startsWith("video/"))) {
      attachMediaFile(file);
    }
  };

  const executeSlashItem = (item: SlashItem) => {
    setActiveMenu(null);
    setText("");
    if (item.action === "voice") {
      onOpenVoiceMode?.();
    } else if (item.action === "view" && item.targetView) {
      onNavigate?.(item.targetView);
    } else if (item.action === "send" && item.payload) {
      onSend(item.payload, null);
    } else if (item.action === "fill" && item.payload) {
      setText(item.payload);
      setTimeout(() => textareaRef.current?.focus(), 10);
    }
  };

  const applyMentionItem = (item: (typeof MENTION_ITEMS)[number]) => {
    const updated = text.replace(/(?:^|\s)@[a-zA-Z]*$/, (full) => {
      const leading = full.startsWith(" ") ? " " : "";
      return `${leading}${item.insert}`;
    });
    setText(updated);
    setActiveMenu(null);
    setTimeout(() => textareaRef.current?.focus(), 10);
  };

  const handleSend = () => {
    const trimmed = text.trim();
    if ((!trimmed && !attachment) || disabled) return;

    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
    }

    onSend(trimmed, attachment);
    setText("");
    setAttachment(null);
    setActiveMenu(null);
    if (textareaRef.current) textareaRef.current.style.height = "auto";
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (activeMenu === "slash" && filteredSlash.length > 0) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setMenuIndex((prev) => (prev + 1) % filteredSlash.length);
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setMenuIndex((prev) => (prev - 1 + filteredSlash.length) % filteredSlash.length);
        return;
      }
      if (e.key === "Enter" || e.key === "Tab") {
        e.preventDefault();
        executeSlashItem(filteredSlash[menuIndex] || filteredSlash[0]);
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        setActiveMenu(null);
        return;
      }
    }

    if (activeMenu === "mention" && filteredMentions.length > 0) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setMenuIndex((prev) => (prev + 1) % filteredMentions.length);
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setMenuIndex((prev) => (prev - 1 + filteredMentions.length) % filteredMentions.length);
        return;
      }
      if (e.key === "Enter" || e.key === "Tab") {
        e.preventDefault();
        applyMentionItem(filteredMentions[menuIndex] || filteredMentions[0]);
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        setActiveMenu(null);
        return;
      }
    }

    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className={`w-full flex flex-col items-center transition-all duration-300 ${isCentered ? "py-1" : "py-2"}`}>
      <div
        className={`relative w-full ${isCentered ? "max-w-xl" : "max-w-2xl"}`}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
      >
        <input
          type="file"
          ref={fileInputRef}
          onChange={handleFileSelect}
          accept="image/*,video/*"
          className="hidden"
        />

        {/* Slash Commands Menu */}
        {activeMenu === "slash" && filteredSlash.length > 0 && (
          <div className="absolute bottom-full mb-2 left-0 w-full max-w-md bg-ag-panel border border-ag-strong rounded-2xl shadow-ag-panel p-1.5 z-40 animate-fade-in">
            <div className="px-2.5 py-1 text-[10px] font-mono uppercase tracking-wider text-ag-muted">
              Commands
            </div>
            {filteredSlash.map((item, idx) => {
              const Icon = item.icon;
              const selected = idx === menuIndex;
              return (
                <button
                  key={item.cmd}
                  type="button"
                  onMouseEnter={() => setMenuIndex(idx)}
                  onClick={() => executeSlashItem(item)}
                  className={`w-full flex items-center justify-between gap-3 px-2.5 py-2 rounded-xl text-left transition-colors ${
                    selected
                      ? "bg-ag-accent/15 text-ag-primary border border-ag-accent/30"
                      : "text-ag-secondary hover:bg-ag-elevated border border-transparent"
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-6 h-6 rounded-lg bg-ag-elevated border border-ag-border flex items-center justify-center text-ag-accent flex-shrink-0">
                      <Icon className="w-3.5 h-3.5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-ag-primary flex items-center gap-2">
                        <span className="font-mono text-ag-accent">{item.cmd}</span>
                        <span>{item.label}</span>
                      </div>
                      <div className="text-[11px] text-ag-muted truncate">{item.description}</div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {/* Mention Context Menu */}
        {activeMenu === "mention" && filteredMentions.length > 0 && (
          <div className="absolute bottom-full mb-2 left-0 w-full max-w-md bg-ag-panel border border-ag-strong rounded-2xl shadow-ag-panel p-1.5 z-40 animate-fade-in">
            <div className="px-2.5 py-1 text-[10px] font-mono uppercase tracking-wider text-ag-muted">
              Attach Context
            </div>
            {filteredMentions.map((item, idx) => {
              const Icon = item.icon;
              const selected = idx === menuIndex;
              return (
                <button
                  key={item.tag}
                  type="button"
                  onMouseEnter={() => setMenuIndex(idx)}
                  onClick={() => applyMentionItem(item)}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left transition-colors ${
                    selected
                      ? "bg-ag-accent/15 text-ag-primary border border-ag-accent/30"
                      : "text-ag-secondary hover:bg-ag-elevated border border-transparent"
                  }`}
                >
                  <div className="w-6 h-6 rounded-lg bg-ag-elevated border border-ag-border flex items-center justify-center text-ag-indigo flex-shrink-0">
                    <Icon className="w-3.5 h-3.5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-ag-primary flex items-center gap-2">
                      <span className="font-mono text-ag-indigo">{item.tag}</span>
                      <span>{item.label}</span>
                    </div>
                    <div className="text-[11px] text-ag-muted truncate">{item.description}</div>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {/* Attachment Preview Card */}
        {attachment && (
          <div className="mb-2 p-2 bg-ag-panel border border-ag-border rounded-xl flex items-center justify-between gap-3 shadow-sm animate-fade-in">
            <div className="flex items-center gap-2.5 min-w-0">
              {attachment.type === "image" ? (
                <img
                  src={attachment.preview}
                  alt="Attachment preview"
                  className="w-10 h-10 rounded-lg object-cover border border-ag-border"
                />
              ) : (
                <div className="w-10 h-10 rounded-lg bg-ag-elevated flex items-center justify-center border border-ag-border text-ag-accent">
                  <Film className="w-5 h-5" />
                </div>
              )}
              <div className="min-w-0">
                <div className="text-xs font-medium text-ag-primary truncate">
                  {attachment.file.name}
                </div>
                <div className="text-[10px] font-mono text-ag-muted">
                  {(attachment.file.size / (1024 * 1024)).toFixed(2)} MB · {attachment.type.toUpperCase()}
                </div>
              </div>
            </div>

            <button
              onClick={() => setAttachment(null)}
              type="button"
              className="w-6 h-6 rounded-md flex items-center justify-center text-ag-muted hover:text-ag-primary hover:bg-ag-hover transition-colors"
              title="Remove attachment"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Antigravity Smart Rectangular Composer */}
        <div
          className={`flex flex-col bg-ag-panel border rounded-2xl px-3.5 pt-2.5 pb-2 shadow-ag-elevated transition-all duration-200 ${
            isDragging
              ? "border-ag-accent ring-2 ring-ag-accent/30 bg-ag-elevated"
              : "border-ag-border focus-within:border-ag-accent/65 focus-within:shadow-ag-glow"
          }`}
        >
          <textarea
            ref={textareaRef}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={handleKeyDown}
            onPaste={handlePaste}
            placeholder={
              isListening
                ? "Listening... speak now"
                : attachment
                ? "Ask a question about this media..."
                : placeholder
            }
            disabled={disabled}
            rows={1}
            className="w-full bg-transparent text-ag-primary placeholder-ag-muted text-xs md:text-sm leading-relaxed resize-none focus:outline-none disabled:opacity-50 max-h-[160px] mb-1.5"
          />

          <div className="flex items-center justify-between gap-2 pt-1 border-t border-ag-border/50">
            <div className="flex items-center gap-1">
              <button
                onClick={() => fileInputRef.current?.click()}
                type="button"
                className="w-7 h-7 rounded-lg flex items-center justify-center text-ag-secondary hover:text-ag-primary hover:bg-ag-hover transition-colors"
                title="Attach image or video (or paste Ctrl+V)"
                aria-label="Attach media"
              >
                <Plus className="w-4 h-4" />
              </button>

              <button
                onClick={() => {
                  setText("/");
                  textareaRef.current?.focus();
                }}
                type="button"
                className="h-7 px-2 rounded-lg flex items-center gap-1 text-[11px] font-mono text-ag-muted hover:text-ag-accent hover:bg-ag-hover transition-colors"
                title="Commands menu (/)"
              >
                <Slash className="w-3 h-3" />
                <span className="hidden sm:inline">cmd</span>
              </button>

              <button
                onClick={() => {
                  setText((prev) => (prev && !prev.endsWith(" ") ? `${prev} @` : `${prev}@`));
                  textareaRef.current?.focus();
                }}
                type="button"
                className="h-7 px-2 rounded-lg flex items-center gap-1 text-[11px] font-mono text-ag-muted hover:text-ag-indigo hover:bg-ag-hover transition-colors"
                title="Mention context (@)"
              >
                <AtSign className="w-3 h-3" />
                <span className="hidden sm:inline">ctx</span>
              </button>

              {onToggleAutoSpeak && (
                <button
                  onClick={onToggleAutoSpeak}
                  type="button"
                  className={`h-7 px-2 rounded-lg flex items-center gap-1 text-[11px] font-medium transition-colors border ${
                    autoSpeak
                      ? "bg-ag-accent/15 text-ag-accent border-ag-accent/30"
                      : "text-ag-muted hover:text-ag-primary hover:bg-ag-hover border-transparent"
                  }`}
                  title={autoSpeak ? "Auto-speak replies: ON" : "Auto-speak replies: OFF"}
                >
                  {autoSpeak ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                  <span className="hidden sm:inline">Speak</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              {onOpenVoiceMode && (
                <button
                  onClick={onOpenVoiceMode}
                  type="button"
                  className="w-7 h-7 rounded-lg flex items-center justify-center text-ag-secondary hover:text-ag-accent hover:bg-ag-hover transition-colors"
                  title="Open Voice Live Mode"
                  aria-label="Open Voice Live Mode"
                >
                  <Headphones className="w-3.5 h-3.5" />
                </button>
              )}

              <button
                onClick={toggleListening}
                type="button"
                className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors ${
                  isListening
                    ? "text-ag-accent bg-ag-accent/15 ring-1 ring-ag-accent/50 animate-pulse"
                    : "text-ag-secondary hover:text-ag-primary hover:bg-ag-hover"
                }`}
                title={isListening ? "Stop dictation" : "Dictate message"}
                aria-label="Voice dictation"
              >
                {isListening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
              </button>

              <button
                onClick={handleSend}
                disabled={disabled || (!text.trim() && !attachment)}
                className="w-7 h-7 rounded-lg flex items-center justify-center bg-ag-accent hover:bg-ag-accent-hover text-white transition-all disabled:opacity-25 disabled:cursor-not-allowed shadow-ag-glow-sm"
                aria-label="Send message"
                title="Send (Enter)"
              >
                <ArrowUp className="w-3.5 h-3.5 stroke-[2.5]" />
              </button>
            </div>
          </div>
        </div>

        {!isCentered && (
          <p className="text-center text-[10px] text-ag-muted mt-1.5">
            Megan can make mistakes. Verify important code and system actions.
          </p>
        )}
      </div>
    </div>
  );
}
