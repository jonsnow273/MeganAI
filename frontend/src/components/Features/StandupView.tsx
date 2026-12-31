import { useState, type ReactNode } from "react";
import {
  FileText,
  GitCommit,
  Brain,
  Monitor,
  Copy,
  Check,
  Download,
  Calendar,
  PanelLeftOpen,
  PanelRightOpen,
  PanelRightClose,
  Unlink,
  Link2,
} from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkBreaks from "remark-breaks";

interface StandupViewProps {
  isDark?: boolean;
  zoomControl?: ReactNode;
  inspectorOpen?: boolean;
  onToggleInspector?: () => void;
  onOpenMobileMenu?: () => void;
}

interface AttachedGithub {
  username: string;
  repo: string;
}

interface StandupPreviewReport {
  date: string;
  githubHandle: string | null;
  githubRepo: string | null;
  markdown: string;
  plainText: string;
  commitCount: number;
  focusLabel: string;
}

function getTodayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
}

function GitHubMark({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.02 10.02 0 0 0 22 12.017C22 6.484 17.522 2 12 2Z" />
    </svg>
  );
}

function buildDesignPreviewReport(params: {
  date: string;
  github: AttachedGithub | null;
  includeGit: boolean;
  includeFocus: boolean;
  includeMemory: boolean;
  blockers: string;
  tomorrowPlan: string;
}): StandupPreviewReport {
  const { date, github, includeGit, includeFocus, includeMemory, blockers, tomorrowPlan } = params;
  const repoLabel = github?.repo ? ` (${github.repo})` : "";
  const sectionsMd: string[] = [`## Daily Standup — ${date}`];
  const sectionsTxt: string[] = [`Daily Standup - ${date}`];

  if (includeGit) {
    if (github) {
      sectionsMd.push(
        `### Commits (@${github.username}${repoLabel})\n- Commits from **@${github.username}** on **${date}** will be fetched here.\n- Example: \`feat(ui): update Standup layout & GitHub attachment preview\``
      );
      sectionsTxt.push(
        `Commits (@${github.username}${repoLabel}):\n- Commits for ${date} will be fetched once GitHub sync is enabled.`
      );
    } else {
      sectionsMd.push(
        `### Local Git Activity\n- Local repository commits for **${date}** will appear here.\n- Attach a GitHub account to pull remote commit history for **${date}**.`
      );
      sectionsTxt.push(
        `Local Git Activity:\n- Local commits for ${date} (attach GitHub to include remote commits).`
      );
    }
  }

  if (includeFocus) {
    sectionsMd.push(
      `### Focus & Tools\n- Deep work summary and primary workspace apps for **${date}** (design preview).`
    );
    sectionsTxt.push(`Focus & Tools:\n- Focus summary for ${date} (design preview).`);
  }

  if (includeMemory) {
    sectionsMd.push(
      `### Screen Context\n- Highlights from **Time Machine** snapshots captured on **${date}** (design preview).`
    );
    sectionsTxt.push(`Screen Context:\n- Screen snapshots from ${date} (design preview).`);
  }

  const cleanBlockers = blockers.trim();
  if (cleanBlockers) {
    sectionsMd.push(`### Blockers\n- ${cleanBlockers}`);
    sectionsTxt.push(`Blockers:\n- ${cleanBlockers}`);
  }

  const cleanPlan = tomorrowPlan.trim();
  if (cleanPlan) {
    sectionsMd.push(`### Next Plan\n- ${cleanPlan}`);
    sectionsTxt.push(`Next Plan:\n- ${cleanPlan}`);
  }

  return {
    date,
    githubHandle: github?.username || null,
    githubRepo: github?.repo || null,
    markdown: sectionsMd.join("\n\n"),
    plainText: sectionsTxt.join("\n\n"),
    commitCount: includeGit ? 3 : 0,
    focusLabel: includeFocus ? "2h 15m" : "—",
  };
}

/**
 * Redesigned Daily Standup workspace matching Megan's Obsidian/Light inset layout
 * with frontend-only GitHub account attachment and report preview.
 */
export function StandupView({
  isDark = true,
  zoomControl,
  inspectorOpen = false,
  onToggleInspector,
  onOpenMobileMenu,
}: StandupViewProps) {
  const [activeTab, setActiveTab] = useState<"generator" | "history">("generator");
  const [outputFormat, setOutputFormat] = useState<"markdown" | "plain">("markdown");
  const [targetDate, setTargetDate] = useState<string>(getTodayIso);

  const [githubAccount, setGithubAccount] = useState<AttachedGithub | null>(() => {
    try {
      const saved = localStorage.getItem("megan_standup_github");
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [editingGithub, setEditingGithub] = useState<boolean>(false);
  const [githubInput, setGithubInput] = useState<string>(() => githubAccount?.username || "");
  const [repoInput, setRepoInput] = useState<string>(() => githubAccount?.repo || "");

  const [includeGit, setIncludeGit] = useState<boolean>(true);
  const [includeFocus, setIncludeFocus] = useState<boolean>(true);
  const [includeMemory, setIncludeMemory] = useState<boolean>(true);
  const [blockers, setBlockers] = useState<string>("");
  const [tomorrowPlan, setTomorrowPlan] = useState<string>("");

  const [report, setReport] = useState<StandupPreviewReport | null>(null);
  const [history, setHistory] = useState<StandupPreviewReport[]>(() => [
    buildDesignPreviewReport({
      date: getTodayIso(),
      github: null,
      includeGit: true,
      includeFocus: true,
      includeMemory: true,
      blockers: "",
      tomorrowPlan: "",
    }),
  ]);
  const [copied, setCopied] = useState<boolean>(false);

  const persistGithub = (next: AttachedGithub | null) => {
    setGithubAccount(next);
    try {
      if (next) {
        localStorage.setItem("megan_standup_github", JSON.stringify(next));
      } else {
        localStorage.removeItem("megan_standup_github");
      }
    } catch {
      // Ignore storage errors
    }
  };

  const handleAttachGithub = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedUser = githubInput
      .trim()
      .replace(/^https?:\/\/(www\.)?github\.com\//i, "")
      .replace(/^@/, "")
      .split("/")[0]
      .trim();
    if (!cleanedUser) return;

    const cleanedRepo = repoInput.trim().replace(/^https?:\/\/(www\.)?github\.com\//i, "");
    persistGithub({ username: cleanedUser, repo: cleanedRepo });
    setGithubInput(cleanedUser);
    setRepoInput(cleanedRepo);
    setEditingGithub(false);
  };

  const handleDetachGithub = () => {
    persistGithub(null);
    setEditingGithub(false);
  };

  const handleGeneratePreview = () => {
    const nextReport = buildDesignPreviewReport({
      date: targetDate,
      github: githubAccount,
      includeGit,
      includeFocus,
      includeMemory,
      blockers,
      tomorrowPlan,
    });
    setReport(nextReport);
    setHistory((prev) => [nextReport, ...prev.filter((item) => item.date !== nextReport.date)]);
    setActiveTab("generator");
  };

  const handleCopy = () => {
    if (!report) return;
    const content = outputFormat === "markdown" ? report.markdown : report.plainText;
    void navigator.clipboard?.writeText(content);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleDownload = () => {
    if (!report) return;
    const content = outputFormat === "markdown" ? report.markdown : report.plainText;
    const ext = outputFormat === "markdown" ? "md" : "txt";
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `standup_${report.date}.${ext}`;
    link.click();
    URL.revokeObjectURL(url);
  };

  // Megan Obsidian / Light theme tokens
  const bgCanvas = isDark ? "bg-[#171717]" : "bg-[#d4cfc9]";
  const bgRow = isDark ? "bg-[#1c1c1c]" : "bg-[#dcd7d1]";
  const bgRowHover = isDark ? "hover:bg-[#232323]" : "hover:bg-[#e4dfd9]";
  const bgAction = isDark ? "bg-[#212121]" : "bg-[#c8c2bc]";
  const bgActionHover = isDark ? "hover:bg-[#282828]" : "hover:bg-[#beb8b1]";
  const borderCol = isDark ? "border-[#c2bcb6]/15" : "border-[#0f0f0f]/20";
  const textMain = isDark ? "text-[#c2bcb6]" : "text-[#0f0f0f]";
  const textMuted = isDark ? "text-[#c2bcb6]/60" : "text-[#0f0f0f]/65";
  const textSubtle = isDark ? "text-[#c2bcb6]/45" : "text-[#0f0f0f]/50";

  const proseStyle = isDark
    ? "prose prose-sm max-w-none text-[12.5px] sm:text-[13px] text-[#c2bcb6] prose-p:my-1.5 prose-p:leading-[1.58] prose-p:text-[#c2bcb6] prose-headings:text-[#c2bcb6] prose-headings:font-semibold prose-headings:tracking-tight prose-h2:text-[15px] prose-h2:mt-1 prose-h2:mb-2 prose-h3:text-[13px] prose-h3:mt-3 prose-h3:mb-1 prose-strong:text-[#e2ddd7] prose-ul:my-1.5 prose-ul:list-disc prose-ul:pl-4 prose-li:my-0.5 prose-li:text-[#c2bcb6] prose-li:marker:text-[#c2bcb6]/55 prose-code:text-[#c2bcb6] prose-code:font-mono prose-code:text-[11.5px] prose-code:bg-[#222222] prose-code:border prose-code:border-[#c2bcb6]/20 prose-code:px-1 prose-code:py-0.5 prose-code:rounded-[2px] prose-code:before:content-none prose-code:after:content-none"
    : "prose prose-sm max-w-none text-[12.5px] sm:text-[13px] text-[#0f0f0f] prose-p:my-1.5 prose-p:leading-[1.58] prose-p:text-[#0f0f0f] prose-headings:text-[#0f0f0f] prose-headings:font-semibold prose-headings:tracking-tight prose-h2:text-[15px] prose-h2:mt-1 prose-h2:mb-2 prose-h3:text-[13px] prose-h3:mt-3 prose-h3:mb-1 prose-strong:text-[#0f0f0f] prose-ul:my-1.5 prose-ul:list-disc prose-ul:pl-4 prose-li:my-0.5 prose-li:text-[#0f0f0f] prose-li:marker:text-[#0f0f0f]/60 prose-code:text-[#0f0f0f] prose-code:font-mono prose-code:text-[11.5px] prose-code:bg-[#c8c2bc] prose-code:border prose-code:border-[#0f0f0f]/20 prose-code:px-1 prose-code:py-0.5 prose-code:rounded-[2px] prose-code:before:content-none prose-code:after:content-none";

  const showGithubForm = !githubAccount || editingGithub;

  return (
    <div className={`relative flex flex-col flex-1 min-h-0 overflow-hidden ${bgCanvas} transition-colors`}>
      {/* Compact Top Strip matching Assistant / Screen Copilot / Time Machine */}
      <div className={`h-9 flex items-center justify-between px-3 border-b ${borderCol} flex-shrink-0 gap-2`}>
        <div className="flex items-center gap-2 min-w-0">
          {onOpenMobileMenu && (
            <button
              type="button"
              onClick={onOpenMobileMenu}
              className={`md:hidden w-6 h-6 rounded-[3px] ${bgRow} border ${borderCol} flex items-center justify-center ${textMain}`}
              aria-label="Open menu"
            >
              <PanelLeftOpen className="w-3.5 h-3.5" />
            </button>
          )}
          <span className={`text-[12px] font-medium ${textMain}`}>Standup</span>

          <div className={`flex items-center p-0.5 rounded-[4px] border ${borderCol} ${bgRow} ml-1`}>
            <button
              type="button"
              onClick={() => setActiveTab("generator")}
              className={`px-2 py-0.5 rounded-[3px] text-[10.5px] font-medium transition-colors ${
                activeTab === "generator" ? "bg-[#1e3c73] text-[#f0f3f8]" : textMuted
              }`}
            >
              Generator
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("history")}
              className={`px-2 py-0.5 rounded-[3px] text-[10.5px] font-medium transition-colors flex items-center gap-1 ${
                activeTab === "history" ? "bg-[#1e3c73] text-[#f0f3f8]" : textMuted
              }`}
            >
              <span>History</span>
              <span className="font-mono text-[9.5px] opacity-80">{history.length}</span>
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-shrink-0">
          <button
            type="button"
            onClick={handleGeneratePreview}
            className="h-6 px-2.5 rounded-[3px] bg-[#1e3c73] hover:bg-[#274b8e] border border-[#38bdf8]/40 text-[#f0f3f8] text-[10.5px] font-medium flex items-center gap-1.5 transition-colors"
          >
            <FileText className="w-3 h-3 text-[#7dd3fc]" />
            <span>Generate</span>
          </button>

          {zoomControl}

          {onToggleInspector && (
            <button
              type="button"
              onClick={onToggleInspector}
              className={`hidden lg:flex items-center gap-1.5 h-6 px-2 rounded-[3px] border text-[10.5px] font-medium transition-colors ${
                inspectorOpen
                  ? "bg-[#1e3c73] border-[#c2bcb6]/30 text-[#c2bcb6]"
                  : `${bgRow} ${borderCol} ${textMain} hover:border-[#1e3c73]`
              }`}
              title="Toggle Workspace Inspector (Ctrl+.)"
            >
              {inspectorOpen ? (
                <PanelRightClose className="w-3 h-3" />
              ) : (
                <PanelRightOpen className="w-3 h-3" />
              )}
              <span>Inspector</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Content */}
      {activeTab === "generator" ? (
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
          {/* Left Configuration Column */}
          <div
            className={`w-full lg:w-80 border-b lg:border-b-0 lg:border-r ${borderCol} p-3.5 overflow-y-auto space-y-3.5 flex-shrink-0`}
          >
            {/* Title + 1-line summary */}
            <div>
              <h1 className={`text-[15px] font-semibold tracking-tight ${textMain}`}>
                Daily Standup
              </h1>
              <p className={`text-[11.5px] ${textMuted} mt-0.5`}>
                Compile commits, focus metrics, and screen context for any day.
              </p>
            </div>

            {/* Report Date */}
            <div>
              <label className={`block text-[10px] font-mono uppercase tracking-wider ${textSubtle} mb-1`}>
                Report Date
              </label>
              <div className={`flex items-center gap-2 h-8 px-2.5 rounded-[4px] border ${borderCol} ${bgRow}`}>
                <Calendar className={`w-3.5 h-3.5 ${textSubtle} flex-shrink-0`} />
                <input
                  type="date"
                  value={targetDate}
                  onChange={(e) => setTargetDate(e.target.value)}
                  className={`flex-1 bg-transparent text-[11.5px] font-mono ${textMain} focus:outline-none cursor-pointer`}
                />
              </div>
            </div>

            {/* Attach GitHub Account Card (Design Preview) */}
            <div className={`rounded-[5px] border ${borderCol} ${bgRow} p-3 space-y-2.5`}>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <GitHubMark className={`w-4 h-4 ${textMain} flex-shrink-0`} />
                  <span className={`text-[12px] font-medium ${textMain} truncate`}>
                    GitHub Account
                  </span>
                </div>
                <span
                  className={`px-1.5 py-0.5 rounded-[3px] border text-[9.5px] font-mono flex items-center gap-1 ${
                    githubAccount
                      ? "bg-[#1e3c73] border-[#38bdf8]/40 text-[#e0f2fe]"
                      : `${bgAction} ${borderCol} ${textMuted}`
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      githubAccount ? "bg-emerald-400" : isDark ? "bg-[#c2bcb6]/40" : "bg-[#0f0f0f]/40"
                    }`}
                  />
                  <span>{githubAccount ? "Attached" : "Not linked"}</span>
                </span>
              </div>

              {showGithubForm ? (
                <form onSubmit={handleAttachGithub} className="space-y-2">
                  <input
                    type="text"
                    value={githubInput}
                    onChange={(e) => setGithubInput(e.target.value)}
                    placeholder="GitHub username (e.g. jonsnow273)"
                    className={`w-full h-7 px-2.5 rounded-[4px] border ${borderCol} ${bgCanvas} text-[11.5px] ${textMain} placeholder:opacity-45 focus:outline-none focus:border-[#1e3c73]`}
                  />
                  <input
                    type="text"
                    value={repoInput}
                    onChange={(e) => setRepoInput(e.target.value)}
                    placeholder="Optional repo filter (owner/repo)"
                    className={`w-full h-7 px-2.5 rounded-[4px] border ${borderCol} ${bgCanvas} text-[11.5px] ${textMain} placeholder:opacity-45 focus:outline-none focus:border-[#1e3c73]`}
                  />
                  <div className="flex items-center gap-1.5">
                    <button
                      type="submit"
                      disabled={!githubInput.trim()}
                      className="flex-1 h-7 px-2.5 rounded-[4px] bg-[#1e3c73] hover:bg-[#274b8e] border border-[#38bdf8]/40 text-[#f0f3f8] text-[11px] font-medium flex items-center justify-center gap-1.5 disabled:opacity-45 transition-colors"
                    >
                      <Link2 className="w-3 h-3" />
                      <span>Attach Account</span>
                    </button>
                    {githubAccount && editingGithub && (
                      <button
                        type="button"
                        onClick={() => setEditingGithub(false)}
                        className={`h-7 px-2.5 rounded-[4px] border ${borderCol} ${bgAction} ${bgActionHover} text-[11px] ${textMuted}`}
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </form>
              ) : (
                <div className="space-y-2">
                  <div
                    className={`px-2.5 py-2 rounded-[4px] border ${borderCol} ${bgAction} flex items-center justify-between gap-2`}
                  >
                    <div className="min-w-0">
                      <div className={`text-[12px] font-medium font-mono ${textMain} truncate`}>
                        @{githubAccount.username}
                      </div>
                      <div className={`text-[10.5px] ${textMuted} truncate`}>
                        {githubAccount.repo ? githubAccount.repo : "All repositories"} · {targetDate}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setGithubInput(githubAccount.username);
                        setRepoInput(githubAccount.repo);
                        setEditingGithub(true);
                      }}
                      className={`flex-1 h-7 px-2 rounded-[3px] border ${borderCol} ${bgAction} ${bgActionHover} text-[10.5px] font-medium ${textMain}`}
                    >
                      Change
                    </button>
                    <button
                      type="button"
                      onClick={handleDetachGithub}
                      className={`h-7 px-2.5 rounded-[3px] border ${borderCol} ${bgAction} ${bgActionHover} text-[10.5px] font-medium ${textMuted} flex items-center gap-1`}
                    >
                      <Unlink className="w-3 h-3" />
                      <span>Detach</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Activity Sources */}
            <div className="space-y-1.5">
              <label className={`block text-[10px] font-mono uppercase tracking-wider ${textSubtle}`}>
                Sources
              </label>

              <label
                className={`flex items-center gap-2.5 px-2.5 py-2 rounded-[4px] border ${borderCol} ${bgRow} ${bgRowHover} cursor-pointer text-[11.5px] ${textMain} transition-colors`}
              >
                <input
                  type="checkbox"
                  checked={includeGit}
                  onChange={(e) => setIncludeGit(e.target.checked)}
                  className="accent-[#38bdf8]"
                />
                <GitCommit className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" />
                <span className="truncate">
                  {githubAccount ? `GitHub (@${githubAccount.username})` : "Git Commits"}
                </span>
              </label>

              <label
                className={`flex items-center gap-2.5 px-2.5 py-2 rounded-[4px] border ${borderCol} ${bgRow} ${bgRowHover} cursor-pointer text-[11.5px] ${textMain} transition-colors`}
              >
                <input
                  type="checkbox"
                  checked={includeFocus}
                  onChange={(e) => setIncludeFocus(e.target.checked)}
                  className="accent-[#38bdf8]"
                />
                <Brain className="w-3.5 h-3.5 text-[#38bdf8] flex-shrink-0" />
                <span>Focus Coach</span>
              </label>

              <label
                className={`flex items-center gap-2.5 px-2.5 py-2 rounded-[4px] border ${borderCol} ${bgRow} ${bgRowHover} cursor-pointer text-[11.5px] ${textMain} transition-colors`}
              >
                <input
                  type="checkbox"
                  checked={includeMemory}
                  onChange={(e) => setIncludeMemory(e.target.checked)}
                  className="accent-[#38bdf8]"
                />
                <Monitor className="w-3.5 h-3.5 text-[#7dd3fc] flex-shrink-0" />
                <span>Time Machine</span>
              </label>
            </div>

            {/* Blockers & Next Plan */}
            <div className="space-y-2.5">
              <div>
                <label className={`block text-[10px] font-mono uppercase tracking-wider ${textSubtle} mb-1`}>
                  Blockers
                </label>
                <textarea
                  value={blockers}
                  onChange={(e) => setBlockers(e.target.value)}
                  rows={2}
                  placeholder="Optional blockers..."
                  className={`w-full px-2.5 py-1.5 rounded-[4px] border ${borderCol} ${bgRow} text-[11.5px] ${textMain} placeholder:opacity-45 focus:outline-none focus:border-[#1e3c73] resize-none`}
                />
              </div>

              <div>
                <label className={`block text-[10px] font-mono uppercase tracking-wider ${textSubtle} mb-1`}>
                  Next Plan
                </label>
                <textarea
                  value={tomorrowPlan}
                  onChange={(e) => setTomorrowPlan(e.target.value)}
                  rows={2}
                  placeholder="Optional next steps..."
                  className={`w-full px-2.5 py-1.5 rounded-[4px] border ${borderCol} ${bgRow} text-[11.5px] ${textMain} placeholder:opacity-45 focus:outline-none focus:border-[#1e3c73] resize-none`}
                />
              </div>
            </div>

            <button
              type="button"
              onClick={handleGeneratePreview}
              className="w-full h-8 px-3 rounded-[4px] bg-[#1e3c73] hover:bg-[#274b8e] border border-[#38bdf8]/40 text-[#f0f3f8] text-[12px] font-medium flex items-center justify-center gap-1.5 transition-colors"
            >
              <FileText className="w-3.5 h-3.5 text-[#7dd3fc]" />
              <span>Generate Preview</span>
            </button>
          </div>

          {/* Right Standup Output Viewport */}
          <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
            {/* Output Toolbar */}
            <div className={`h-10 px-3.5 border-b ${borderCol} flex items-center justify-between gap-2 flex-shrink-0`}>
              <div className="flex items-center gap-2 min-w-0">
                <FileText className="w-3.5 h-3.5 text-[#38bdf8] flex-shrink-0" />
                <span className={`text-[12px] font-medium ${textMain} truncate`}>
                  {report ? `Standup · ${report.date}` : `Preview · ${targetDate}`}
                </span>
                {report?.githubHandle && (
                  <span className="px-1.5 py-0.5 rounded-[3px] bg-[#1e3c73] text-[#e0f2fe] text-[10px] font-mono truncate">
                    @{report.githubHandle}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5 flex-shrink-0">
                <div className={`flex p-0.5 rounded-[4px] border ${borderCol} ${bgRow}`}>
                  <button
                    type="button"
                    onClick={() => setOutputFormat("markdown")}
                    className={`px-2 py-0.5 rounded-[3px] text-[10.5px] font-medium transition-colors ${
                      outputFormat === "markdown" ? "bg-[#1e3c73] text-[#f0f3f8]" : textMuted
                    }`}
                  >
                    Markdown
                  </button>
                  <button
                    type="button"
                    onClick={() => setOutputFormat("plain")}
                    className={`px-2 py-0.5 rounded-[3px] text-[10.5px] font-medium transition-colors ${
                      outputFormat === "plain" ? "bg-[#1e3c73] text-[#f0f3f8]" : textMuted
                    }`}
                  >
                    Plain
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleCopy}
                  disabled={!report}
                  className={`h-7 px-2.5 rounded-[3px] border ${borderCol} ${bgRow} ${bgActionHover} text-[11px] font-medium ${textMain} flex items-center gap-1.5 disabled:opacity-40`}
                >
                  {copied ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-400" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      <span>Copy</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleDownload}
                  disabled={!report}
                  className={`w-7 h-7 rounded-[3px] border ${borderCol} ${bgRow} ${bgActionHover} ${textMain} flex items-center justify-center disabled:opacity-40`}
                  title="Download report"
                >
                  <Download className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Report Body */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6">
              {!report ? (
                <div
                  className={`h-full rounded-[5px] border ${borderCol} ${bgRow} flex flex-col items-center justify-center text-center p-6`}
                >
                  <div
                    className={`w-10 h-10 rounded-[5px] border ${borderCol} ${bgAction} flex items-center justify-center mb-3`}
                  >
                    <FileText className="w-5 h-5 text-[#38bdf8]" />
                  </div>
                  <p className={`text-[13px] font-semibold ${textMain}`}>
                    Ready for {targetDate}
                  </p>
                  <p className={`text-[11.5px] ${textMuted} mt-1 max-w-sm`}>
                    {githubAccount
                      ? `Attached @${githubAccount.username}. Generate a preview to inspect the report layout.`
                      : "Attach your GitHub account on the left and click Generate Preview."}
                  </p>
                </div>
              ) : (
                <div className={`rounded-[5px] border ${borderCol} ${bgRow} p-5 max-w-3xl`}>
                  {outputFormat === "markdown" ? (
                    <ReactMarkdown className={proseStyle} remarkPlugins={[remarkGfm, remarkBreaks]}>
                      {report.markdown}
                    </ReactMarkdown>
                  ) : (
                    <pre className={`font-mono text-[12px] ${textMain} whitespace-pre-wrap leading-relaxed`}>
                      {report.plainText}
                    </pre>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* History List View */
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="max-w-2xl mx-auto space-y-3">
            <div className="flex items-center justify-between">
              <span className={`text-[12.5px] font-semibold ${textMain}`}>
                Saved Preview Reports
              </span>
              <span className={`text-[11px] font-mono ${textMuted}`}>
                {history.length} total
              </span>
            </div>

            <div
              className={`rounded-[5px] overflow-hidden border ${borderCol} ${bgRow} divide-y ${
                isDark ? "divide-[#c2bcb6]/10" : "divide-[#0f0f0f]/15"
              }`}
            >
              {history.map((item) => (
                <button
                  key={item.date}
                  type="button"
                  onClick={() => {
                    setReport(item);
                    setTargetDate(item.date);
                    setActiveTab("generator");
                  }}
                  className={`w-full px-3.5 py-2.5 ${bgRowHover} flex items-center justify-between gap-3 text-left transition-colors`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <FileText className="w-3.5 h-3.5 text-[#38bdf8] flex-shrink-0" />
                    <span className={`text-[12px] font-medium font-mono ${textMain}`}>
                      {item.date}
                    </span>
                    {item.githubHandle && (
                      <span className="px-1.5 py-0.5 rounded-[3px] bg-[#1e3c73] text-[#e0f2fe] text-[10px] font-mono truncate">
                        @{item.githubHandle}
                      </span>
                    )}
                  </div>
                  <div className={`flex items-center gap-2 text-[10.5px] font-mono ${textMuted} flex-shrink-0`}>
                    <span>{item.commitCount} commits</span>
                    <span>·</span>
                    <span>{item.focusLabel}</span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
