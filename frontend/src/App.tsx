import { useState, useCallback, useEffect } from "react";
import { X, PanelLeftOpen, PanelRightOpen, PanelRightClose } from "lucide-react";
import { useChat, type Attachment } from "./hooks/useChat";
import { useSpeech } from "./hooks/useSpeech";
import { useTheme } from "./hooks/useTheme";
import { useZoom } from "./hooks/useZoom";
import { useSessions } from "./hooks/useSessions";
import { Sidebar } from "./components/Layout/Sidebar";
import { ZoomControl } from "./components/Layout/ZoomControl";
import { WorkspaceInspector } from "./components/Layout/WorkspaceInspector";
import { CommandPalette } from "./components/Layout/CommandPalette";
import { ChatArea } from "./components/Chat/ChatArea";
import { VoiceModeModal } from "./components/Voice/VoiceModeModal";
import {
  FloatingCopilotOrb,
  clampOrbPosition,
  type CopilotInspectionPreview,
  type CopilotOrbPosition,
} from "./components/Copilot/FloatingCopilotOrb";
import { ScreenCopilotView } from "./components/Features/ScreenCopilotView";
import { TimeMachineView } from "./components/Features/TimeMachineView";
import { StandupView } from "./components/Features/StandupView";
import { MacrosView } from "./components/Features/MacrosView";
import { AuthModal } from "./components/Auth/AuthModal";
import { HelpFeedbackModal, type HelpPageId } from "./components/Help/HelpFeedbackModal";

type View = "chat" | "copilot" | "timemachine" | "standup" | "macros";

const API = "http://localhost:8000";

function getAuthHeader(): Record<string, string> {
  const token = localStorage.getItem("megan_token");
  if (token) {
    return { Authorization: `Bearer ${token}` };
  }
  return {};
}

export default function App() {
  const { messages, loading, error, sessionId, sendMessage, regenerateLast, clearChat, loadSession } =
    useChat();
  const speech = useSpeech();
  const { theme, isDark, toggleTheme, setTheme } = useTheme();
  const {
    zoom,
    zoomPercent,
    canZoomIn,
    canZoomOut,
    zoomIn,
    zoomOut,
    resetZoom,
    useCssZoom,
  } = useZoom();

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [currentView, setCurrentView] = useState<View>("chat");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [activeHelpPage, setActiveHelpPage] = useState<HelpPageId | null>(null);
  const [voiceModalOpen, setVoiceModalOpen] = useState(false);
  const [copilotOrbEnabled, setCopilotOrbEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem("megan_copilot_orb_enabled") === "true";
    } catch {
      return false;
    }
  });
  const [copilotOrbPos, setCopilotOrbPos] = useState<CopilotOrbPosition>(() => {
    const fallback = {
      x: typeof window !== "undefined" ? window.innerWidth - 76 : 1120,
      y: typeof window !== "undefined" ? window.innerHeight - 96 : 680,
    };
    try {
      const saved = localStorage.getItem("megan_copilot_orb_pos");
      return saved ? clampOrbPosition(JSON.parse(saved)) : clampOrbPosition(fallback);
    } catch {
      return clampOrbPosition(fallback);
    }
  });
  const [lastCopilotPreview, setLastCopilotPreview] =
    useState<CopilotInspectionPreview | null>(null);
  const [currentUser, setCurrentUser] = useState<{ username: string; display_name?: string } | null>(
    () => {
      try {
        const saved = localStorage.getItem("megan_user");
        return saved ? JSON.parse(saved) : null;
      } catch {
        return null;
      }
    }
  );
  const { sessions, loading: sessionsLoading, deleteSession } = useSessions([
    sessionId,
    currentUser,
    messages.length,
  ]);

  // Send message in normal chat mode, respecting autoSpeak setting
  const handleChatSend = useCallback(
    async (text: string, attachment?: Attachment | null) => {
      const reply = await sendMessage(text, attachment);
      if (reply && speech.autoSpeak && !voiceModalOpen) {
        speech.speak(reply);
      }
    },
    [sendMessage, speech, voiceModalOpen]
  );

  const handleRegenerate = useCallback(async () => {
    const reply = await regenerateLast();
    if (reply && speech.autoSpeak && !voiceModalOpen) {
      speech.speak(reply);
    }
  }, [regenerateLast, speech, voiceModalOpen]);

  const handleNewChat = useCallback(() => {
    speech.stop();
    clearChat();
    setCurrentView("chat");
    setMobileMenuOpen(false);
  }, [clearChat, speech]);

  const handleSelectSession = useCallback(
    async (sid: string) => {
      setCurrentView("chat");
      setMobileMenuOpen(false);
      try {
        const res = await fetch(`${API}/api/chat/history/${sid}`, {
          headers: getAuthHeader(),
        });
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.messages)) {
            loadSession(sid, data.messages);
          }
        }
      } catch (err) {
        console.warn("Failed to load session:", err);
      }
    },
    [loadSession]
  );

  const handleDeleteSession = useCallback(
    async (sid: string): Promise<boolean> => {
      const ok = await deleteSession(sid);
      if (ok && sid === sessionId) {
        speech.stop();
        clearChat();
      }
      return ok;
    },
    [deleteSession, sessionId, speech, clearChat]
  );

  const handleNavigate = useCallback((view: View) => {
    setCurrentView(view);
    setMobileMenuOpen(false);
  }, []);

  const handleLogout = useCallback(() => {
    localStorage.removeItem("megan_token");
    localStorage.removeItem("megan_user");
    setCurrentUser(null);
    clearChat();
  }, [clearChat]);

  // Global keyboard shortcuts: Ctrl+K (Command Palette) and Ctrl+. (Inspector)
  useEffect(() => {
    const handleGlobalKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      } else if ((e.ctrlKey || e.metaKey) && e.key === ".") {
        e.preventDefault();
        setInspectorOpen((v) => !v);
      } else if ((e.ctrlKey || e.metaKey) && e.key === "/") {
        e.preventDefault();
        setActiveHelpPage((prev) => (prev === "keyboard-shortcuts" ? null : "keyboard-shortcuts"));
      }
    };
    window.addEventListener("keydown", handleGlobalKey);
    return () => window.removeEventListener("keydown", handleGlobalKey);
  }, []);

  useEffect(() => {
    if (mobileMenuOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileMenuOpen]);

  const zoomControl = (
    <ZoomControl
      zoom={zoom}
      zoomPercent={zoomPercent}
      canZoomIn={canZoomIn}
      canZoomOut={canZoomOut}
      onZoomIn={zoomIn}
      onZoomOut={zoomOut}
      onResetZoom={resetZoom}
      isDark={isDark}
    />
  );

  const handleToggleCopilotOrb = useCallback(() => {
    setCopilotOrbEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("megan_copilot_orb_enabled", String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const handleChangeOrbPosition = useCallback((pos: CopilotOrbPosition) => {
    setCopilotOrbPos(pos);
    try {
      localStorage.setItem("megan_copilot_orb_pos", JSON.stringify(pos));
    } catch {
      // Ignore storage errors
    }
  }, []);

  const handleResetOrbPosition = useCallback(() => {
    if (window.electronAPI?.resetCopilotOrbPosition) {
      window.electronAPI.resetCopilotOrbPosition();
    }
    const next = clampOrbPosition({
      x: typeof window !== "undefined" ? window.innerWidth - 76 : 1120,
      y: typeof window !== "undefined" ? window.innerHeight - 96 : 680,
    });
    handleChangeOrbPosition(next);
  }, [handleChangeOrbPosition]);

  const hasNativeOrbOverlay = Boolean(window.electronAPI?.setCopilotOrbEnabled);

  // Sync Electron desktop floating orb window when new preload IPC is active
  useEffect(() => {
    window.electronAPI?.setCopilotOrbEnabled?.(copilotOrbEnabled, isDark);
  }, [copilotOrbEnabled]);

  useEffect(() => {
    window.electronAPI?.setCopilotOrbTheme?.(isDark);
  }, [isDark]);

  useEffect(() => {
    const unsub = window.electronAPI?.onCopilotOrbPreview?.((preview) => {
      setLastCopilotPreview(preview);
    });
    return () => {
      unsub?.();
    };
  }, []);

  const useInsetShell =
    currentView === "chat" ||
    currentView === "copilot" ||
    currentView === "timemachine" ||
    currentView === "standup" ||
    currentView === "macros";
  const rootBg = useInsetShell
    ? isDark
      ? "bg-[#0f0f0f] text-[#c2bcb6]"
      : "bg-[#c2bcb6] text-[#0f0f0f]"
    : "bg-ag-canvas text-ag-primary";

  const cssZoomStyle =
    useCssZoom && zoom !== 1
      ? ({
          zoom,
          width: `${100 / zoom}%`,
          height: `${100 / zoom}%`,
        } as React.CSSProperties)
      : undefined;

  return (
    <div className={`w-screen h-screen overflow-hidden ${rootBg}`}>
      <div style={cssZoomStyle} className={`flex w-full h-full overflow-hidden ${rootBg}`}>
      {/* Desktop Sidebar */}
      <div className="hidden md:block relative z-30 h-full">
        <Sidebar
          collapsed={sidebarCollapsed}
          onToggle={() => setSidebarCollapsed((v) => !v)}
          currentSessionId={sessionId}
          currentView={currentView}
          onNewChat={handleNewChat}
          onSelectSession={handleSelectSession}
          onNavigate={handleNavigate}
          currentUser={currentUser}
          onOpenAuth={() => setAuthModalOpen(true)}
          onLogout={handleLogout}
          onOpenVoiceMode={() => setVoiceModalOpen(true)}
          onOpenPalette={() => setPaletteOpen(true)}
          onOpenHelp={(page) => setActiveHelpPage(page)}
          isDark={isDark}
          themeMode={theme}
          onSetTheme={setTheme}
          zoomPercent={zoomPercent}
          canZoomIn={canZoomIn}
          canZoomOut={canZoomOut}
          onZoomIn={zoomIn}
          onZoomOut={zoomOut}
          onResetZoom={resetZoom}
          sessions={sessions}
          sessionsLoading={sessionsLoading}
          onDeleteSession={handleDeleteSession}
        />
      </div>

      {/* Mobile Menu Overlay */}
      {mobileMenuOpen && (
        <>
          <div
            className="fixed inset-0 bg-black/65 backdrop-blur-sm z-40 md:hidden animate-fade-in"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div
            className={`fixed inset-y-0 left-0 w-[220px] z-50 md:hidden shadow-2xl border-r ${
              isDark
                ? "bg-[#0f0f0f] border-[#c2bcb6]/15"
                : "bg-[#c2bcb6] border-[#0f0f0f]/15"
            }`}
          >
            <div className="absolute top-3 right-3 z-10">
              <button
                onClick={() => setMobileMenuOpen(false)}
                className={`w-8 h-8 rounded-[3px] flex items-center justify-center transition-colors ${
                  isDark
                    ? "text-[#c2bcb6]/70 hover:text-[#c2bcb6] hover:bg-[#1a1a1a]"
                    : "text-[#0f0f0f]/70 hover:text-[#0f0f0f] hover:bg-[#0f0f0f]/10"
                }`}
                aria-label="Close menu"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <Sidebar
              collapsed={false}
              onToggle={() => setMobileMenuOpen(false)}
              currentSessionId={sessionId}
              currentView={currentView}
              onNewChat={handleNewChat}
              onSelectSession={handleSelectSession}
              onNavigate={handleNavigate}
              currentUser={currentUser}
              onOpenAuth={() => setAuthModalOpen(true)}
              onLogout={handleLogout}
              onOpenVoiceMode={() => {
                setMobileMenuOpen(false);
                setVoiceModalOpen(true);
              }}
              onOpenPalette={() => {
                setMobileMenuOpen(false);
                setPaletteOpen(true);
              }}
              onOpenHelp={(page) => {
                setMobileMenuOpen(false);
                setActiveHelpPage(page);
              }}
              isDark={isDark}
              themeMode={theme}
              onSetTheme={setTheme}
              zoomPercent={zoomPercent}
              canZoomIn={canZoomIn}
              canZoomOut={canZoomOut}
              onZoomIn={zoomIn}
              onZoomOut={zoomOut}
              onResetZoom={resetZoom}
              sessions={sessions}
              sessionsLoading={sessionsLoading}
              onDeleteSession={handleDeleteSession}
            />
          </div>
        </>
      )}

      {/* Main Canvas Area */}
      <div
        className={`relative flex flex-col flex-1 min-w-0 overflow-hidden ${
          useInsetShell
            ? `p-1.5 md:pl-0 ${isDark ? "bg-[#0f0f0f]" : "bg-[#c2bcb6]"}`
            : "bg-ag-canvas"
        }`}
      >
        {/* Minimal Floating Corner Controls (non-inset views only) */}
        {!useInsetShell && (
          <>
            <div className="md:hidden absolute top-3 left-3 z-20">
              <button
                onClick={() => setMobileMenuOpen(true)}
                className="w-8 h-8 rounded-xl bg-ag-panel border border-ag-border flex items-center justify-center text-ag-secondary hover:text-ag-primary shadow-sm transition-colors"
                aria-label="Open menu"
              >
                <PanelLeftOpen className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-1.5 absolute top-3 right-4 z-20">
              {zoomControl}
              <button
                onClick={() => setInspectorOpen((v) => !v)}
                className={`hidden lg:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[11px] font-medium transition-all shadow-sm ${
                  inspectorOpen
                    ? "bg-ag-accent/15 border-ag-accent/35 text-ag-accent"
                    : "bg-ag-panel/90 border-ag-border text-ag-secondary hover:text-ag-primary hover:border-ag-strong"
                }`}
                title="Toggle Workspace Inspector (Ctrl+.)"
              >
                {inspectorOpen ? (
                  <PanelRightClose className="w-3.5 h-3.5" />
                ) : (
                  <PanelRightOpen className="w-3.5 h-3.5" />
                )}
                <span>Inspector</span>
              </button>
            </div>
          </>
        )}

        {/* Chat View Inset Layered Sheet */}
        <div
          className={
            currentView === "chat"
              ? `flex flex-col flex-1 min-h-0 overflow-hidden rounded-[5px] border shadow-sm ${
                  isDark
                    ? "bg-[#171717] border-[#c2bcb6]/15"
                    : "bg-[#d4cfc9] border-[#0f0f0f]/20"
                }`
              : "hidden"
          }
        >
          <ChatArea
            messages={messages}
            loading={loading}
            error={error}
            onSend={handleChatSend}
            onRegenerate={handleRegenerate}
            currentUser={currentUser}
            onOpenVoiceMode={() => setVoiceModalOpen(true)}
            onNavigate={handleNavigate}
            isSpeaking={speech.isSpeaking}
            speakingId={speech.speakingId}
            onSpeak={speech.speak}
            onStopSpeech={speech.stop}
            autoSpeak={speech.autoSpeak}
            onToggleAutoSpeak={() => speech.setAutoSpeak(!speech.autoSpeak)}
            sessions={sessions}
            onSelectSession={handleSelectSession}
            inspectorOpen={inspectorOpen}
            onToggleInspector={() => setInspectorOpen((v) => !v)}
            onOpenMobileMenu={() => setMobileMenuOpen(true)}
            isDark={isDark}
            zoomControl={zoomControl}
          />
        </div>

        {currentView === "copilot" && (
          <div
            className={`flex flex-col flex-1 min-h-0 overflow-hidden rounded-[5px] border shadow-sm ${
              isDark
                ? "bg-[#171717] border-[#c2bcb6]/15"
                : "bg-[#d4cfc9] border-[#0f0f0f]/20"
            }`}
          >
            <ScreenCopilotView
              isDark={isDark}
              zoomControl={zoomControl}
              inspectorOpen={inspectorOpen}
              onToggleInspector={() => setInspectorOpen((v) => !v)}
              onOpenMobileMenu={() => setMobileMenuOpen(true)}
              orbEnabled={copilotOrbEnabled}
              onToggleOrb={handleToggleCopilotOrb}
              onResetOrbPosition={handleResetOrbPosition}
              lastPreview={lastCopilotPreview}
            />
          </div>
        )}
        {currentView === "timemachine" && (
          <div
            className={`flex flex-col flex-1 min-h-0 overflow-hidden rounded-[5px] border shadow-sm ${
              isDark
                ? "bg-[#171717] border-[#c2bcb6]/15"
                : "bg-[#d4cfc9] border-[#0f0f0f]/20"
            }`}
          >
            <TimeMachineView
              isDark={isDark}
              zoomControl={zoomControl}
              inspectorOpen={inspectorOpen}
              onToggleInspector={() => setInspectorOpen((v) => !v)}
              onOpenMobileMenu={() => setMobileMenuOpen(true)}
            />
          </div>
        )}
        {currentView === "standup" && (
          <div
            className={`flex flex-col flex-1 min-h-0 overflow-hidden rounded-[5px] border shadow-sm ${
              isDark
                ? "bg-[#171717] border-[#c2bcb6]/15"
                : "bg-[#d4cfc9] border-[#0f0f0f]/20"
            }`}
          >
            <StandupView
              isDark={isDark}
              zoomControl={zoomControl}
              inspectorOpen={inspectorOpen}
              onToggleInspector={() => setInspectorOpen((v) => !v)}
              onOpenMobileMenu={() => setMobileMenuOpen(true)}
            />
          </div>
        )}
        {currentView === "macros" && (
          <div
            className={`flex flex-col flex-1 min-h-0 overflow-hidden rounded-[5px] border shadow-sm ${
              isDark
                ? "bg-[#171717] border-[#c2bcb6]/15"
                : "bg-[#d4cfc9] border-[#0f0f0f]/20"
            }`}
          >
            <MacrosView
              isDark={isDark}
              zoomControl={zoomControl}
              inspectorOpen={inspectorOpen}
              onToggleInspector={() => setInspectorOpen((v) => !v)}
              onOpenMobileMenu={() => setMobileMenuOpen(true)}
            />
          </div>
        )}
      </div>

      {/* Right Auxiliary Workspace Inspector Sheet */}
      <WorkspaceInspector
        isOpen={inspectorOpen}
        onClose={() => setInspectorOpen(false)}
        isDark={isDark}
      />

      {/* Command Palette (Ctrl+K) */}
      <CommandPalette
        isOpen={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        onNewChat={handleNewChat}
        onNavigate={handleNavigate}
        onOpenVoiceMode={() => setVoiceModalOpen(true)}
        onToggleInspector={() => setInspectorOpen((v) => !v)}
        onToggleTheme={toggleTheme}
        isDark={isDark}
        onQuickPrompt={(prompt) => handleChatSend(prompt)}
      />

      {/* Interactive Voice Mode Modal */}
      <VoiceModeModal
        isOpen={voiceModalOpen}
        onClose={() => setVoiceModalOpen(false)}
        onSendMessage={sendMessage}
        isSpeaking={speech.isSpeaking}
        onSpeak={(text) => speech.speak(text)}
        onStopSpeech={speech.stop}
      />

      {/* Auth Modal */}
      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={(user) => {
          setCurrentUser(user);
          handleNewChat();
        }}
      />

      {/* Full-Screen Help & Documentation View */}
      <HelpFeedbackModal
        activePage={activeHelpPage}
        onSelectPage={(page) => setActiveHelpPage(page)}
        onClose={() => setActiveHelpPage(null)}
        isDark={isDark}
        zoomPercent={zoomPercent}
        currentUser={currentUser}
        onNavigate={handleNavigate}
        onOpenVoiceMode={() => setVoiceModalOpen(true)}
      />
      </div>

      {/* Render in-app orb whenever native multi-window overlay IPC is not active (browsers or pre-restart Electron) */}
      {!hasNativeOrbOverlay && (
        <FloatingCopilotOrb
          enabled={copilotOrbEnabled}
          position={copilotOrbPos}
          onChangePosition={handleChangeOrbPosition}
          onSubmitPreview={(item) => setLastCopilotPreview(item)}
          isDark={isDark}
        />
      )}
    </div>
  );
}
