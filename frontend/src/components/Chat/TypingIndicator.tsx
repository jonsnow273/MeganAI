import { MeganMark } from "../Brand/MeganMark";

export function TypingIndicator() {
  return (
    <div className="flex items-center gap-3.5 mb-5 animate-fade-in">
      <MeganMark size={26} glow />
      <div className="flex items-center gap-2 py-1.5">
        <div className="flex gap-1.5 items-center">
          <span className="w-1.5 h-1.5 rounded-full bg-ag-accent animate-pulse" />
          <span
            className="w-1.5 h-1.5 rounded-full bg-ag-indigo animate-pulse"
            style={{ animationDelay: "0.15s" }}
          />
          <span
            className="w-1.5 h-1.5 rounded-full bg-ag-cyan animate-pulse"
            style={{ animationDelay: "0.3s" }}
          />
        </div>
        <span className="text-[11px] font-mono text-ag-muted">Thinking</span>
      </div>
    </div>
  );
}
