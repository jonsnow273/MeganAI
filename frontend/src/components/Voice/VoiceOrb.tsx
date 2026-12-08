import { useEffect, useRef } from "react";
import { voiceService } from "../../services/voiceService";

export type VoiceOrbStatus = "idle" | "listening" | "thinking" | "speaking";

interface VoiceOrbProps {
  status: VoiceOrbStatus;
  onClick?: () => void;
  ariaLabel?: string;
}

/**
 * Interactive 60fps HTML5 Canvas sphere orb matching a cobalt-blue & swirling
 * cloud-white sphere that dynamically pulses, swirls, and crests with live voice audio.
 */
export function VoiceOrb({ status, onClick, ariaLabel }: VoiceOrbProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const statusRef = useRef<VoiceOrbStatus>(status);
  const micLevelRef = useRef(0);

  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  // Real-time microphone RMS analyzer while actively listening
  useEffect(() => {
    if (status !== "listening") {
      micLevelRef.current = 0;
      return;
    }

    let cancelled = false;
    let stream: MediaStream | null = null;
    let audioCtx: AudioContext | null = null;
    let analyser: AnalyserNode | null = null;
    let rafId = 0;

    const startMicMeter = async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) return;
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });

        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;

        audioCtx = new AudioCtx();
        const source = audioCtx.createMediaStreamSource(stream);
        analyser = audioCtx.createAnalyser();
        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.72;
        source.connect(analyser);

        const data = new Uint8Array(analyser.fftSize);
        const sample = () => {
          if (cancelled || !analyser) return;
          analyser.getByteTimeDomainData(data);
          let sumSq = 0;
          for (let i = 0; i < data.length; i++) {
            const norm = (data[i] - 128) / 128;
            sumSq += norm * norm;
          }
          const rms = Math.sqrt(sumSq / data.length);
          // Gate tiny background floor noise and scale speech peaks smoothly into [0, 1]
          const gated = Math.max(0, rms - 0.012);
          micLevelRef.current = Math.min(1, gated * 5.2);
          rafId = requestAnimationFrame(sample);
        };

        rafId = requestAnimationFrame(sample);
      } catch {
        // Gracefully stay at 0 if mic access is denied or unavailable
        micLevelRef.current = 0;
      }
    };

    void startMicMeter();

    return () => {
      cancelled = true;
      micLevelRef.current = 0;
      if (rafId) cancelAnimationFrame(rafId);
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
      }
      if (audioCtx && audioCtx.state !== "closed") {
        void audioCtx.close().catch(() => undefined);
      }
    };
  }, [status]);

  // Continuous 60fps canvas cloud-sphere rendering loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let phase = 0;
    let smoothLevel = 0;
    let lastTime = performance.now();

    const drawCloudLayer = (
      cx: number,
      cy: number,
      radius: number,
      t: number,
      energy: number,
      yBaseOffset: number,
      amp: number,
      freq: number,
      phaseShift: number,
      fillStyle: CanvasGradient | string,
      blurPx: number
    ) => {
      ctx.save();
      if (blurPx > 0) {
        ctx.filter = `blur(${blurPx}px)`;
      }
      ctx.beginPath();
      const left = cx - radius * 1.25;
      const right = cx + radius * 1.25;
      const bottom = cy + radius * 1.35;
      const steps = 42;

      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const x = left + (right - left) * u;
        const normX = (x - cx) / radius;
        const ridge =
          Math.sin(normX * freq + t + phaseShift) * amp +
          Math.sin(normX * (freq * 1.85) - t * 1.35 + phaseShift * 1.7) * (amp * 0.45) +
          Math.cos(normX * (freq * 0.7) + t * 0.6) * (amp * 0.35);

        // Gentle diagonal crest characteristic of the reference cloud orb
        const diagonalSlope = normX * radius * (0.24 - energy * 0.08);
        const y = cy + radius * yBaseOffset + diagonalSlope + ridge;

        if (i === 0) {
          ctx.moveTo(x, y);
        } else {
          ctx.lineTo(x, y);
        }
      }

      ctx.lineTo(right, bottom);
      ctx.lineTo(left, bottom);
      ctx.closePath();
      ctx.fillStyle = fillStyle;
      ctx.fill();
      ctx.restore();
    };

    const render = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const curStatus = statusRef.current;
      const outputLevel = voiceService.getAudioLevel();
      const inputLevel = curStatus === "listening" ? micLevelRef.current : 0;
      const targetLevel =
        curStatus === "speaking" || outputLevel > 0.02
          ? Math.max(outputLevel, curStatus === "speaking" ? 0.14 : 0)
          : curStatus === "listening"
          ? Math.max(inputLevel, 0.05)
          : curStatus === "thinking"
          ? 0.22 + 0.1 * Math.sin(now * 0.004)
          : 0.02;

      // Fast attack, graceful release for responsive voice motion
      const lerpRate = targetLevel > smoothLevel ? 0.28 : 0.12;
      smoothLevel += (targetLevel - smoothLevel) * lerpRate;

      const speedMultiplier =
        curStatus === "thinking" ? 2.1 : 0.65 + smoothLevel * 2.8;
      phase += dt * speedMultiplier;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cssSize = canvas.clientWidth || 260;
      const pixelSize = Math.round(cssSize * dpr);
      if (canvas.width !== pixelSize || canvas.height !== pixelSize) {
        canvas.width = pixelSize;
        canvas.height = pixelSize;
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cssSize, cssSize);

      const cx = cssSize / 2;
      const cy = cssSize / 2;
      const baseRadius = cssSize * 0.365;
      const idleBreath =
        curStatus === "idle" ? Math.sin(now * 0.0018) * 1.2 : 0;
      const radius = baseRadius * (1 + smoothLevel * 0.12) + idleBreath;

      // Subtle atmospheric aura outside the sphere scaled with live voice energy
      const auraAlpha = 0.1 + smoothLevel * 0.32;
      const auraGrad = ctx.createRadialGradient(
        cx,
        cy,
        radius * 0.72,
        cx,
        cy,
        radius * (1.3 + smoothLevel * 0.18)
      );
      auraGrad.addColorStop(0, `rgba(74, 134, 255, ${auraAlpha.toFixed(3)})`);
      auraGrad.addColorStop(0.6, `rgba(56, 118, 255, ${(auraAlpha * 0.4).toFixed(3)})`);
      auraGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = auraGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 1.5, 0, Math.PI * 2);
      ctx.fill();

      // Clip interior sphere (with subtle organic audio contour warp when vocalizing)
      ctx.save();
      ctx.beginPath();
      const arcSteps = 96;
      const wobbleStrength =
        curStatus === "idle" ? 0 : smoothLevel * (radius * 0.032);
      for (let i = 0; i <= arcSteps; i++) {
        const angle = (i / arcSteps) * Math.PI * 2;
        const deform =
          wobbleStrength *
          (Math.sin(angle * 3 + phase * 2.2) * 0.55 +
            Math.cos(angle * 5 - phase * 1.7) * 0.45);
        const r = radius + deform;
        const px = cx + Math.cos(angle) * r;
        const py = cy + Math.sin(angle) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.clip();

      // Base sky-blue gradient sphere interior
      const skyGrad = ctx.createLinearGradient(
        cx - radius * 0.2,
        cy - radius,
        cx + radius * 0.3,
        cy + radius
      );
      skyGrad.addColorStop(0, "#245ef2");
      skyGrad.addColorStop(0.42, "#4683ff");
      skyGrad.addColorStop(0.76, "#7cb0ff");
      skyGrad.addColorStop(1, "#bed5ff");
      ctx.fillStyle = skyGrad;
      ctx.fillRect(cx - radius * 1.4, cy - radius * 1.4, radius * 2.8, radius * 2.8);

      // Soft upper atmospheric highlight swirl
      const topHighlight = ctx.createRadialGradient(
        cx - radius * 0.35 + Math.cos(phase * 0.7) * radius * 0.08,
        cy - radius * 0.45 + Math.sin(phase * 0.6) * radius * 0.06,
        radius * 0.05,
        cx - radius * 0.2,
        cy - radius * 0.35,
        radius * 0.9
      );
      topHighlight.addColorStop(0, `rgba(148, 194, 255, ${(0.28 + smoothLevel * 0.25).toFixed(3)})`);
      topHighlight.addColorStop(1, "rgba(70, 131, 255, 0)");
      ctx.fillStyle = topHighlight;
      ctx.fillRect(cx - radius * 1.4, cy - radius * 1.4, radius * 2.8, radius * 2.8);

      // Swirling upper wispy cloud veil (moves crest upward slightly with loudness)
      const crestShift = -smoothLevel * 0.14;
      const upperCloudGrad = ctx.createLinearGradient(
        cx,
        cy - radius * 0.3,
        cx,
        cy + radius
      );
      upperCloudGrad.addColorStop(0, "rgba(255, 255, 255, 0.78)");
      upperCloudGrad.addColorStop(0.35, "rgba(241, 247, 255, 0.92)");
      upperCloudGrad.addColorStop(1, "rgba(182, 209, 255, 0.96)");
      drawCloudLayer(
        cx,
        cy,
        radius,
        phase * 1.15,
        smoothLevel,
        -0.06 + crestShift,
        radius * (0.09 + smoothLevel * 0.14),
        2.1,
        0.4,
        upperCloudGrad,
        9
      );

      // Bright frothy main cloud ridge
      const midCloudGrad = ctx.createLinearGradient(
        cx - radius * 0.3,
        cy - radius * 0.15,
        cx + radius * 0.2,
        cy + radius
      );
      midCloudGrad.addColorStop(0, "rgba(255, 255, 255, 0.98)");
      midCloudGrad.addColorStop(0.45, "rgba(235, 244, 255, 0.94)");
      midCloudGrad.addColorStop(1, "rgba(174, 203, 255, 0.98)");
      drawCloudLayer(
        cx,
        cy,
        radius,
        phase * 1.6,
        smoothLevel,
        0.04 + crestShift * 0.85,
        radius * (0.075 + smoothLevel * 0.16),
        2.7,
        2.1,
        midCloudGrad,
        5
      );

      // Lower misty periwinkle vapor cushion
      const lowerCloudGrad = ctx.createLinearGradient(
        cx,
        cy + radius * 0.1,
        cx,
        cy + radius * 1.05
      );
      lowerCloudGrad.addColorStop(0, "rgba(222, 236, 255, 0.85)");
      lowerCloudGrad.addColorStop(0.6, "rgba(195, 217, 255, 0.95)");
      lowerCloudGrad.addColorStop(1, "rgba(164, 193, 255, 1)");
      drawCloudLayer(
        cx,
        cy,
        radius,
        phase * 0.95,
        smoothLevel,
        0.3 + crestShift * 0.5,
        radius * (0.06 + smoothLevel * 0.11),
        1.7,
        4.2,
        lowerCloudGrad,
        10
      );

      // Subtle inner rim vignette so sphere reads three-dimensional against black
      const innerRim = ctx.createRadialGradient(
        cx,
        cy - radius * 0.08,
        radius * 0.62,
        cx,
        cy,
        radius * 1.03
      );
      innerRim.addColorStop(0, "rgba(255, 255, 255, 0)");
      innerRim.addColorStop(0.84, "rgba(30, 64, 175, 0.08)");
      innerRim.addColorStop(1, "rgba(12, 31, 88, 0.36)");
      ctx.fillStyle = innerRim;
      ctx.fillRect(cx - radius * 1.3, cy - radius * 1.3, radius * 2.6, radius * 2.6);

      ctx.restore();

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel || "Toggle voice microphone"}
      className="relative flex items-center justify-center rounded-full focus:outline-none cursor-pointer transition-transform duration-150 active:scale-[0.97]"
    >
      <canvas
        ref={canvasRef}
        className="w-[240px] h-[240px] sm:w-[272px] sm:h-[272px] block"
      />
    </button>
  );
}
