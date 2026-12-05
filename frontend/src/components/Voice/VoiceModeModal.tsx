import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Mic, MicOff, X, Volume2, Square, Sparkles, Radio } from "lucide-react";
import { MeganMark } from "../Brand/MeganMark";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSendMessage: (message: string) => Promise<string | undefined>;
  isSpeaking: boolean;
  onSpeak: (text: string) => void;
  onStopSpeech: () => void;
}

type VoiceStatus = "idle" | "listening" | "thinking" | "speaking";

const PRESENTATION_TAKEOVER_SPEECH =
  "Hello everyone, Respected Professor Saste, and fellow engineers! I am Megan, your " +
  "next-generation privacy-first intelligent desktop AI assistant, built by Pranit and Hemant. " +
  "Unlike standard web chatbots that run entirely on external servers and track your telemetry, " +
  "I am engineered with a modern hybrid architecture. My system features local quantized neural " +
  "intelligence, real-time multimodal screen perception, and direct operating system automation. " +
  "Whether it is hands-free workflow execution, automated file organization, or deep contextual " +
  "understanding across your daily desktop workspace, I work right beside you with maximum privacy " +
  "and zero latency. Now, I will hand the stage back to Pranit and Hemant to walk you through our " +
  "technical architecture and core implementation details. Thank you, and over to you, guys!";

export function VoiceModeModal({
  isOpen,
  onClose,
  onSendMessage,
  isSpeaking,
  onSpeak,
  onStopSpeech,
}: Props) {
  const [status, setStatus] = useState<VoiceStatus>("idle");
  const [transcript, setTranscript] = useState("");
  const [lastUserMessage, setLastUserMessage] = useState("");
  const [lastMeganReply, setLastMeganReply] = useState("");

  const recognitionRef = useRef<any>(null);
  const isSpeakingRef = useRef(isSpeaking);
  isSpeakingRef.current = isSpeaking;

  const isProcessingRef = useRef(false);
  const silenceTimerRef = useRef<any>(null);
  const currentTranscriptRef = useRef("");

  useEffect(() => {
    if (isSpeaking) {
      setStatus("speaking");
    } else if (status === "speaking") {
      setStatus("idle");
      isProcessingRef.current = false;

      if (isOpen) {
        const restartTimer = setTimeout(() => {
          if (isOpen && !isSpeakingRef.current && !isProcessingRef.current) {
            startListening();
          }
        }, 400);
        return () => clearTimeout(restartTimer);
      }
    }
  }, [isSpeaking, status, isOpen]);

  useEffect(() => {
    if (!isOpen) {
      stopListening();
      onStopSpeech();
      setStatus("idle");
      setTranscript("");
      isProcessingRef.current = false;
      if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
      return;
    }

    startListening();

    return () => {
      stopListening();
      if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
    };
  }, [isOpen]);

  const startListening = () => {
    if (isSpeakingRef.current || isProcessingRef.current) return;

    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      console.warn("Speech recognition unavailable in this browser.");
      return;
    }

    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore
      }
    }

    try {
      const recog = new SpeechRecognition();
      recog.continuous = true;
      recog.interimResults = true;
      recog.lang = "en-US";

      recog.onresult = (event: any) => {
        if (isProcessingRef.current || isSpeakingRef.current) return;

        let interim = "";
        let final = "";

        for (let i = event.resultIndex; i < event.results.length; ++i) {
          const text = event.results[i][0].transcript;
          if (event.results[i].isFinal) {
            final += text;
          } else {
            interim += text;
          }
        }

        const candidate = (final || interim).trim();
        if (candidate) {
          setTranscript(candidate);
          currentTranscriptRef.current = candidate;

          if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);

          if (final.trim()) {
            commitSpeech(final.trim());
          } else {
            silenceTimerRef.current = setTimeout(() => {
              if (currentTranscriptRef.current.trim() && !isProcessingRef.current) {
                commitSpeech(currentTranscriptRef.current.trim());
              }
            }, 650);
          }
        }
      };

      recog.onerror = (e: any) => {
        if (e.error !== "no-speech" && e.error !== "aborted") {
          console.warn("Speech recognition error:", e.error);
          setStatus("idle");
        }
      };

      recog.onend = () => {
        if (isOpen && !isSpeakingRef.current && !isProcessingRef.current && status === "listening") {
          try {
            recog.start();
          } catch {
            // Ignore
          }
        }
      };

      recog.start();
      recognitionRef.current = recog;
      setStatus("listening");
    } catch (err) {
      console.warn("Could not start speech recognition:", err);
      setStatus("idle");
    }
  };

  const stopListening = () => {
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore
      }
      recognitionRef.current = null;
    }
  };

  const commitSpeech = (cleanText: string) => {
    if (isProcessingRef.current || !cleanText.trim()) return;
    isProcessingRef.current = true;
    stopListening();
    handleFinalSpeech(cleanText);
  };

  const handleFinalSpeech = async (userText: string) => {
    const trimmed = userText.trim();
    if (!trimmed) {
      isProcessingRef.current = false;
      startListening();
      return;
    }

    setStatus("thinking");
    setLastUserMessage(trimmed);
    setTranscript("");

    const lower = trimmed.toLowerCase().replace(/[^a-z0-9 ]/g, "");
    if (lower.includes("take over") || lower.includes("takeover")) {
      setLastMeganReply(PRESENTATION_TAKEOVER_SPEECH);
      setStatus("speaking");
      onSpeak(PRESENTATION_TAKEOVER_SPEECH);
      onSendMessage(trimmed).catch(() => {});
      return;
    }

    try {
      const reply = await onSendMessage(trimmed);
      if (reply && reply.trim()) {
        setLastMeganReply(reply);
        setStatus("speaking");
        onSpeak(reply);
      } else {
        setStatus("idle");
        isProcessingRef.current = false;
        startListening();
      }
    } catch (err) {
      console.error("Message send error in Voice Mode:", err);
      setStatus("idle");
      isProcessingRef.current = false;
      startListening();
    }
  };

  const toggleMic = () => {
    if (status === "speaking") {
      onStopSpeech();
      isProcessingRef.current = false;
      startListening();
    } else if (status === "listening") {
      stopListening();
      setStatus("idle");
    } else {
      isProcessingRef.current = false;
      startListening();
    }
  };

  const handleTriggerTakeOver = () => {
    if (isProcessingRef.current) return;
    stopListening();
    onStopSpeech();
    isProcessingRef.current = true;
    handleFinalSpeech("hey megan, take over");
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex flex-col justify-between bg-[#0b0c10]/95 backdrop-blur-xl text-[#f0f3f8] p-6 md:p-8 animate-fade-in select-none">
        {/* Ambient Radial Neural Glow (Astral Blue + Indigo) */}
        <div className="absolute inset-0 pointer-events-none flex items-center justify-center overflow-hidden">
          <div className="w-[520px] h-[520px] rounded-full bg-[#4c8bf5]/12 blur-[130px]" />
          <div className="w-[340px] h-[340px] rounded-full bg-[#6366f1]/10 blur-[100px] -translate-y-12" />
        </div>

        {/* Top Bar */}
        <div className="relative z-10 flex items-center justify-between w-full max-w-4xl mx-auto">
          <div className="flex items-center gap-3">
            <MeganMark size={34} />
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold tracking-tight text-white">Megan Voice</span>
                <span className="flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono bg-[#4c8bf5]/15 border border-[#4c8bf5]/30 text-[#93c5fd]">
                  <Radio className="w-2.5 h-2.5 animate-pulse" />
                  Live
                </span>
              </div>
              <p className="text-[11px] text-[#9aa2b1]">Single Female Neural Voice</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#161920] border border-[#272c38] text-xs text-[#f0f3f8]">
              <Volume2 className="w-3.5 h-3.5 text-[#4c8bf5]" />
              <span className="font-medium">Jenny (Female)</span>
            </div>

            <button
              onClick={onClose}
              className="w-9 h-9 rounded-xl bg-[#161920] border border-[#272c38] hover:bg-[#242935] text-[#9aa2b1] hover:text-white flex items-center justify-center transition-colors"
              aria-label="Exit Voice Mode"
              title="Close Voice Mode"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Center Stage: Astral Neural Orb */}
        <div className="relative z-10 flex-1 flex flex-col items-center justify-center max-w-2xl mx-auto w-full my-auto text-center px-4">
          <div className="relative w-56 h-56 md:w-64 md:h-64 flex items-center justify-center mb-8">
            {/* Outer Ring */}
            <motion.div
              animate={{
                scale: status === "speaking" ? [1, 1.45, 1.1, 1.5, 1] : status === "listening" ? [1, 1.25, 1] : [1, 1.08, 1],
                opacity: status === "speaking" ? [0.35, 0.7, 0.4] : status === "listening" ? [0.2, 0.5, 0.2] : [0.1, 0.25, 0.1],
              }}
              transition={{
                duration: status === "speaking" ? 1.6 : status === "listening" ? 2.2 : 3.5,
                repeat: Infinity,
                ease: "easeInOut",
              }}
              className="absolute inset-0 rounded-full border border-[#4c8bf5]/35 bg-[#4c8bf5]/5 shadow-[0_0_55px_rgba(76,139,245,0.18)]"
            />

            {/* Middle Ring */}
            <motion.div
              animate={{
                scale: status === "speaking" ? [1, 1.3, 1.05, 1.35, 1] : status === "listening" ? [1, 1.15, 1] : [1, 1.05, 1],
                opacity: status === "speaking" ? [0.4, 0.8, 0.5] : status === "listening" ? [0.3, 0.6, 0.3] : [0.2, 0.35, 0.2],
              }}
              transition={{
                duration: status === "speaking" ? 1.3 : status === "listening" ? 1.8 : 3.0,
                repeat: Infinity,
                ease: "easeInOut",
                delay: 0.2,
              }}
              className="absolute inset-4 rounded-full border border-[#818cf8]/40 bg-gradient-to-tr from-[#4c8bf5]/12 to-[#38bdf8]/5"
            />

            {/* Inner Orbital Ring */}
            <motion.div
              animate={{
                scale: status === "speaking" ? [1, 1.18, 1] : status === "listening" ? [1, 1.1, 1] : [1, 1.03, 1],
                rotate: status === "thinking" ? 360 : 0,
              }}
              transition={{
                scale: {
                  duration: status === "speaking" ? 1.1 : 1.5,
                  repeat: Infinity,
                  ease: "easeInOut",
                },
                rotate: {
                  duration: 2,
                  repeat: Infinity,
                  ease: "linear",
                },
              }}
              className="absolute inset-10 rounded-full border border-[#60a5fa]/50 bg-gradient-to-tr from-[#4c8bf5]/20 to-[#6366f1]/10 backdrop-blur-sm"
            />

            {/* Central Core */}
            <motion.div
              animate={{
                scale: status === "speaking" ? [1, 1.08, 0.96, 1.06, 1] : [1, 1.03, 1],
                boxShadow:
                  status === "speaking"
                    ? [
                        "0 0 30px rgba(76, 139, 245, 0.55)",
                        "0 0 65px rgba(99, 102, 241, 0.85)",
                        "0 0 30px rgba(76, 139, 245, 0.55)",
                      ]
                    : [
                        "0 0 20px rgba(76, 139, 245, 0.28)",
                        "0 0 38px rgba(56, 189, 248, 0.45)",
                        "0 0 20px rgba(76, 139, 245, 0.28)",
                      ],
              }}
              transition={{
                duration: status === "speaking" ? 1.0 : 2.5,
                repeat: Infinity,
                ease: "easeInOut",
              }}
              className="relative w-28 h-28 md:w-32 md:h-32 rounded-full bg-gradient-to-tr from-[#3b82f6] via-[#6366f1] to-[#38bdf8] flex items-center justify-center text-white shadow-xl cursor-pointer"
              onClick={toggleMic}
            >
              {status === "thinking" ? (
                <Sparkles className="w-9 h-9 animate-spin text-white" />
              ) : status === "speaking" ? (
                <div className="flex items-center gap-1 h-7">
                  <span className="w-1.5 h-6 bg-white rounded-full animate-pulse" />
                  <span className="w-1.5 h-9 bg-white rounded-full animate-pulse" style={{ animationDelay: "0.2s" }} />
                  <span className="w-1.5 h-7 bg-white rounded-full animate-pulse" style={{ animationDelay: "0.4s" }} />
                  <span className="w-1.5 h-5 bg-white rounded-full animate-pulse" style={{ animationDelay: "0.1s" }} />
                </div>
              ) : status === "listening" ? (
                <Mic className="w-9 h-9 text-white animate-pulse" />
              ) : (
                <MicOff className="w-9 h-9 text-white/80" />
              )}
            </motion.div>
          </div>

          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#161920] border border-[#272c38] text-xs font-medium text-[#f0f3f8] mb-4 shadow-sm">
            <span
              className={`w-2 h-2 rounded-full ${
                status === "speaking"
                  ? "bg-[#4c8bf5] animate-ping"
                  : status === "listening"
                  ? "bg-emerald-400 animate-pulse"
                  : status === "thinking"
                  ? "bg-[#38bdf8] animate-spin"
                  : "bg-[#656e7f]"
              }`}
            />
            <span>
              {status === "speaking"
                ? "Megan is speaking..."
                : status === "thinking"
                ? "Thinking..."
                : status === "listening"
                ? "Listening... speak now"
                : "Microphone paused · Tap orb to talk"}
            </span>
          </div>

          <div className="w-full min-h-[90px] flex flex-col items-center justify-center">
            {transcript ? (
              <p className="text-sm md:text-base text-white font-medium italic max-w-lg leading-relaxed animate-fade-in">
                "{transcript}"
              </p>
            ) : lastMeganReply && status === "speaking" ? (
              <p className="text-xs md:text-sm text-[#9aa2b1] max-w-lg leading-relaxed line-clamp-3">
                {lastMeganReply}
              </p>
            ) : lastUserMessage ? (
              <p className="text-xs text-[#9aa2b1] max-w-lg truncate">
                Last: "{lastUserMessage}"
              </p>
            ) : (
              <p className="text-xs text-[#656e7f]">
                Say "Hey Megan, take over" or ask any question naturally.
              </p>
            )}
          </div>

          <div className="mt-4">
            <button
              onClick={handleTriggerTakeOver}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-[#4c8bf5]/15 hover:bg-[#4c8bf5]/25 border border-[#4c8bf5]/35 text-xs font-semibold text-[#93c5fd] hover:text-white transition-all shadow-sm"
              title="Click to trigger Megan's presentation intro speech"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#60a5fa]" />
              <span>Trigger: "Hey Megan, take over"</span>
            </button>
          </div>
        </div>

        {/* Bottom Control Bar */}
        <div className="relative z-10 flex items-center justify-center gap-4 w-full max-w-md mx-auto pt-4 border-t border-[#272c38]/80">
          <button
            onClick={toggleMic}
            className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-all ${
              status === "listening"
                ? "bg-[#4c8bf5] hover:bg-[#3b82f6] text-white shadow-ag-glow"
                : "bg-[#161920] hover:bg-[#242935] border border-[#272c38] text-[#9aa2b1]"
            }`}
            title={status === "listening" ? "Mute microphone" : "Unmute microphone"}
          >
            {status === "listening" ? <Mic className="w-5 h-5" /> : <MicOff className="w-5 h-5" />}
          </button>

          {status === "speaking" && (
            <button
              onClick={() => {
                onStopSpeech();
                isProcessingRef.current = false;
                startListening();
              }}
              className="px-4 h-12 rounded-2xl bg-[#161920] hover:bg-[#242935] border border-[#272c38] text-[#f0f3f8] hover:text-white text-xs font-medium flex items-center gap-2 transition-colors"
              title="Stop speaking"
            >
              <Square className="w-4 h-4 text-[#4c8bf5]" />
              <span>Interrupt</span>
            </button>
          )}

          <button
            onClick={onClose}
            className="px-5 h-12 rounded-2xl bg-[#161920] hover:bg-[#242935] border border-[#272c38] text-[#9aa2b1] hover:text-white text-xs font-medium transition-colors"
          >
            Switch to Chat
          </button>
        </div>
      </div>
    </AnimatePresence>
  );
}
