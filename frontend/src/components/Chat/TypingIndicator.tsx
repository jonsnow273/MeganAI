import { MeganMark } from "../Brand/MeganMark";

interface Props {
  isDark?: boolean;
}

export function TypingIndicator({ isDark = true }: Props) {
  return (
    <div className="flex items-center gap-2.5 mb-4 animate-fade-in">
      <MeganMark size={20} variant="brutalist" isDark={isDark} />
      <div className="flex items-center gap-2 py-1">
        <div className="flex gap-1.5 items-center">
          <span className="w-1.5 h-1.5 rounded-[2px] bg-[#1e3c73] animate-pulse" />
          <span
            className={`w-1.5 h-1.5 rounded-[2px] animate-pulse ${isDark ? "bg-[#c2bcb6]" : "bg-[#0f0f0f]"}`}
            style={{ animationDelay: "0.15s" }}
          />
          <span
            className="w-1.5 h-1.5 rounded-[2px] bg-[#1e3c73] animate-pulse"
            style={{ animationDelay: "0.3s" }}
          />
        </div>
        <span
          className={`text-[11px] font-mono ${
            isDark ? "text-[#c2bcb6]/60" : "text-[#0f0f0f]/65"
          }`}
        >
          Thinking
        </span>
      </div>
    </div>
  );
}
