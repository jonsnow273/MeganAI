import React, { useState, useEffect, useCallback } from "react";
import {
  FileText,
  GitCommit,
  Brain,
  Monitor,
  Copy,
  Check,
  Download,
  RefreshCw,
  X,
  Calendar,
  AlertCircle,
  Clock,
  Sparkles,
} from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { StandupResponse, StandupReportItem, StandupTodayPreview } from "../../types/standup";

const API_BASE = "http://localhost:8000";

interface StandupModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const StandupModal: React.FC<StandupModalProps> = ({ isOpen, onClose }) => {
  const [activeTab, setActiveTab] = useState<"generate" | "history">("generate");
  const [targetDate, setTargetDate] = useState<string>(() => new Date().toISOString().split("T")[0]);
  const [includeGit, setIncludeGit] = useState<boolean>(true);
  const [includeFocus, setIncludeFocus] = useState<boolean>(true);
  const [includeMemory, setIncludeMemory] = useState<boolean>(true);
  const [blockers, setBlockers] = useState<string>("");
  const [tomorrowPlan, setTomorrowPlan] = useState<string>("");

  const [loading, setLoading] = useState<boolean>(false);
  const [report, setReport] = useState<StandupResponse | null>(null);
  const [preview, setPreview] = useState<StandupTodayPreview | null>(null);
  const [history, setHistory] = useState<StandupReportItem[]>([]);
  const [copiedMd, setCopiedMd] = useState<boolean>(false);
  const [copiedPlain, setCopiedPlain] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const fetchPreview = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/api/standup/today/preview`);
      if (res.ok) {
        const data = await res.json();
        setPreview(data);
      }
    } catch {
      // ignore
    }
  }, []);

  const fetchHistory = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/api/standup/reports`);
      if (res.ok) {
        const data = await res.json();
        setHistory(data);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      fetchPreview();
      fetchHistory();
    }
  }, [isOpen, fetchPreview, fetchHistory]);

  const handleGenerate = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${API_BASE}/api/standup/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          target_date: targetDate,
          include_git: includeGit,
          include_focus: includeFocus,
          include_memory: includeMemory,
          blockers: blockers.trim() || null,
          tomorrow_plan: tomorrowPlan.trim() || null,
        }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.detail || `HTTP ${res.status}`);
      }

      const data: StandupResponse = await res.json();
      setReport(data);
      fetchHistory();
    } catch (err: any) {
      setError(err.message || "Failed to generate standup report");
    } finally {
      setLoading(false);
    }
  };

  const handleLoadHistory = async (reportDate: string) => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/standup/reports/${reportDate}`);
      if (res.ok) {
        const text = await res.text();
        setReport({
          markdown: text,
          plain_text: text,
          metadata: {
            report_date: reportDate,
            generated_at: new Date().toISOString(),
            commit_count: 0,
            branch: "unknown",
            productivity_score: null,
            focus_sessions: 0,
            memory_snapshots: 0,
            top_apps: [],
          },
        });
        setActiveTab("generate");
      }
    } catch {
      // ignore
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
    link.download = `standup_${report.metadata?.report_date || targetDate}.md`;
    link.click();
    URL.revokeObjectURL(url);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4 animate-fade-in">
      <div className="flex flex-col w-full max-w-5xl h-[88vh] bg-ag-sidebar border border-ag-strong rounded-2xl shadow-ag-panel overflow-hidden">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-3.5 border-b border-ag-border bg-ag-panel">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-ag-accent/15 border border-ag-accent/30 flex items-center justify-center text-ag-accent">
              <FileText className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold text-ag-primary">Standup Studio</h2>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-ag-accent/12 text-ag-accent border border-ag-accent/25">
                  Telemetry
                </span>
              </div>
              <p className="text-[11px] text-ag-secondary">
                Automated synthesis of Git commits, Focus Coach metrics, and Digital Memory context
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="flex bg-ag-canvas p-0.5 rounded-xl border border-ag-border text-xs">
              <button
                onClick={() => setActiveTab("generate")}
                className={`px-3 py-1 rounded-lg font-medium transition ${
                  activeTab === "generate"
                    ? "bg-ag-accent text-white shadow-sm"
                    : "text-ag-secondary hover:text-ag-primary"
                }`}
              >
                Generator
              </button>
              <button
                onClick={() => setActiveTab("history")}
                className={`px-3 py-1 rounded-lg font-medium transition flex items-center gap-1.5 ${
                  activeTab === "history"
                    ? "bg-ag-accent text-white shadow-sm"
                    : "text-ag-secondary hover:text-ag-primary"
                }`}
              >
                <span>History</span>
                {history.length > 0 && (
                  <span className="px-1.5 py-0.2 rounded-full bg-ag-elevated text-[10px] font-mono text-ag-secondary">
                    {history.length}
                  </span>
                )}
              </button>
            </div>

            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-ag-muted hover:text-ag-primary hover:bg-ag-hover transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="flex flex-1 overflow-hidden">
          {activeTab === "generate" ? (
            <div className="flex flex-1 overflow-hidden divide-x divide-ag-border">
              {/* Left Configuration */}
              <div className="w-80 flex flex-col p-4 bg-ag-panel/50 overflow-y-auto space-y-4 flex-shrink-0">
                <div>
                  <label className="text-[10px] font-mono font-semibold text-ag-muted uppercase tracking-wider block mb-1.5">
                    Report Date
                  </label>
                  <input
                    type="date"
                    value={targetDate}
                    onChange={(e) => setTargetDate(e.target.value)}
                    className="w-full bg-ag-canvas border border-ag-border rounded-xl px-3 py-2 text-xs text-ag-primary focus:border-ag-accent"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-mono font-semibold text-ag-muted uppercase tracking-wider block mb-2">
                    Include Subsystems
                  </label>
                  <div className="space-y-2">
                    <label className="flex items-center gap-2.5 p-2.5 rounded-xl bg-ag-panel border border-ag-border cursor-pointer hover:border-ag-strong text-xs text-ag-primary">
                      <input
                        type="checkbox"
                        checked={includeGit}
                        onChange={(e) => setIncludeGit(e.target.checked)}
                        className="rounded accent-blue-500"
                      />
                      <GitCommit className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                      <div className="flex-1 min-w-0">
                        <span className="font-medium">Git Commits</span>
                        {preview && preview.date === targetDate && (
                          <span className="text-[10px] font-mono text-ag-muted block">
                            {preview.git.commit_count} commits today
                          </span>
                        )}
                      </div>
                    </label>

                    <label className="flex items-center gap-2.5 p-2.5 rounded-xl bg-ag-panel border border-ag-border cursor-pointer hover:border-ag-strong text-xs text-ag-primary">
                      <input
                        type="checkbox"
                        checked={includeFocus}
                        onChange={(e) => setIncludeFocus(e.target.checked)}
                        className="rounded accent-blue-500"
                      />
                      <Brain className="w-4 h-4 text-ag-accent flex-shrink-0" />
                      <div className="flex-1 min-w-0">
                        <span className="font-medium">Focus Coach</span>
                        {preview && preview.date === targetDate && preview.focus.has_data && (
                          <span className="text-[10px] font-mono text-ag-muted block">
                            {preview.focus.formatted.productive || "0m"} productive
                          </span>
                        )}
                      </div>
                    </label>

                    <label className="flex items-center gap-2.5 p-2.5 rounded-xl bg-ag-panel border border-ag-border cursor-pointer hover:border-ag-strong text-xs text-ag-primary">
                      <input
                        type="checkbox"
                        checked={includeMemory}
                        onChange={(e) => setIncludeMemory(e.target.checked)}
                        className="rounded accent-blue-500"
                      />
                      <Monitor className="w-4 h-4 text-ag-indigo flex-shrink-0" />
                      <div className="flex-1 min-w-0">
                        <span className="font-medium">Digital Memory</span>
                        {preview && preview.date === targetDate && preview.memory.has_data && (
                          <span className="text-[10px] font-mono text-ag-muted block">
                            {preview.memory.snapshot_count} screen frames
                          </span>
                        )}
                      </div>
                    </label>
                  </div>
                </div>

                <div>
                  <label className="text-[10px] font-mono font-semibold text-ag-muted uppercase tracking-wider block mb-1">
                    Blockers (Optional)
                  </label>
                  <textarea
                    value={blockers}
                    onChange={(e) => setBlockers(e.target.value)}
                    placeholder="e.g. Waiting on API approval..."
                    rows={2}
                    className="w-full bg-ag-canvas border border-ag-border rounded-xl px-3 py-2 text-xs text-ag-primary placeholder-ag-muted focus:border-ag-accent resize-none"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-mono font-semibold text-ag-muted uppercase tracking-wider block mb-1">
                    Next Plan (Optional)
                  </label>
                  <textarea
                    value={tomorrowPlan}
                    onChange={(e) => setTomorrowPlan(e.target.value)}
                    placeholder="e.g. Finalize Electron packaging..."
                    rows={2}
                    className="w-full bg-ag-canvas border border-ag-border rounded-xl px-3 py-2 text-xs text-ag-primary placeholder-ag-muted focus:border-ag-accent resize-none"
                  />
                </div>

                <button
                  onClick={handleGenerate}
                  disabled={loading}
                  className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-medium bg-ag-accent hover:bg-ag-accent-hover text-white shadow-ag-glow-sm disabled:opacity-50 transition"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
                  <span>{loading ? "Synthesizing..." : "Generate Standup Report"}</span>
                </button>

                {error && (
                  <div className="p-2.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-[11px] flex items-center gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                    <span>{error}</span>
                  </div>
                )}
              </div>

              {/* Right Report Viewer */}
              <div className="flex-1 flex flex-col bg-ag-canvas overflow-hidden">
                {report ? (
                  <>
                    <div className="flex items-center justify-between px-6 py-2.5 border-b border-ag-border bg-ag-panel/60">
                      <div className="flex items-center gap-2 text-xs text-ag-secondary">
                        <Calendar className="w-3.5 h-3.5 text-ag-accent" />
                        <span className="font-medium text-ag-primary">
                          {report.metadata?.report_date || targetDate}
                        </span>
                        {report.metadata?.branch && (
                          <span className="px-2 py-0.5 rounded-md font-mono text-[10px] bg-ag-elevated border border-ag-border text-ag-secondary">
                            {report.metadata.branch}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => copyToClipboard(report.markdown, false)}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-ag-panel hover:bg-ag-hover text-ag-secondary hover:text-ag-primary border border-ag-border transition"
                        >
                          {copiedMd ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-400" />
                              <span className="text-emerald-400">Copied MD</span>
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
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-ag-panel hover:bg-ag-hover text-ag-secondary hover:text-ag-primary border border-ag-border transition"
                        >
                          {copiedPlain ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-400" />
                              <span className="text-emerald-400">Copied Text</span>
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
                          title="Download Markdown report file"
                        >
                          <Download className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="flex-1 p-6 overflow-y-auto ag-prose prose prose-sm max-w-none">
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>{report.markdown}</ReactMarkdown>
                    </div>
                  </>
                ) : (
                  <div className="flex flex-col items-center justify-center h-full text-center p-8 max-w-md mx-auto">
                    <div className="w-12 h-12 rounded-2xl bg-ag-panel border border-ag-border flex items-center justify-center text-ag-accent mb-4 shadow-ag-glow-sm">
                      <Sparkles className="w-6 h-6" />
                    </div>
                    <h3 className="text-base font-semibold text-ag-primary mb-2">
                      Ready to Synthesize Standup
                    </h3>
                    <p className="text-xs text-ag-secondary leading-relaxed mb-6">
                      Click <strong className="text-ag-primary">Generate Standup Report</strong> to synthesize today's Git commits, Focus productivity metrics, and screen context.
                    </p>
                    <button
                      onClick={handleGenerate}
                      disabled={loading}
                      className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-medium bg-ag-accent hover:bg-ag-accent-hover text-white shadow-ag-glow-sm transition"
                    >
                      <FileText className="w-4 h-4" />
                      <span>Generate Today's Report</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="flex-1 p-6 overflow-y-auto bg-ag-canvas">
              <h3 className="text-sm font-semibold text-ag-primary mb-3">Saved Standup Reports</h3>
              {history.length === 0 ? (
                <div className="text-center py-12 text-xs text-ag-muted">
                  <Clock className="w-8 h-8 mx-auto mb-2 opacity-40" />
                  <p>No saved reports found yet.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {history.map((item) => (
                    <div
                      key={item.filename}
                      className="flex items-center justify-between p-3.5 rounded-xl bg-ag-panel border border-ag-border hover:border-ag-accent/40 transition group"
                    >
                      <div className="flex items-center gap-3">
                        <div className="p-2 rounded-lg bg-ag-elevated text-ag-accent">
                          <FileText className="w-4 h-4" />
                        </div>
                        <div>
                          <p className="text-xs font-semibold text-ag-primary">
                            Standup: {item.date}
                          </p>
                          <p className="text-[10px] font-mono text-ag-muted">
                            {Math.round((item.size_bytes / 1024) * 10) / 10} KB · {item.filename}
                          </p>
                        </div>
                      </div>

                      <button
                        onClick={() => handleLoadHistory(item.date)}
                        className="px-3 py-1.5 rounded-lg text-xs font-medium bg-ag-elevated group-hover:bg-ag-accent text-ag-secondary group-hover:text-white transition"
                      >
                        View Report
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
