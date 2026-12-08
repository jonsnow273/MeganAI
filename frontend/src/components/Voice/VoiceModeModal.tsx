import { useCallback, useEffect, useRef, useState } from "react";
import { Mic, MicOff, X } from "lucide-react";
import { VoiceOrb, type VoiceOrbStatus } from "./VoiceOrb";

interface VoiceModeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSendMessage: (message: string) => Promise<string | void>;
  isSpeaking: boolean;
  onSpeak: (text: string) => void;
  onStopSpeech: () => void;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

/**
 * Full-screen minimalist Voice Live view featuring a voice-reactive cloud orb
 * and essential playback/microphone controls.
 */
export function VoiceModeModal({
  isOpen,
  onClose,
  onSendMessage,
  isSpeaking,
  onSpeak,
  onStopSpeech,
}: VoiceModeModalProps) {
  const [status, setStatus] = useState<VoiceOrbStatus>("idle");

  const callbacksRef = useRef({
    onClose,
    onSendMessage,
    onSpeak,
    onStopSpeech,
  });
  callbacksRef.current = {
    onClose,
    onSendMessage,
    onSpeak,
    onStopSpeech,
  };

  const statusRef = useRef<VoiceOrbStatus>("idle");
  const isOpenRef = useRef(isOpen);
  const micDesiredRef = useRef(false);
  const isProcessingRef = useRef(false);
  const awaitingSpeechStartRef = useRef(false);
  const wasSpeakingRef = useRef(false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const bufferedTextRef = useRef("");
  const restartTimerRef = useRef<number | null>(null);
  const speechFallbackTimerRef = useRef<number | null>(null);

  const updateStatus = useCallback((next: VoiceOrbStatus) => {
    statusRef.current = next;
    setStatus(next);
  }, []);

  const clearTimers = useCallback(() => {
    if (restartTimerRef.current !== null) {
      window.clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
    if (speechFallbackTimerRef.current !== null) {
      window.clearTimeout(speechFallbackTimerRef.current);
      speechFallbackTimerRef.current = null;
    }
  }, []);

  const stopListening = useCallback(() => {
    if (restartTimerRef.current !== null) {
      window.clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
    const recog = recognitionRef.current;
    if (recog) {
      recognitionRef.current = null;
      recog.onresult = null;
      recog.onerror = null;
      recog.onend = null;
      try {
        recog.abort();
      } catch {
        // Ignore stop errors
      }
    }
  }, []);

  const submitUserSpeech = useCallback(
    async (text: string) => {
      const cleaned = text.trim();
      if (!cleaned || isProcessingRef.current || !isOpenRef.current) return;

      isProcessingRef.current = true;
      awaitingSpeechStartRef.current = false;
      stopListening();
      updateStatus("thinking");

      try {
        const reply = await callbacksRef.current.onSendMessage(cleaned);
        if (!isOpenRef.current) return;

        if (typeof reply === "string" && reply.trim()) {
          awaitingSpeechStartRef.current = true;
          callbacksRef.current.onSpeak(reply);

          if (speechFallbackTimerRef.current !== null) {
            window.clearTimeout(speechFallbackTimerRef.current);
          }
          speechFallbackTimerRef.current = window.setTimeout(() => {
            if (!isOpenRef.current) return;
            if (awaitingSpeechStartRef.current && statusRef.current === "thinking") {
              awaitingSpeechStartRef.current = false;
              isProcessingRef.current = false;
              updateStatus(micDesiredRef.current ? "listening" : "idle");
            }
          }, 18000);
          return;
        }
      } catch {
        // Fall through to recovery below
      }

      isProcessingRef.current = false;
      if (isOpenRef.current) {
        updateStatus(micDesiredRef.current ? "listening" : "idle");
      }
    },
    [stopListening, updateStatus]
  );

  const startListening = useCallback(() => {
    if (!isOpenRef.current || isProcessingRef.current) return;

    const SpeechCtor =
      (window as unknown as { SpeechRecognition?: SpeechRecognitionCtor }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: SpeechRecognitionCtor })
        .webkitSpeechRecognition;

    micDesiredRef.current = true;
    stopListening();
    bufferedTextRef.current = "";
    updateStatus("listening");

    // Still keep orb live with microphone analyzer even if Web Speech API is unavailable
    if (!SpeechCtor) return;

    try {
      const recog = new SpeechCtor();
      recog.continuous = false;
      recog.interimResults = true;
      recog.lang = "en-US";
      recognitionRef.current = recog;

      recog.onresult = (event: SpeechRecognitionEventLike) => {
        let finalChunk = "";
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const res = event.results[i];
          if (res.isFinal) {
            finalChunk += res[0]?.transcript || "";
          }
        }
        if (finalChunk.trim()) {
          bufferedTextRef.current = `${bufferedTextRef.current} ${finalChunk}`.trim();
        }
      };

      recog.onerror = (event: SpeechRecognitionErrorEventLike) => {
        if (event.error === "not-allowed" || event.error === "service-not-allowed") {
          micDesiredRef.current = false;
          stopListening();
          if (!isProcessingRef.current) {
            updateStatus("idle");
          }
        } else if (event.error === "network" || event.error === "audio-capture") {
          // Stop SpeechRecognition retry spin when engine lacks offline/cloud STT, keeping mic orb reactive
          stopListening();
        }
      };

      recog.onend = () => {
        if (recognitionRef.current === recog) {
          recognitionRef.current = null;
        }
        if (!isOpenRef.current) return;

        const captured = bufferedTextRef.current.trim();
        bufferedTextRef.current = "";

        if (captured && !isProcessingRef.current) {
          void submitUserSpeech(captured);
          return;
        }

        // Continue listening smoothly when Web Speech ends on silence
        if (
          micDesiredRef.current &&
          !isProcessingRef.current &&
          statusRef.current === "listening"
        ) {
          restartTimerRef.current = window.setTimeout(() => {
            if (
              isOpenRef.current &&
              micDesiredRef.current &&
              !isProcessingRef.current &&
              statusRef.current === "listening"
            ) {
              startListening();
            }
          }, 250);
        }
      };

      recog.start();
    } catch {
      // Keep mic-reactive orb listening state without crashing
    }
  }, [stopListening, submitUserSpeech, updateStatus]);

  // Sync modal open/close lifecycle strictly on isOpen changes
  useEffect(() => {
    isOpenRef.current = isOpen;
    if (isOpen) {
      isProcessingRef.current = false;
      awaitingSpeechStartRef.current = false;
      wasSpeakingRef.current = false;
      startListening();
    } else {
      micDesiredRef.current = false;
      isProcessingRef.current = false;
      awaitingSpeechStartRef.current = false;
      wasSpeakingRef.current = false;
      clearTimers();
      stopListening();
      callbacksRef.current.onStopSpeech();
      updateStatus("idle");
    }
  }, [clearTimers, isOpen, startListening, stopListening, updateStatus]);

  // Reflect live TTS speaking state and automatically resume listening when Megan finishes
  useEffect(() => {
    if (!isOpen) return;

    if (isSpeaking) {
      wasSpeakingRef.current = true;
      awaitingSpeechStartRef.current = false;
      isProcessingRef.current = false;
      if (speechFallbackTimerRef.current !== null) {
        window.clearTimeout(speechFallbackTimerRef.current);
        speechFallbackTimerRef.current = null;
      }
      stopListening();
      updateStatus("speaking");
    } else if (wasSpeakingRef.current) {
      wasSpeakingRef.current = false;
      isProcessingRef.current = false;
      if (micDesiredRef.current) {
        startListening();
      } else {
        updateStatus("idle");
      }
    }
  }, [isOpen, isSpeaking, startListening, stopListening, updateStatus]);

  // Ensure full cleanup on unmount only
  useEffect(() => {
    return () => {
      isOpenRef.current = false;
      micDesiredRef.current = false;
      clearTimers();
      stopListening();
      callbacksRef.current.onStopSpeech();
    };
  }, [clearTimers, stopListening]);

  const toggleMic = useCallback(() => {
    if (statusRef.current === "speaking") {
      awaitingSpeechStartRef.current = false;
      wasSpeakingRef.current = false;
      isProcessingRef.current = false;
      callbacksRef.current.onStopSpeech();
      startListening();
      return;
    }

    if (statusRef.current === "listening") {
      micDesiredRef.current = false;
      stopListening();
      updateStatus("idle");
    } else {
      isProcessingRef.current = false;
      startListening();
    }
  }, [startListening, stopListening, updateStatus]);

  const handleClose = useCallback(() => {
    micDesiredRef.current = false;
    isProcessingRef.current = false;
    awaitingSpeechStartRef.current = false;
    wasSpeakingRef.current = false;
    clearTimers();
    stopListening();
    callbacksRef.current.onStopSpeech();
    updateStatus("idle");
    callbacksRef.current.onClose();
  }, [clearTimers, stopListening, updateStatus]);

  if (!isOpen) return null;

  const isMicActive = status === "listening";

  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-between bg-[#000000] select-none animate-fade-in">
      {/* Centered Voice-Reactive Cloud Orb */}
      <div className="flex-1 flex items-center justify-center p-6">
        <VoiceOrb
          status={status}
          onClick={toggleMic}
          ariaLabel={isMicActive ? "Mute microphone" : "Activate microphone"}
        />
      </div>

      {/* Minimal Bottom Control Bar */}
      <div className="w-full bg-[#161618] border-t border-white/[0.08] py-4 px-6 flex items-center justify-center gap-4">
        <button
          type="button"
          onClick={toggleMic}
          className={`w-11 h-11 rounded-full flex items-center justify-center transition-all ${
            isMicActive
              ? "bg-[#3b82f6] hover:bg-[#2563eb] text-white shadow-[0_0_20px_rgba(59,130,246,0.45)]"
              : "bg-[#252529] hover:bg-[#313137] text-white/80 hover:text-white border border-white/[0.08]"
          }`}
          aria-label={isMicActive ? "Mute microphone" : "Unmute microphone"}
          title={isMicActive ? "Mute microphone" : "Unmute microphone"}
        >
          {isMicActive ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
        </button>

        <button
          type="button"
          onClick={handleClose}
          className="w-11 h-11 rounded-full flex items-center justify-center bg-[#252529] hover:bg-[#313137] text-white/80 hover:text-white border border-white/[0.08] transition-all"
          aria-label="Close voice mode"
          title="Close"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
