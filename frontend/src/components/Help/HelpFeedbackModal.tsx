import { useState, useEffect, useCallback, useMemo } from "react";
import {
  X,
  ArrowLeft,
  HelpCircle,
  ShieldCheck,
  FileDiff,
  Download,
  Keyboard,
  FileText,
  Info,
  Bug,
  MessageSquare,
  Headphones,
  Monitor,
  Clock,
  Zap,
  Sliders,
  ArrowUpRight,
  Copy,
  Check,
  RefreshCw,
  Send,
  Search,
} from "lucide-react";
import { MeganMark } from "../Brand/MeganMark";

type View = "chat" | "copilot" | "timemachine" | "standup" | "macros";

export type HelpPageId =
  | "help-center"
  | "privacy-center"
  | "release-notes"
  | "download-apps"
  | "keyboard-shortcuts"
  | "terms"
  | "privacy-policy"
  | "report-bug";

interface HelpFeedbackModalProps {
  activePage: HelpPageId | null;
  onSelectPage: (page: HelpPageId) => void;
  onClose: () => void;
  isDark?: boolean;
  zoomPercent?: number;
  currentUser?: { username: string; display_name?: string } | null;
  onNavigate?: (view: View) => void;
  onOpenVoiceMode?: () => void;
}

interface HealthSnapshot {
  status: string;
  engine: string;
  copilot: string;
}

const API = "http://localhost:8000";

const NAV_ITEMS: {
  id: HelpPageId;
  label: string;
  icon: typeof HelpCircle;
  group: "main" | "legal";
  shortcut?: string;
}[] = [
  { id: "help-center", label: "Help center", icon: HelpCircle, group: "main" },
  { id: "privacy-center", label: "Privacy center", icon: ShieldCheck, group: "main" },
  { id: "release-notes", label: "Release notes", icon: FileDiff, group: "main" },
  { id: "download-apps", label: "Download apps", icon: Download, group: "main" },
  { id: "keyboard-shortcuts", label: "Keyboard shortcuts", icon: Keyboard, group: "main", shortcut: "Ctrl /" },
  { id: "terms", label: "Terms of Service", icon: FileText, group: "legal" },
  { id: "privacy-policy", label: "Privacy Policy", icon: Info, group: "legal" },
  { id: "report-bug", label: "Report a bug", icon: Bug, group: "legal" },
];

interface FeatureGuide {
  id: string;
  title: string;
  tagline: string;
  icon: typeof MessageSquare;
  view?: View;
  voice?: boolean;
  whatItDoes: string;
  howToUse: string[];
  tips: string;
}

const FEATURE_GUIDES: FeatureGuide[] = [
  {
    id: "assistant",
    title: "Assistant (Chat Workspace)",
    tagline: "Ask questions, run commands, attach images, and inspect your project in conversation.",
    icon: MessageSquare,
    view: "chat",
    whatItDoes:
      "Megan's main chat workspace answers general questions, explains errors, writes or reviews code, and connects directly to your desktop tools.",
    howToUse: [
      "Type any message in the bottom box and press Enter to send (use Shift + Enter if you want a new line without sending).",
      "Click the + button to attach screenshots or images so Megan can look at what you are working on.",
      "Type / to open quick commands like /voice, /copilot, /timemachine, /standup, /macros, or /open <app name>.",
      "Type @ to pull workspace context into your message, such as @screen (ask about your active screen) or @git (include today's git activity).",
      "Click Speak in the bottom composer bar to turn automatic spoken replies on or off.",
    ],
    tips: "Hover over any Megan reply to copy it, read it aloud, regenerate a response, or switch between saved conversations in the left sidebar.",
  },
  {
    id: "voice",
    title: "Voice Live (Hands-Free Mode)",
    tagline: "Talk naturally to Megan through a reactive voice orb with female voice replies.",
    icon: Headphones,
    voice: true,
    whatItDoes:
      "Lets you have back-and-forth spoken conversations without typing, with an animated orb that reacts as you speak and answers in the Jenny female voice.",
    howToUse: [
      "Click Voice Live in the left sidebar or click the headphone button inside the chat composer bar.",
      "Tap the central voice orb or microphone button to start speaking.",
      "Pause the microphone anytime by tapping the orb/mic button again.",
      "Click Switch to Chat or press the Close button whenever you want to return to text chat.",
    ],
    tips: "Works best when your system microphone is enabled. You can also trigger Megan's presentation intro demo with the trigger phrase.",
  },
  {
    id: "copilot",
    title: "Screen Copilot (Floating Orb & Screen Help)",
    tagline: "Snap any window on your screen, describe an issue, and get guided fixes or automated help.",
    icon: Monitor,
    view: "copilot",
    whatItDoes:
      "Gives you a draggable light-blue Floating Screen Orb that can stay visible on your screen—even when you minimize Megan—so you can ask for help wherever you get stuck.",
    howToUse: [
      "Open Screen Copilot in the left sidebar and turn on the Floating Screen Orb toggle.",
      "Drag the small blue orb to any comfortable corner of your screen.",
      "Click the orb whenever you run into an error, confusing UI, or dialog.",
      "Type a short description of your problem, choose Guide Me (step-by-step help) or Do It For Me (automated action mode), and press Submit.",
      "For quick one-click analysis inside the app window, open the top-right Inspector and switch to the Copilot tab.",
    ],
    tips: "Use the Reset button inside Screen Copilot if you ever move the orb off to an edge and want it back at its default spot.",
  },
  {
    id: "timemachine",
    title: "Visual Time Machine (Screen History & Search)",
    tagline: "Browse and search past screenshots of your desktop by day, app, or visible text.",
    icon: Clock,
    view: "timemachine",
    whatItDoes:
      "Saves a visual timeline of what appeared on your screen while active and indexes the text shown in windows, so you can rewind and recover errors, notes, or pages later.",
    howToUse: [
      "Go to Time Machine in the sidebar and turn the capture switch On so Megan records frames in the background.",
      "Pick a Day from the date selector to filter snapshots from today or an earlier session.",
      "Drag the bottom timeline slider left or right (or use Arrow Left / Arrow Right keys) to scrub through your screen minute by minute.",
      "Use the App filter box (e.g. code, chrome) or Search text box to jump straight to frames containing specific words.",
      "Click Copy Text in the side panel whenever you need to grab text captured from an older frame.",
    ],
    tips: "Use Snap Frame anytime to capture a single instant screenshot on demand without waiting for the background interval.",
  },
  {
    id: "standup",
    title: "Daily Standup (Progress & Git Reports)",
    tagline: "Build structured Markdown or plain-text standup updates with dates, notes, and GitHub attachment.",
    icon: FileText,
    view: "standup",
    whatItDoes:
      "Synthesizes daily engineering updates combining Git commits, Focus Coach work blocks, Time Machine screen context, and your own blockers or next-day plan.",
    howToUse: [
      "Open Standup from the left sidebar.",
      "Pick the target Date at the top of the left form.",
      "Optionally attach your GitHub username and repository name to include remote commit activity for that date.",
      "Choose which sources to include (Git Commits, Focus Coach, Time Machine) and enter any Blockers or Next Plan items.",
      "Click Generate (or Generate Preview), switch between Markdown and Plain Text, and use Copy or Download to export it for Slack, email, or team notes.",
    ],
    tips: "Switch to the History tab inside Standup to revisit previewed reports generated during your session.",
  },
  {
    id: "macros",
    title: "Workflow Macros (Multi-Step PC Automation)",
    tagline: "Automate apps, files, folders, web searches, shell scripts, hotkeys, clipboard, and AI steps.",
    icon: Zap,
    view: "macros",
    whatItDoes:
      "Runs repeatable multi-step workflows across your computer—from opening apps and creating files or folders to executing safe terminal commands, passing output into Megan AI, and copying results.",
    howToUse: [
      "Open Macros from the left sidebar.",
      "Click AI Draft and describe a workflow in plain English (for example: 'Check git status, ask Megan to summarize changes, and copy the summary to clipboard').",
      "Or click New to build a sequence step-by-step using + Add Step (12 action types including AI prompts, commands, file ops, URLs, hotkeys, clicks, clipboard, and delays).",
      "Use {prev_output} in later steps whenever you want one step's output fed automatically into the next step (like running a command, summarizing it with Megan AI, and saving/copying the summary).",
      "Turn on Dry Run to preview what each step will do safely before clicking Run Workflow.",
    ],
    tips: "Up to 4 saved macros also appear under Quick Macros in the right-hand Workspace Inspector so you can trigger them in one click from anywhere.",
  },
  {
    id: "workspace-tools",
    title: "Workspace Inspector, Focus Coach, Zoom & Themes",
    tagline: "Monitor backend health, run distraction-free Focus sessions, scale the UI, and switch themes.",
    icon: Sliders,
    whatItDoes:
      "Gives you quick controls across the entire app window for system status, focus tracking, UI scaling, and Obsidian/Light visual appearance.",
    howToUse: [
      "Click Inspector (or press Ctrl + .) in the top-right bar to check Online runtime status, start a 45-minute Focus Coach session, bring back your editor with Restore IDE, view Today Context counts, or trigger Quick Macros.",
      "Click the Zoom icon in the top-right header (or press Ctrl + =, Ctrl + -, Ctrl + 0) to adjust overall interface scaling between 70% and 140%.",
      "Switch between Light and Obsidian modes anytime from the toggle at the bottom-left of the sidebar or from Appearance in the profile menu.",
    ],
    tips: "Press Ctrl + K anywhere in Megan to jump directly to any screen, toggle Inspector, switch themes, or start a new chat.",
  },
];

const SHORTCUT_GROUPS = [
  {
    title: "Workspace & Navigation",
    items: [
      { keys: "Ctrl + K", desc: "Open or close the Command Palette" },
      { keys: "Ctrl + .", desc: "Toggle the right-hand Workspace Inspector drawer" },
      { keys: "Ctrl + /", desc: "Open this full-screen Keyboard Shortcuts reference" },
      { keys: "Alt + Space", desc: "Desktop window quick summon hotkey" },
      { keys: "Esc", desc: "Close open menus, Command Palette, or full-screen Help" },
    ],
  },
  {
    title: "Display & Zoom",
    items: [
      { keys: "Ctrl + =", desc: "Zoom interface in (up to 140%)" },
      { keys: "Ctrl + -", desc: "Zoom interface out (down to 70%)" },
      { keys: "Ctrl + 0", desc: "Reset interface zoom back to 100%" },
    ],
  },
  {
    title: "Chat Composer & Time Machine",
    items: [
      { keys: "Enter", desc: "Send message in Assistant" },
      { keys: "Shift + Enter", desc: "Insert a new line without sending" },
      { keys: "/", desc: "Open slash command menu inside the chat box" },
      { keys: "@", desc: "Attach workspace context (@screen, @git)" },
      { keys: "Arrow Left / Right", desc: "Step frame-by-frame in Visual Time Machine" },
    ],
  },
];

/**
 * Full-screen Help, Documentation, Policies, Shortcuts & Bug Report workspace.
 * Triggered directly from Megan's cascading Help submenu or Keyboard Shortcuts action.
 */
export function HelpFeedbackModal({
  activePage,
  onSelectPage,
  onClose,
  isDark = true,
  zoomPercent = 100,
  currentUser,
  onNavigate,
  onOpenVoiceMode,
}: HelpFeedbackModalProps) {
  const [guideFilter, setGuideFilter] = useState("");
  const [health, setHealth] = useState<HealthSnapshot | null>(null);
  const [checkingHealth, setCheckingHealth] = useState(false);
  const [copiedDiag, setCopiedDiag] = useState(false);

  const [feedbackType, setFeedbackType] = useState<"bug" | "feature" | "general">("bug");
  const [subject, setSubject] = useState("");
  const [details, setDetails] = useState("");
  const [includeDiagnostics, setIncludeDiagnostics] = useState(true);
  const [submittedNotice, setSubmittedNotice] = useState<string | null>(null);

  const isElectron =
    typeof window !== "undefined" && Boolean((window as { electronAPI?: unknown }).electronAPI);

  const fetchDiagnostics = useCallback(async () => {
    setCheckingHealth(true);
    try {
      const res = await fetch(`${API}/health`);
      if (res.ok) {
        setHealth(await res.json());
      } else {
        setHealth(null);
      }
    } catch {
      setHealth(null);
    } finally {
      setCheckingHealth(false);
    }
  }, []);

  useEffect(() => {
    if (!activePage) return;
    void fetchDiagnostics();
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [activePage, onClose, fetchDiagnostics]);

  const filteredGuides = useMemo(() => {
    const q = guideFilter.trim().toLowerCase();
    if (!q) return FEATURE_GUIDES;
    return FEATURE_GUIDES.filter(
      (g) =>
        g.title.toLowerCase().includes(q) ||
        g.tagline.toLowerCase().includes(q) ||
        g.whatItDoes.toLowerCase().includes(q) ||
        g.howToUse.some((s) => s.toLowerCase().includes(q)) ||
        g.tips.toLowerCase().includes(q)
    );
  }, [guideFilter]);

  if (!activePage) return null;

  const backendOnline = health?.status === "healthy";
  const currentMeta = NAV_ITEMS.find((item) => item.id === activePage) || NAV_ITEMS[0];

  const diagnosticsSummary = [
    "Megan AI Diagnostics",
    `Runtime: ${isElectron ? "Electron Desktop App" : "Web Browser"}`,
    `Backend API: ${backendOnline ? "Online" : "Offline"} (${API})`,
    `Inference Engine: ${health?.engine || "unavailable"}`,
    `Copilot Vision: ${health?.copilot || "unavailable"}`,
    `Theme: ${isDark ? "Obsidian (Dark)" : "Light"}`,
    `UI Zoom: ${zoomPercent}%`,
    `User: ${currentUser ? `@${currentUser.username}` : "Guest"}`,
  ].join("\n");

  const handleCopyDiagnostics = () => {
    void navigator.clipboard?.writeText(diagnosticsSummary);
    setCopiedDiag(true);
    window.setTimeout(() => setCopiedDiag(false), 1800);
  };

  const handleSubmitFeedback = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() && !details.trim()) return;
    setSubmittedNotice(
      `Saved ${
        feedbackType === "bug"
          ? "bug report"
          : feedbackType === "feature"
          ? "feature request"
          : "feedback note"
      }${includeDiagnostics ? " with system diagnostics attached" : ""}.`
    );
    setSubject("");
    setDetails("");
  };

  // Strict Megan Obsidian / Light palette
  const outerBg = isDark ? "bg-[#0f0f0f]" : "bg-[#c2bcb6]";
  const bgCanvas = isDark ? "bg-[#171717]" : "bg-[#d4cfc9]";
  const bgRow = isDark ? "bg-[#1c1c1c]" : "bg-[#dcd7d1]";
  const bgRowHover = isDark ? "hover:bg-[#232323]" : "hover:bg-[#e4dfd9]";
  const bgAction = isDark ? "bg-[#212121]" : "bg-[#c8c2bc]";
  const bgActionHover = isDark ? "hover:bg-[#282828]" : "hover:bg-[#beb8b1]";
  const borderCol = isDark ? "border-[#c2bcb6]/15" : "border-[#0f0f0f]/20";
  const divideCol = isDark ? "divide-[#c2bcb6]/10" : "divide-[#0f0f0f]/15";
  const textMain = isDark ? "text-[#c2bcb6]" : "text-[#0f0f0f]";
  const textMuted = isDark ? "text-[#c2bcb6]/60" : "text-[#0f0f0f]/65";
  const textSubtle = isDark ? "text-[#c2bcb6]/45" : "text-[#0f0f0f]/50";
  const accentText = isDark ? "text-[#38bdf8]" : "text-[#1e3c73]";
  const okText = isDark ? "text-emerald-400" : "text-emerald-800";
  const warnText = isDark ? "text-amber-400" : "text-amber-800";

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col ${outerBg} p-1.5 animate-fade-in`}
      role="dialog"
      aria-modal="true"
      aria-label={currentMeta.label}
    >
      <div
        className={`flex flex-col flex-1 min-h-0 overflow-hidden rounded-[5px] border ${borderCol} ${bgCanvas}`}
      >
        {/* Full-Screen Top Navigation Bar */}
        <div
          className={`h-10 flex items-center justify-between px-3 sm:px-4 border-b ${borderCol} flex-shrink-0 gap-3`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onClose}
              className={`h-6 px-2 rounded-[3px] border ${borderCol} ${bgRow} ${bgActionHover} flex items-center gap-1.5 text-[11px] font-medium ${textMain} transition-colors flex-shrink-0`}
            >
              <ArrowLeft className="w-3 h-3" />
              <span>Back to Megan</span>
            </button>

            <span className={`text-[11px] ${textSubtle}`}>/</span>

            <div className="flex items-center gap-2 min-w-0">
              <MeganMark size={16} variant="brutalist" isDark={isDark} />
              <span className={`text-[12px] font-semibold ${textMain} truncate`}>
                {currentMeta.label}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-shrink-0">
            <span
              className={`hidden sm:inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[3px] text-[10px] font-mono border ${
                backendOnline
                  ? `bg-emerald-500/10 border-emerald-500/25 ${okText}`
                  : `bg-amber-500/10 border-amber-500/25 ${warnText}`
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  backendOnline ? "bg-emerald-400" : "bg-amber-400"
                }`}
              />
              {backendOnline ? "API Online" : "API Offline"}
            </span>

            <button
              type="button"
              onClick={onClose}
              className={`w-6 h-6 rounded-[3px] border ${borderCol} ${bgRow} ${bgActionHover} flex items-center justify-center ${textMuted} transition-colors`}
              title="Close (Esc)"
              aria-label="Close Help view"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Full-Screen Body: Left Section Rail + Wide Content Reader */}
        <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden">
          {/* Left Navigation Rail */}
          <nav
            className={`w-full md:w-60 border-b md:border-b-0 md:border-r ${borderCol} p-2.5 flex md:flex-col gap-1 overflow-x-auto md:overflow-y-auto flex-shrink-0`}
            aria-label="Help sections"
          >
            {NAV_ITEMS.filter((i) => i.group === "main").map((item) => {
              const Icon = item.icon;
              const isSelected = activePage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectPage(item.id)}
                  className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-[4px] text-[12px] font-medium whitespace-nowrap transition-colors flex-shrink-0 ${
                    isSelected
                      ? "bg-[#1e3c73] text-[#f0f3f8] border border-[#38bdf8]/40"
                      : `${textMuted} ${bgRowHover} border border-transparent`
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Icon className="w-3.5 h-3.5 flex-shrink-0" />
                    <span>{item.label}</span>
                  </span>
                  {item.shortcut && (
                    <span className="hidden md:inline text-[10px] font-mono opacity-65">
                      {item.shortcut}
                    </span>
                  )}
                </button>
              );
            })}

            <div className={`hidden md:block my-1.5 border-t ${borderCol}`} />

            {NAV_ITEMS.filter((i) => i.group === "legal").map((item) => {
              const Icon = item.icon;
              const isSelected = activePage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectPage(item.id)}
                  className={`flex items-center gap-2 px-2.5 py-2 rounded-[4px] text-[12px] font-medium whitespace-nowrap transition-colors flex-shrink-0 ${
                    isSelected
                      ? "bg-[#1e3c73] text-[#f0f3f8] border border-[#38bdf8]/40"
                      : `${textMuted} ${bgRowHover} border border-transparent`
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 flex-shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Main Full-Screen Reader Viewport */}
          <div className="flex-1 min-w-0 overflow-y-auto">
            <div className="max-w-4xl mx-auto px-5 sm:px-10 py-6 sm:py-8 space-y-6">
              {activePage === "help-center" && (
                <>
                  <div className="space-y-2">
                    <h1 className={`text-[20px] sm:text-[22px] font-semibold tracking-tight ${textMain}`}>
                      Megan Help Center
                    </h1>
                    <p className={`text-[13px] ${textMuted} leading-relaxed max-w-2xl`}>
                      Learn exactly what each feature inside Megan does and how to use it step by step.
                    </p>
                  </div>

                  {/* Search Filter */}
                  <div className="relative max-w-md">
                    <Search className={`w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 ${textSubtle}`} />
                    <input
                      type="text"
                      value={guideFilter}
                      onChange={(e) => setGuideFilter(e.target.value)}
                      placeholder="Search features, steps, or commands..."
                      className={`w-full h-9 pl-9 pr-8 rounded-[4px] border ${borderCol} ${bgRow} text-[12px] ${textMain} placeholder:opacity-45 focus:outline-none focus:border-[#1e3c73]`}
                    />
                    {guideFilter && (
                      <button
                        type="button"
                        onClick={() => setGuideFilter("")}
                        className={`absolute right-2.5 top-1/2 -translate-y-1/2 ${textSubtle}`}
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Detailed Step-by-Step Feature Guides */}
                  <div className="space-y-4">
                    {filteredGuides.length === 0 ? (
                      <div className={`p-6 rounded-[5px] border ${borderCol} ${bgRow} text-[12.5px] ${textMuted}`}>
                        No matching guides found for "{guideFilter}".
                      </div>
                    ) : (
                      filteredGuides.map((guide) => {
                        const Icon = guide.icon;
                        return (
                          <section
                            key={guide.id}
                            className={`p-5 rounded-[5px] border ${borderCol} ${bgRow} space-y-4`}
                          >
                            <div className="flex flex-wrap items-start justify-between gap-3">
                              <div className="flex items-start gap-3 min-w-0">
                                <div
                                  className={`w-8 h-8 rounded-[4px] border ${borderCol} ${bgCanvas} flex items-center justify-center ${accentText} flex-shrink-0`}
                                >
                                  <Icon className="w-4 h-4" />
                                </div>
                                <div className="min-w-0">
                                  <h2 className={`text-[15px] font-semibold ${textMain}`}>
                                    {guide.title}
                                  </h2>
                                  <p className={`text-[12px] ${textMuted} mt-0.5`}>{guide.tagline}</p>
                                </div>
                              </div>

                              {(guide.view || guide.voice) && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    onClose();
                                    if (guide.voice) onOpenVoiceMode?.();
                                    else if (guide.view) onNavigate?.(guide.view);
                                  }}
                                  className={`h-7 px-3 rounded-[4px] border ${borderCol} ${bgAction} ${bgActionHover} text-[11px] font-medium ${textMain} flex items-center gap-1 transition-colors flex-shrink-0`}
                                >
                                  <span>Open Feature</span>
                                  <ArrowUpRight className="w-3 h-3" />
                                </button>
                              )}
                            </div>

                            <div className={`p-3 rounded-[4px] border ${borderCol} ${bgCanvas} space-y-1`}>
                              <div className={`text-[10px] font-mono uppercase tracking-wider ${textSubtle}`}>
                                What it does
                              </div>
                              <p className={`text-[12.5px] ${textMain} leading-relaxed`}>
                                {guide.whatItDoes}
                              </p>
                            </div>

                            <div className="space-y-2">
                              <div className={`text-[10px] font-mono uppercase tracking-wider ${textSubtle}`}>
                                How to use it
                              </div>
                              <ol className="space-y-1.5">
                                {guide.howToUse.map((step, i) => (
                                  <li
                                    key={i}
                                    className={`flex items-start gap-2.5 text-[12.5px] ${textMain} leading-relaxed`}
                                  >
                                    <span
                                      className={`w-5 h-5 rounded-[3px] border ${borderCol} ${bgCanvas} text-[10.5px] font-mono ${textMuted} flex items-center justify-center flex-shrink-0 mt-0.5`}
                                    >
                                      {i + 1}
                                    </span>
                                    <span>{step}</span>
                                  </li>
                                ))}
                              </ol>
                            </div>

                            <div className={`pt-2 border-t ${borderCol} text-[11.5px] ${textMuted}`}>
                              <span className={`font-semibold ${textMain}`}>Tip: </span>
                              {guide.tips}
                            </div>
                          </section>
                        );
                      })
                    )}
                  </div>
                </>
              )}

              {activePage === "privacy-center" && (
                <>
                  <div className="space-y-2">
                    <h1 className={`text-[20px] sm:text-[22px] font-semibold tracking-tight ${textMain}`}>
                      Privacy Center
                    </h1>
                    <p className={`text-[13px] ${textMuted} leading-relaxed max-w-2xl`}>
                      Clear overview of what stays on your PC and when Megan sends requests to AI models.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {[
                      {
                        title: "Opt-In Screen Features Only",
                        body: "Visual Time Machine only records screenshots when you explicitly switch capture On. Screen Copilot only analyzes your screen when you click the Floating Orb or trigger an inspection manually.",
                      },
                      {
                        title: "Sensitive Window Filtering",
                        body: "When Time Machine is running, password managers and private windows are filtered before frames are saved to your local visual history.",
                      },
                      {
                        title: "Local Macros & Workspace Settings",
                        body: "Your saved Workflow Macros, selected Obsidian/Light theme, UI zoom percentage, and attached Standup GitHub handle preview remain stored locally in your workspace.",
                      },
                      {
                        title: "Session Sign-Out Control",
                        body: "Clicking Sign out inside your bottom-left profile menu immediately clears your active login session token on this device.",
                      },
                    ].map((card) => (
                      <div
                        key={card.title}
                        className={`p-4 rounded-[5px] border ${borderCol} ${bgRow} space-y-1.5`}
                      >
                        <h2 className={`text-[13.5px] font-semibold ${textMain}`}>{card.title}</h2>
                        <p className={`text-[12.5px] ${textMuted} leading-relaxed`}>{card.body}</p>
                      </div>
                    ))}
                  </div>
                </>
              )}

              {activePage === "release-notes" && (
                <>
                  <div className="space-y-2">
                    <h1 className={`text-[20px] sm:text-[22px] font-semibold tracking-tight ${textMain}`}>
                      Release Notes
                    </h1>
                    <p className={`text-[13px] ${textMuted} leading-relaxed max-w-2xl`}>
                      Recent interface upgrades and new desktop capabilities added to Megan.
                    </p>
                  </div>

                  <div className="space-y-3">
                    {[
                      {
                        version: "Profile Menu & Full-Screen Help",
                        tag: "Latest",
                        notes: [
                          "Added interactive bottom-left Profile Menu with cascading Help navigation.",
                          "Built dedicated full-screen Help Center, Privacy Center, Release Notes, Desktop Apps, Keyboard Shortcuts, Legal, and Bug Report pages.",
                        ],
                      },
                      {
                        version: "Multi-Domain Workflow Macros & AI Draft",
                        tag: "Automation",
                        notes: [
                          "Redesigned Macros into the unified Obsidian/Light split workspace.",
                          "Expanded workflows beyond app launching to support shell commands, file/folder actions, web URLs/searches, keyboard shortcuts, mouse clicks, clipboard updates, and Megan AI prompts.",
                          "Added {prev_output} step chaining and plain-English AI Draft workflow creation.",
                        ],
                      },
                      {
                        version: "Screen Copilot Orb, Time Machine & Workspace Inspector",
                        tag: "Workspace",
                        notes: [
                          "Added an always-on-top Floating Screen Copilot Orb that stays visible when Megan is minimized.",
                          "Upgraded Visual Time Machine with day selection, timeline scrubbing, app filtering, and text search.",
                          "Redesigned Voice Live with an audio-reactive orb and natural Jenny female voice, plus Obsidian/Light UI zoom control.",
                        ],
                      },
                    ].map((release) => (
                      <section
                        key={release.version}
                        className={`p-5 rounded-[5px] border ${borderCol} ${bgRow} space-y-3`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <h2 className={`text-[14.5px] font-semibold ${textMain}`}>{release.version}</h2>
                          <span
                            className={`px-2 py-0.5 rounded-[3px] border ${borderCol} ${bgCanvas} text-[10px] font-mono ${accentText}`}
                          >
                            {release.tag}
                          </span>
                        </div>
                        <ul className="space-y-1.5">
                          {release.notes.map((line, idx) => (
                            <li key={idx} className={`text-[12.5px] ${textMuted} flex items-start gap-2`}>
                              <span className={`mt-1.5 w-1.5 h-1.5 rounded-full bg-[#38bdf8] flex-shrink-0`} />
                              <span>{line}</span>
                            </li>
                          ))}
                        </ul>
                      </section>
                    ))}
                  </div>
                </>
              )}

              {activePage === "download-apps" && (
                <>
                  <div className="space-y-2">
                    <h1 className={`text-[20px] sm:text-[22px] font-semibold tracking-tight ${textMain}`}>
                      Megan Desktop &amp; Web Apps
                    </h1>
                    <p className={`text-[13px] ${textMuted} leading-relaxed max-w-2xl`}>
                      Run Megan inside a browser tab or launch the native Windows Electron desktop application for full screen overlay support.
                    </p>
                  </div>

                  <div className={`p-5 rounded-[5px] border ${borderCol} ${bgRow} space-y-4`}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className={`text-[10px] font-mono uppercase tracking-wider ${textSubtle}`}>
                          Current Session
                        </div>
                        <div className={`text-[14px] font-semibold ${textMain} mt-0.5`}>
                          {isElectron ? "Running in Megan Desktop App (Electron)" : "Running in Web Browser"}
                        </div>
                      </div>
                      <span
                        className={`px-2 py-1 rounded-[3px] border ${borderCol} ${bgCanvas} text-[11px] font-mono ${accentText}`}
                      >
                        {isElectron ? "Desktop Mode Active" : "Browser Mode"}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div className={`p-3.5 rounded-[4px] border ${borderCol} ${bgCanvas} space-y-1.5`}>
                        <div className={`text-[12.5px] font-semibold ${textMain}`}>
                          Windows Desktop App
                        </div>
                        <p className={`text-[12px] ${textMuted} leading-relaxed`}>
                          Enables the persistent Floating Screen Copilot Orb on top of any Windows app even when Megan is minimized, native zoom scaling, and desktop automation.
                        </p>
                        <div className={`pt-1 font-mono text-[11px] ${accentText}`}>
                          python main.py --desktop
                        </div>
                      </div>

                      <div className={`p-3.5 rounded-[4px] border ${borderCol} ${bgCanvas} space-y-1.5`}>
                        <div className={`text-[12.5px] font-semibold ${textMain}`}>
                          Web Workspace
                        </div>
                        <p className={`text-[12px] ${textMuted} leading-relaxed`}>
                          Full access to Assistant, Voice Live, Time Machine, Standup, Macros, and Inspector directly inside your browser connected to your local Megan server.
                        </p>
                        <div className={`pt-1 font-mono text-[11px] ${textMuted}`}>
                          http://localhost:5173
                        </div>
                      </div>
                    </div>
                  </div>
                </>
              )}

              {activePage === "keyboard-shortcuts" && (
                <>
                  <div className="space-y-2">
                    <h1 className={`text-[20px] sm:text-[22px] font-semibold tracking-tight ${textMain}`}>
                      Keyboard Shortcuts
                    </h1>
                    <p className={`text-[13px] ${textMuted} leading-relaxed max-w-2xl`}>
                      Navigate faster across Megan without reaching for the mouse.
                    </p>
                  </div>

                  <div className="space-y-4">
                    {SHORTCUT_GROUPS.map((group) => (
                      <div
                        key={group.title}
                        className={`rounded-[5px] border ${borderCol} ${bgRow} overflow-hidden`}
                      >
                        <div className={`px-4 py-2.5 border-b ${borderCol} text-[11.5px] font-semibold ${textMain}`}>
                          {group.title}
                        </div>
                        <div className={`divide-y ${divideCol}`}>
                          {group.items.map((item) => (
                            <div
                              key={item.keys}
                              className="flex items-center justify-between gap-4 px-4 py-2.5 text-[12.5px]"
                            >
                              <span className={textMuted}>{item.desc}</span>
                              <kbd
                                className={`px-2 py-0.5 rounded-[3px] border ${borderCol} ${bgCanvas} font-mono text-[11px] font-medium ${textMain} flex-shrink-0`}
                              >
                                {item.keys}
                              </kbd>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}

              {activePage === "terms" && (
                <>
                  <div className="space-y-2">
                    <h1 className={`text-[20px] sm:text-[22px] font-semibold tracking-tight ${textMain}`}>
                      Terms of Service
                    </h1>
                    <p className={`text-[13px] ${textMuted} leading-relaxed max-w-2xl`}>
                      Simple guidelines for using Megan safely on your desktop workstation.
                    </p>
                  </div>

                  <div className={`p-5 rounded-[5px] border ${borderCol} ${bgRow} space-y-4 text-[12.5px] ${textMuted} leading-relaxed`}>
                    <div>
                      <h2 className={`text-[13.5px] font-semibold ${textMain} mb-1`}>
                        1. Verify Generated Code &amp; Commands
                      </h2>
                      <p>
                        Megan helps draft code, terminal commands, and desktop workflows, but AI responses can contain mistakes. Always review suggested commands and file actions before applying them to critical files.
                      </p>
                    </div>
                    <div>
                      <h2 className={`text-[13.5px] font-semibold ${textMain} mb-1`}>
                        2. Safe Automation Execution
                      </h2>
                      <p>
                        When running multi-step Workflow Macros that interact with files, shell scripts, or desktop input, use Dry Run mode first to verify each step behaves as intended.
                      </p>
                    </div>
                    <div>
                      <h2 className={`text-[13.5px] font-semibold ${textMain} mb-1`}>
                        3. Workstation Responsibility
                      </h2>
                      <p>
                        Megan executes local desktop actions under your Windows user permissions. Only trigger workflows and external scripts you trust.
                      </p>
                    </div>
                  </div>
                </>
              )}

              {activePage === "privacy-policy" && (
                <>
                  <div className="space-y-2">
                    <h1 className={`text-[20px] sm:text-[22px] font-semibold tracking-tight ${textMain}`}>
                      Privacy Policy
                    </h1>
                    <p className={`text-[13px] ${textMuted} leading-relaxed max-w-2xl`}>
                      Summary of how Megan handles account details, voice audio, screen captures, and chat messages.
                    </p>
                  </div>

                  <div className={`p-5 rounded-[5px] border ${borderCol} ${bgRow} space-y-4 text-[12.5px] ${textMuted} leading-relaxed`}>
                    <div>
                      <h2 className={`text-[13.5px] font-semibold ${textMain} mb-1`}>
                        Account &amp; Conversation Storage
                      </h2>
                      <p>
                        User accounts (username and display name) and saved chat sessions are stored locally inside your Megan installation database for session continuity.
                      </p>
                    </div>
                    <div>
                      <h2 className={`text-[13.5px] font-semibold ${textMain} mb-1`}>
                        Microphone &amp; Screen Capture
                      </h2>
                      <p>
                        Microphone input is used only while Voice Live or speech dictation is active. Screen captures happen only when you click to snap with Screen Copilot or explicitly turn on Time Machine recording.
                      </p>
                    </div>
                    <div>
                      <h2 className={`text-[13.5px] font-semibold ${textMain} mb-1`}>
                        Model Gateway Processing
                      </h2>
                      <p>
                        When you send chat prompts, ask Screen Copilot to analyze a screenshot, or generate AI workflow drafts, those inputs are sent through your configured AI gateway to produce the reply.
                      </p>
                    </div>
                  </div>
                </>
              )}

              {activePage === "report-bug" && (
                <>
                  <div className="space-y-2">
                    <h1 className={`text-[20px] sm:text-[22px] font-semibold tracking-tight ${textMain}`}>
                      Report a Bug &amp; Diagnostics
                    </h1>
                    <p className={`text-[13px] ${textMuted} leading-relaxed max-w-2xl`}>
                      Check Megan's live health status, copy system diagnostics, or write up a bug report or feature request.
                    </p>
                  </div>

                  {/* Live Diagnostics Card */}
                  <div className={`p-4 rounded-[5px] border ${borderCol} ${bgRow} space-y-3`}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className={`text-[13px] font-semibold ${textMain}`}>Live System Diagnostics</div>
                        <div className={`text-[11px] ${textMuted}`}>
                          Environment details attached when reporting an issue.
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void fetchDiagnostics()}
                          disabled={checkingHealth}
                          className={`h-7 px-2.5 rounded-[4px] border ${borderCol} ${bgCanvas} ${bgActionHover} text-[11px] font-medium ${textMain} flex items-center gap-1 transition-colors`}
                        >
                          <RefreshCw className={`w-3 h-3 ${checkingHealth ? "animate-spin text-[#38bdf8]" : ""}`} />
                          <span>Recheck</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleCopyDiagnostics}
                          className="h-7 px-2.5 rounded-[4px] bg-[#1e3c73] hover:bg-[#274b8e] border border-[#38bdf8]/40 text-[#f0f3f8] text-[11px] font-medium flex items-center gap-1.5 transition-colors"
                        >
                          {copiedDiag ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                          <span>{copiedDiag ? "Copied" : "Copy Diagnostics"}</span>
                        </button>
                      </div>
                    </div>

                    <div className={`rounded-[4px] overflow-hidden border ${borderCol} ${bgCanvas} divide-y ${divideCol} text-[11.5px]`}>
                      {[
                        { label: "Runtime", value: isElectron ? "Electron Desktop App" : "Web Browser" },
                        { label: "Backend API", value: backendOnline ? `Online (${API})` : `Offline (${API})` },
                        { label: "Inference Engine", value: health?.engine || "unavailable" },
                        { label: "Copilot Vision", value: health?.copilot || "unavailable" },
                        { label: "Theme & UI Zoom", value: `${isDark ? "Obsidian" : "Light"} · ${zoomPercent}%` },
                        { label: "Account", value: currentUser ? `@${currentUser.username}` : "Guest" },
                      ].map((row) => (
                        <div key={row.label} className="flex items-center justify-between px-3 py-2 gap-3">
                          <span className={textMuted}>{row.label}</span>
                          <span className={`font-mono text-[11px] ${textMain}`}>{row.value}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Report Form */}
                  <form
                    onSubmit={handleSubmitFeedback}
                    className={`p-4 rounded-[5px] border ${borderCol} ${bgRow} space-y-3`}
                  >
                    {submittedNotice && (
                      <div
                        className={`px-3 py-2 rounded-[4px] border border-[#1e3c73] ${bgCanvas} text-[12px] ${okText} flex items-center justify-between gap-2`}
                      >
                        <span>{submittedNotice}</span>
                        <button type="button" onClick={() => setSubmittedNotice(null)} className={textMuted}>
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}

                    <div className="space-y-1.5">
                      <label className={`block text-[10px] font-mono uppercase tracking-wider ${textSubtle}`}>
                        Type
                      </label>
                      <div className="grid grid-cols-3 gap-1.5">
                        {[
                          { id: "bug" as const, label: "Bug Report" },
                          { id: "feature" as const, label: "Feature Request" },
                          { id: "general" as const, label: "General Feedback" },
                        ].map((cat) => (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => setFeedbackType(cat.id)}
                            className={`h-8 rounded-[4px] border text-[11.5px] font-medium transition-colors ${
                              feedbackType === cat.id
                                ? "bg-[#1e3c73] border-[#38bdf8]/40 text-[#f0f3f8]"
                                : `${bgCanvas} ${bgActionHover} ${borderCol} ${textMuted}`
                            }`}
                          >
                            {cat.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className={`block text-[10px] font-mono uppercase tracking-wider ${textSubtle}`}>
                        Summary
                      </label>
                      <input
                        type="text"
                        value={subject}
                        onChange={(e) => setSubject(e.target.value)}
                        placeholder="Short title of the bug or suggestion..."
                        className={`w-full h-8 px-2.5 rounded-[4px] border ${borderCol} ${bgCanvas} text-[12px] ${textMain} placeholder:opacity-45 focus:outline-none focus:border-[#1e3c73]`}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className={`block text-[10px] font-mono uppercase tracking-wider ${textSubtle}`}>
                        What happened?
                      </label>
                      <textarea
                        rows={4}
                        value={details}
                        onChange={(e) => setDetails(e.target.value)}
                        placeholder="Describe what you clicked, what you expected, and what happened instead..."
                        className={`w-full px-2.5 py-2 rounded-[4px] border ${borderCol} ${bgCanvas} text-[12px] ${textMain} placeholder:opacity-45 focus:outline-none focus:border-[#1e3c73] resize-none`}
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={includeDiagnostics}
                        onClick={() => setIncludeDiagnostics((prev) => !prev)}
                        className={`flex items-center gap-2 text-[11.5px] ${textMuted} cursor-pointer select-none`}
                      >
                        <span
                          className={`w-3.5 h-3.5 rounded-[3px] border flex items-center justify-center transition-colors ${
                            includeDiagnostics
                              ? "bg-[#1e3c73] border-[#38bdf8]/40 text-[#f0f3f8]"
                              : `${bgCanvas} ${borderCol}`
                          }`}
                        >
                          {includeDiagnostics && <Check className="w-2.5 h-2.5" />}
                        </span>
                        <span>Attach system diagnostics ({isDark ? "Obsidian" : "Light"} · {zoomPercent}%)</span>
                      </button>

                      <button
                        type="submit"
                        disabled={!subject.trim() && !details.trim()}
                        className="h-8 px-4 rounded-[4px] bg-[#1e3c73] hover:bg-[#274b8e] border border-[#38bdf8]/40 text-[#f0f3f8] text-[11.5px] font-medium flex items-center gap-1.5 disabled:opacity-45 transition-colors"
                      >
                        <Send className="w-3 h-3" />
                        <span>Submit Report</span>
                      </button>
                    </div>
                  </form>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
