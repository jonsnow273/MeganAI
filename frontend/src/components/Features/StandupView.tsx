import { useState, useEffect, useCallback } from "react";
import {
  FileText,
  GitCommit,
  Brain,
  Monitor,
  Copy,
  Check,
  Download,
  RefreshCw,
  HelpCircle,
  ArrowRight,
  Sparkles,
} from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { StandupModal } from "../Standup/StandupModal";
import type { StandupResponse, StandupTodayPreview } from "../../types/standup";

const API = "http://localhost:8000";

export function StandupView() {
  const [modalOpen, setModalOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [preview, setPreview] = useState<StandupTodayPreview | null>(null);
  const [report, setReport] = useState<StandupResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copiedMd, setCopiedMd] = useState(false);
  const [copiedPlain, setCopiedPlain] = useState(false);

  const fetchPreview = useCallback(async () => {
    try {
      const res = await fetch(`${API}/api/standup/today/preview`);
      if (res.ok) {
        const data = await res.json();
        setPreview(data);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    fetchPreview();
  }, [fetchPreview]);

  const handleQuickGenerate = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${API}/api/standup/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          include_git: true,
          include_focus: true,
          include_memory: true,
        }),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.detail || `HTTP ${res.status}`);
      }
      const data: StandupResponse = await res.json();
      setReport(data);
    } catch (e: any) {
      setError(e.message || "Failed to generate standup report");
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = (text: string, isPlain: boolean) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    if (isPlain) {
      setCopiedPlain(true);
      setTimeout(() => setCopiedPlain(false), 2000);
    } else {
      setCopiedMd(true);
      setTimeout(() => setCopiedMd(false), 2000);
    }
  };

  const handleDownload = () => {
    if (!report?.markdown) return;
    const blob = new Blob([report.markdown], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `standup_${report.metadata?.report_date || "today"}.md`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex-1 overflow-y-auto bg-ag-canvas ag-grid-bg">
      <div className="max-w-4xl mx-auto px-6 py-8">
        {/* Header */}
        <div className="flex items-center gap-3 mb-2">
          <div className="w-10 h-10 rounded-xl bg-ag-accent/15 border border-ag-accent/30 flex items-center justify-center text-ag-accent shadow-ag-glow-sm">
            <FileText className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-semibold text-ag-primary tracking-tight">
              Daily Standup Reports
            </h1>
            <p className="text-xs text-ag-secondary">
              Automatic engineering telemetry synthesis
            </p>
          </div>
        </div>

        <p className="text-xs md:text-sm text-ag-secondary mb-6 max-w-2xl leading-relaxed">
          Automatically synthesize your engineering activities into clean Markdown and plain-text standups by aggregating Git commits, Focus Coach telemetry, and Digital Memory screen context.
        </p>

        {/* How to Use Guide */}
        <div className="mb-5 p-4 rounded-2xl bg-ag-panel border border-ag-border text-xs text-ag-secondary shadow-sm space-y-2">
          <div className="flex items-center gap-2 font-semibold text-ag-primary">
            <HelpCircle className="w-4 h-4 text-ag-accent" />
            <span>Data Sources</span>
          </div>
          <ul className="list-disc list-inside space-y-1 pl-1">
            <li>
              <strong className="text-ag-primary">Git Commits:</strong> Extracts local commits for today (branch, hashes, lines changed, and messages).
            </li>
            <li>
              <strong className="text-ag-primary">Focus Coach:</strong> Summarizes active deep-work intervals and top IDE/tool usage.
            </li>
            <li>
              <strong className="text-ag-primary">Digital Memory:</strong> Correlates screen context to surface un-committed explorations.
            </li>
            <li>
              <strong className="text-ag-primary">Export:</strong> Copy clean Markdown for Slack/GitHub/Jira or Plain Text for email.
            </li>
          </ul>
        </div>

        {/* Today Preview Telemetry Bar */}
        {preview && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6">
            <div className="p-4 rounded-2xl bg-ag-panel border border-ag-border shadow-sm flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 flex-shrink-0">
                <GitCommit className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] text-ag-muted font-medium">Today Git Commits</p>
                <p className="text-sm font-semibold text-ag-primary truncate font-mono tabular-nums">
                  {preview.git.commit_count} commits ({preview.git.branch})
                </p>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-ag-panel border border-ag-border shadow-sm flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-ag-accent/10 border border-ag-accent/25 text-ag-accent flex-shrink-0">
                <Brain className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] text-ag-muted font-medium">Productive Focus</p>
                <p className="text-sm font-semibold text-ag-primary truncate font-mono tabular-nums">
                  {preview.focus.formatted?.productive || "0m logged"}
                </p>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-ag-panel border border-ag-border shadow-sm flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-ag-indigo/10 border border-ag-indigo/25 text-ag-indigo flex-shrink-0">
                <Monitor className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] text-ag-muted font-medium">Screen Memory</p>
                <p className="text-sm font-semibold text-ag-primary truncate font-mono tabular-nums">
                  {preview.memory.snapshot_count} frames recorded
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Action Controls */}
        <div className="flex flex-wrap items-center gap-3 mb-6">
          <button
            onClick={handleQuickGenerate}
            disabled={loading}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-ag-accent hover:bg-ag-accent-hover text-white text-xs font-medium transition-all disabled:opacity-50 shadow-ag-glow-sm active:scale-[0.99]"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            <span>{loading ? "Synthesizing Data..." : "Quick Generate Today Standup"}</span>
          </button>

          <button
            onClick={() => setModalOpen(true)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-ag-elevated hover:bg-ag-hover border border-ag-border text-ag-primary text-xs font-medium transition-colors"
          >
            <span>Open Standup Studio (Blockers & History)</span>
            <ArrowRight className="w-4 h-4 text-ag-secondary" />
          </button>
        </div>

        {error && (
          <div className="mb-6 p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs">
            {error}
          </div>
        )}

        {/* Generated Report Card */}
        {report && (
          <div className="rounded-2xl bg-ag-panel border border-ag-border shadow-sm overflow-hidden animate-fade-in mb-6">
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 border-b border-ag-border bg-ag-elevated/60">
              <div className="flex items-center gap-2 text-xs text-ag-secondary">
                <Sparkles className="w-4 h-4 text-ag-accent" />
                <span className="font-semibold text-ag-primary">
                  Standup Report: {report.metadata?.report_date}
                </span>
                {report.metadata?.branch && (
                  <span className="px-2 py-0.5 rounded font-mono text-[10px] bg-ag-accent/12 text-ag-accent border border-ag-accent/25 font-medium">
                    {report.metadata.branch}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => copyToClipboard(report.markdown, false)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-ag-canvas hover:bg-ag-hover text-ag-secondary hover:text-ag-primary border border-ag-border transition"
                >
                  {copiedMd ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      <span className="text-emerald-400 font-semibold">Copied MD</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy Markdown</span>
                    </>
                  )}
                </button>

                <button
                  onClick={() => copyToClipboard(report.plain_text, true)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-ag-canvas hover:bg-ag-hover text-ag-secondary hover:text-ag-primary border border-ag-border transition"
                >
                  {copiedPlain ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      <span className="text-emerald-400 font-semibold">Copied Plain</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Plain Text</span>
                    </>
                  )}
                </button>

                <button
                  onClick={handleDownload}
                  className="p-1.5 rounded-lg text-ag-secondary hover:text-ag-primary hover:bg-ag-hover border border-ag-border transition"
                  title="Download Markdown file"
                >
                  <Download className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-6 ag-prose prose prose-sm max-w-none">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>{report.markdown}</ReactMarkdown>
            </div>
          </div>
        )}

        <StandupModal isOpen={modalOpen} onClose={() => setModalOpen(false)} />
      </div>
    </div>
  );
}
