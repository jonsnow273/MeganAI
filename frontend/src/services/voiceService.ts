/**
 * Megan Voice Service.
 * Low-latency female neural TTS playback routed through Web Audio AnalyserNode
 * so UI components can read real-time output audio amplitude cleanly.
 */

const API = "http://localhost:8000";

export interface VoiceOption {
  id: string;
  name: string;
  gender: string;
  locale: string;
  description: string;
}

export const FEMALE_VOICE: VoiceOption = {
  id: "en-US-AvaMultilingualNeural",
  name: "Ava (Neural Female)",
  gender: "Female",
  locale: "en-US",
  description: "Warm, expressive conversational female voice",
};

interface SpeakCallbacks {
  onStart?: () => void;
  onEnded?: () => void;
  onError?: (err: unknown) => void;
}

class VoiceService {
  private currentAudio: HTMLAudioElement | null = null;
  private currentBlobUrl: string | null = null;
  private currentSource: AudioBufferSourceNode | null = null;
  private abortController: AbortController | null = null;
  private audioCtx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private timeDomainData: Uint8Array<ArrayBuffer> | null = null;
  private isAudioPlaying = false;
  private currentPlaybackId = 0;

  /**
   * Return single available female voice.
   */
  async getVoices(): Promise<VoiceOption[]> {
    return [FEMALE_VOICE];
  }

  private ensureAudioGraph(): { ctx: AudioContext; analyser: AnalyserNode } | null {
    if (typeof window === "undefined") return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.audioCtx || this.audioCtx.state === "closed") {
      this.audioCtx = new AudioCtx();
      this.analyser = this.audioCtx.createAnalyser();
      this.analyser.fftSize = 256;
      this.analyser.smoothingTimeConstant = 0.72;
      this.analyser.connect(this.audioCtx.destination);
      this.timeDomainData = new Uint8Array(this.analyser.frequencyBinCount * 2);
    }

    if (!this.analyser) {
      this.analyser = this.audioCtx.createAnalyser();
      this.analyser.fftSize = 256;
      this.analyser.smoothingTimeConstant = 0.72;
      this.analyser.connect(this.audioCtx.destination);
      this.timeDomainData = new Uint8Array(this.analyser.frequencyBinCount * 2);
    }

    return { ctx: this.audioCtx, analyser: this.analyser };
  }

  /**
   * Speak text using female Neural TTS.
   * Stops any prior request or playback first so speech never overlaps.
   */
  speak(text: string, callbacks?: SpeakCallbacks): void {
    this.stop();

    const trimmed = text.trim();
    if (!trimmed) {
      callbacks?.onEnded?.();
      return;
    }

    const playbackId = ++this.currentPlaybackId;
    const controller = new AbortController();
    this.abortController = controller;

    void this.fetchAndPlay(trimmed, playbackId, controller.signal, callbacks);
  }

  private async fetchAndPlay(
    text: string,
    playbackId: number,
    signal: AbortSignal,
    callbacks?: SpeakCallbacks
  ): Promise<void> {
    try {
      const url = `${API}/api/voice/speak?text=${encodeURIComponent(text)}`;
      const response = await fetch(url, { signal });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const arrayBuffer = await response.arrayBuffer();
      if (playbackId !== this.currentPlaybackId) return;

      const graph = this.ensureAudioGraph();
      if (graph) {
        try {
          if (graph.ctx.state === "suspended") {
            await graph.ctx.resume();
          }
          const decoded = await graph.ctx.decodeAudioData(arrayBuffer.slice(0));
          if (playbackId !== this.currentPlaybackId) return;

          const source = graph.ctx.createBufferSource();
          source.buffer = decoded;
          source.connect(graph.analyser);

          this.currentSource = source;
          this.isAudioPlaying = true;
          callbacks?.onStart?.();

          source.onended = () => {
            if (playbackId !== this.currentPlaybackId) return;
            this.currentSource = null;
            this.isAudioPlaying = false;
            callbacks?.onEnded?.();
          };

          source.start(0);
          return;
        } catch {
          // Fall back to standard blob audio element if Web Audio decoding fails
        }
      }

      if (playbackId !== this.currentPlaybackId) return;
      this.playBlobAudio(arrayBuffer, playbackId, callbacks);
    } catch (err) {
      if (playbackId !== this.currentPlaybackId) return;
      if (err instanceof DOMException && err.name === "AbortError") return;
      this.isAudioPlaying = false;
      console.warn("TTS playback error:", err);
      callbacks?.onError?.(err);
    }
  }

  private playBlobAudio(
    arrayBuffer: ArrayBuffer,
    playbackId: number,
    callbacks?: SpeakCallbacks
  ): void {
    const blobUrl = URL.createObjectURL(new Blob([arrayBuffer], { type: "audio/mpeg" }));
    this.currentBlobUrl = blobUrl;

    const audio = new Audio(blobUrl);
    this.currentAudio = audio;

    audio.onplay = () => {
      if (playbackId !== this.currentPlaybackId) return;
      this.isAudioPlaying = true;
      callbacks?.onStart?.();
    };

    audio.onended = () => {
      if (playbackId !== this.currentPlaybackId) return;
      this.cleanupAudioElement();
      this.isAudioPlaying = false;
      callbacks?.onEnded?.();
    };

    audio.onerror = (e) => {
      if (playbackId !== this.currentPlaybackId) return;
      this.cleanupAudioElement();
      this.isAudioPlaying = false;
      console.warn("TTS blob audio error:", e);
      callbacks?.onError?.(e);
    };

    const playPromise = audio.play();
    if (playPromise !== undefined) {
      playPromise.catch((err) => {
        if (playbackId === this.currentPlaybackId && err?.name !== "AbortError") {
          this.cleanupAudioElement();
          this.isAudioPlaying = false;
          callbacks?.onError?.(err);
        }
      });
    }
  }

  private cleanupAudioElement(): void {
    if (this.currentAudio) {
      try {
        this.currentAudio.pause();
        this.currentAudio.currentTime = 0;
        this.currentAudio.src = "";
        this.currentAudio.removeAttribute("src");
        this.currentAudio.onplay = null;
        this.currentAudio.onended = null;
        this.currentAudio.onerror = null;
      } catch {
        // Ignore cleanup errors
      }
      this.currentAudio = null;
    }

    if (this.currentBlobUrl) {
      try {
        URL.revokeObjectURL(this.currentBlobUrl);
      } catch {
        // Ignore cleanup errors
      }
      this.currentBlobUrl = null;
    }
  }

  /**
   * Stop any current speech playback immediately and cleanly.
   */
  stop(): void {
    this.currentPlaybackId++;

    if (this.abortController) {
      try {
        this.abortController.abort();
      } catch {
        // Ignore abort errors
      }
      this.abortController = null;
    }

    if (this.currentSource) {
      try {
        this.currentSource.onended = null;
        this.currentSource.stop();
        this.currentSource.disconnect();
      } catch {
        // Ignore stop errors if already ended
      }
      this.currentSource = null;
    }

    this.cleanupAudioElement();

    if (typeof window !== "undefined" && window.speechSynthesis) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore
      }
    }

    this.isAudioPlaying = false;
  }

  /**
   * Live normalized output speech amplitude in [0, 1] for orb visualization.
   */
  getAudioLevel(): number {
    if (!this.isAudioPlaying || !this.analyser || !this.timeDomainData) {
      return 0;
    }

    this.analyser.getByteTimeDomainData(this.timeDomainData);
    let sumSq = 0;
    const len = this.timeDomainData.length;
    for (let i = 0; i < len; i++) {
      const norm = (this.timeDomainData[i] - 128) / 128;
      sumSq += norm * norm;
    }
    const rms = Math.sqrt(sumSq / len);
    return Math.min(1, rms * 3.8);
  }

  /**
   * Whether audio is actively playing.
   */
  isPlaying(): boolean {
    return this.isAudioPlaying;
  }
}

export const voiceService = new VoiceService();
