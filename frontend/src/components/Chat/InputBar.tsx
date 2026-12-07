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
  isDark?: boolean;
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
  placeholder = "Ask Megan anything, or type / for commands...",
  isCentered = false,
  onOpenVoiceMode,
  onNavigate,
  autoSpeak = false,
  onToggleAutoSpeak,
  isDark = true,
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
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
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

  // Palette helpers (#0f0f0f, #c2bcb6, #1e3c73, elevated card inside brighter Main Screen layer)
  const boxBg = isDark ? "bg-[#1c1c1c]" : "bg-[#dcd7d1]";
  const innerBtnBg = isDark ? "bg-[#242424] hover:bg-[#2d2d2d]" : "bg-[#ccc6bf] hover:bg-[#c1bbb3]";
  const borderCol = isDark ? "border-[#c2bcb6]/20" : "border-[#0f0f0f]/20";
  const textMain = isDark ? "text-[#c2bcb6]" : "text-[#0f0f0f]";
  const hoverTextMain = isDark ? "hover:text-[#c2bcb6]" : "hover:text-[#0f0f0f]";
  const textMuted = isDark ? "text-[#c2bcb6]/65" : "text-[#0f0f0f]/70";
  const placeholderCol = isDark ? "placeholder-[#c2bcb6]/40" : "placeholder-[#0f0f0f]/45";

  return (
    <div className={`w-full flex flex-col items-center ${isCentered ? "py-0.5" : "py-1"}`}>
      <div
        className={`relative w-full ${isCentered ? "max-w-[510px] lg:max-w-[560px]" : "max-w-[660px] lg:max-w-[700px]"}`}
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

        {/* Slash Commands Popover */}
        {activeMenu === "slash" && filteredSlash.length > 0 && (
          <div
            className={`absolute bottom-full mb-2 left-0 w-full max-w-md ${boxBg} border border-[#1e3c73] rounded-[4px] shadow-2xl p-1.5 z-40`}
          >
            <div className={`px-2.5 py-1 text-[10px] font-mono uppercase tracking-wider ${textMuted}`}>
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
                  className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-[3px] text-left transition-colors ${
                    selected
                      ? "bg-[#1e3c73] text-[#c2bcb6]"
                      : `${textMain} ${isDark ? "hover:bg-[#1c1c1c]" : "hover:bg-[#aca59e]"}`
                  }`}
                >
                  <div
                    className={`w-6 h-6 rounded-[3px] border ${borderCol} flex items-center justify-center flex-shrink-0 ${
                      selected ? "bg-[#0f0f0f] text-[#c2bcb6]" : innerBtnBg
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-medium flex items-center gap-2">
                      <span className="font-mono font-semibold">{item.cmd}</span>
                      <span>{item.label}</span>
                    </div>
                    <div className="text-[11px] opacity-70 truncate">{item.description}</div>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {/* Mention Context Popover */}
        {activeMenu === "mention" && filteredMentions.length > 0 && (
          <div
            className={`absolute bottom-full mb-2 left-0 w-full max-w-md ${boxBg} border border-[#1e3c73] rounded-[4px] shadow-2xl p-1.5 z-40`}
          >
            <div className={`px-2.5 py-1 text-[10px] font-mono uppercase tracking-wider ${textMuted}`}>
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
                  className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-[3px] text-left transition-colors ${
                    selected
                      ? "bg-[#1e3c73] text-[#c2bcb6]"
                      : `${textMain} ${isDark ? "hover:bg-[#1c1c1c]" : "hover:bg-[#aca59e]"}`
                  }`}
                >
                  <div
                    className={`w-6 h-6 rounded-[3px] border ${borderCol} flex items-center justify-center flex-shrink-0 ${
                      selected ? "bg-[#0f0f0f] text-[#c2bcb6]" : innerBtnBg
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-medium flex items-center gap-2">
                      <span className="font-mono font-semibold">{item.tag}</span>
                      <span>{item.label}</span>
                    </div>
                    <div className="text-[11px] opacity-70 truncate">{item.description}</div>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {/* Attachment Preview Card */}
        {attachment && (
          <div
            className={`mb-2 p-2 ${boxBg} border ${borderCol} rounded-[4px] flex items-center justify-between gap-3`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {attachment.type === "image" ? (
                <img
                  src={attachment.preview}
                  alt="Attachment preview"
                  className={`w-10 h-10 rounded-[3px] object-cover border ${borderCol}`}
                />
              ) : (
                <div
                  className={`w-10 h-10 rounded-[3px] ${innerBtnBg} flex items-center justify-center border ${borderCol} ${textMain}`}
                >
                  <Film className="w-5 h-5" />
                </div>
              )}
              <div className="min-w-0">
                <div className={`text-xs font-medium ${textMain} truncate`}>
                  {attachment.file.name}
                </div>
                <div className={`text-[10px] font-mono ${textMuted}`}>
                  {(attachment.file.size / (1024 * 1024)).toFixed(2)} MB · {attachment.type.toUpperCase()}
                </div>
              </div>
            </div>

            <button
              onClick={() => setAttachment(null)}
              type="button"
              className={`w-6 h-6 rounded-[3px] flex items-center justify-center ${textMuted} ${hoverTextMain} ${innerBtnBg} transition-colors`}
              title="Remove attachment"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Composer Container */}
        <div
          className={`flex flex-col ${boxBg} border rounded-[4px] px-2.5 sm:px-3 pt-2 pb-1.5 transition-colors ${
            isDragging
              ? "border-[#1e3c73] ring-1 ring-[#1e3c73]"
              : `${borderCol} focus-within:border-[#1e3c73]`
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
            className={`w-full bg-transparent ${textMain} ${placeholderCol} text-[12.5px] sm:text-[13px] leading-[1.45] resize-none focus:outline-none disabled:opacity-50 min-h-[22px] max-h-[120px] mb-1.5`}
          />

          {/* Bottom Control Strip */}
          <div className={`flex items-center justify-between gap-1.5 pt-1.5 border-t ${borderCol}`}>
            {/* Left Tool Buttons */}
            <div className="flex items-center gap-1 flex-wrap">
              <button
                onClick={() => fileInputRef.current?.click()}
                type="button"
                className={`w-6 h-6 rounded-[3px] flex items-center justify-center ${innerBtnBg} border ${borderCol} ${textMain} transition-colors`}
                title="Attach image or video (or paste Ctrl+V)"
                aria-label="Attach media"
              >
                <Plus className="w-3 h-3" />
              </button>

              <button
                onClick={() => {
                  setText("/");
                  textareaRef.current?.focus();
                }}
                type="button"
                className={`h-6 px-2 rounded-[3px] flex items-center gap-1 text-[10.5px] font-medium ${innerBtnBg} border ${borderCol} ${textMain} transition-colors`}
                title="Commands menu (/)"
              >
                <Slash className="w-2.5 h-2.5" />
                <span>Commands</span>
              </button>

              <button
                onClick={() => {
                  setText((prev) => (prev && !prev.endsWith(" ") ? `${prev} @` : `${prev}@`));
                  textareaRef.current?.focus();
                }}
                type="button"
                className={`h-6 px-2 rounded-[3px] flex items-center gap-1 text-[10.5px] font-medium ${innerBtnBg} border ${borderCol} ${textMain} transition-colors`}
                title="Mention context (@)"
              >
                <AtSign className="w-2.5 h-2.5" />
                <span>Context</span>
              </button>

              {onToggleAutoSpeak && (
                <button
                  onClick={onToggleAutoSpeak}
                  type="button"
                  className={`h-6 px-2 rounded-[3px] flex items-center gap-1 text-[10.5px] font-medium border transition-colors ${
                    autoSpeak
                      ? "bg-[#1e3c73] text-[#c2bcb6] border-[#c2bcb6]/30"
                      : `${innerBtnBg} ${borderCol} ${textMain}`
                  }`}
                  title={autoSpeak ? "Auto-speak replies: ON" : "Auto-speak replies: OFF"}
                >
                  {autoSpeak ? <Volume2 className="w-2.5 h-2.5" /> : <VolumeX className="w-2.5 h-2.5" />}
                  <span>Speak</span>
                </button>
              )}
            </div>

            {/* Right Actions */}
            <div className="flex items-center gap-1 flex-shrink-0">
              {onOpenVoiceMode && (
                <button
                  onClick={onOpenVoiceMode}
                  type="button"
                  className={`w-6 h-6 rounded-[3px] flex items-center justify-center ${innerBtnBg} border ${borderCol} ${textMain} hover:border-[#1e3c73] transition-colors`}
                  title="Open Voice Live Mode"
                  aria-label="Open Voice Live Mode"
                >
                  <Headphones className="w-3 h-3" />
                </button>
              )}

              <button
                onClick={toggleListening}
                type="button"
                className={`w-6 h-6 rounded-[3px] flex items-center justify-center border transition-colors ${
                  isListening
                    ? "bg-[#1e3c73] text-[#c2bcb6] border-[#c2bcb6]/40 animate-pulse"
                    : `${innerBtnBg} ${borderCol} ${textMain} hover:border-[#1e3c73]`
                }`}
                title={isListening ? "Stop dictation" : "Dictate message"}
                aria-label="Voice dictation"
              >
                {isListening ? <MicOff className="w-3 h-3" /> : <Mic className="w-3 h-3" />}
              </button>

              <button
                onClick={handleSend}
                disabled={disabled || (!text.trim() && !attachment)}
                className="w-6 h-6 rounded-[3px] flex items-center justify-center bg-[#1e3c73] hover:bg-[#274c90] border border-[#c2bcb6]/25 text-[#c2bcb6] transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                aria-label="Send message"
                title="Send (Enter)"
              >
                <ArrowUp className="w-3 h-3 stroke-[2.25]" />
              </button>
            </div>
          </div>
        </div>

        {!isCentered && (
          <p className={`text-center text-[9.5px] font-mono ${textMuted} mt-1`}>
            Megan can make mistakes. Verify important code and system actions.
          </p>
        )}
      </div>
    </div>
  );
}
