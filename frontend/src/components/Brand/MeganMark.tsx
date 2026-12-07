import { useId } from "react";

interface Props {
  size?: number;
  className?: string;
  glow?: boolean;
  variant?: "default" | "brutalist";
  isDark?: boolean;
}

/**
 * Vector Megan AI geometric mark.
 * Supports default Antigravity styling (for unedited modals) and
 * subtle-rounded rectangular #0f0f0f / #c2bcb6 / #1e3c73 styling.
 */
export function MeganMark({
  size = 32,
  className = "",
  glow = false,
  variant = "default",
  isDark = true,
}: Props) {
  const clipId = useId();

  if (variant === "brutalist") {
    const baseFill = "#0f0f0f";
    const borderStroke = isDark ? "#c2bcb6" : "#0f0f0f";
    const letterFill = "#c2bcb6";
    const accentFill = "#1e3c73";

    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 128 128"
        width={size}
        height={size}
        className={`flex-shrink-0 ${className}`}
        aria-label="Megan AI"
      >
        <defs>
          <clipPath id={clipId}>
            <rect x="4" y="4" width="120" height="120" rx="10" />
          </clipPath>
        </defs>
        <g clipPath={`url(#${clipId})`}>
          <rect x="4" y="4" width="120" height="120" fill={baseFill} />
          <rect x="4" y="4" width="120" height="10" fill={accentFill} />
        </g>
        <rect
          x="4"
          y="4"
          width="120"
          height="120"
          rx="10"
          fill="none"
          stroke={borderStroke}
          strokeOpacity={isDark ? "0.35" : "1"}
          strokeWidth="4"
        />
        <path
          d="M 30 92 L 30 38 L 44 38 L 64 68 L 84 38 L 98 38 L 98 92 L 84 92 L 84 61 L 64 89 L 44 61 L 44 92 Z"
          fill={letterFill}
        />
      </svg>
    );
  }

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 128 128"
      width={size}
      height={size}
      className={`flex-shrink-0 ${glow ? "drop-shadow-[0_4px_14px_rgba(76,139,245,0.32)]" : ""} ${className}`}
      aria-label="Megan AI"
    >
      <defs>
        <linearGradient id="ag-mark-left" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#60a5fa" />
          <stop offset="100%" stopColor="#3b82f6" />
        </linearGradient>
        <linearGradient id="ag-mark-right" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#4c8bf5" />
          <stop offset="100%" stopColor="#6366f1" />
        </linearGradient>
        <linearGradient id="ag-mark-center" x1="0%" y1="100%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#38bdf8" />
          <stop offset="100%" stopColor="#818cf8" />
        </linearGradient>
        <radialGradient id="ag-mark-spark" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="1" />
          <stop offset="55%" stopColor="#93c5fd" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#4c8bf5" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect
        x="6"
        y="6"
        width="116"
        height="116"
        rx="28"
        fill="#13161d"
        stroke="#283040"
        strokeWidth="2.5"
      />

      <path
        d="M 32 88 L 32 44 C 32 37.37 37.37 32 44 32 C 48.2 32 51.9 34.1 54.2 37.5 L 64 52 L 48 88 Z"
        fill="url(#ag-mark-left)"
      />
      <path
        d="M 96 88 L 96 44 C 96 37.37 90.63 32 84 32 C 79.8 32 76.1 34.1 73.8 37.5 L 64 52 L 80 88 Z"
        fill="url(#ag-mark-right)"
      />
      <path
        d="M 44 88 L 64 58 L 84 88 L 72 88 L 64 74 L 56 88 Z"
        fill="url(#ag-mark-center)"
        opacity="0.96"
      />

      <circle cx="64" cy="40" r="4.8" fill="url(#ag-mark-spark)" />
      <circle cx="64" cy="40" r="1.6" fill="#ffffff" />
    </svg>
  );
}
