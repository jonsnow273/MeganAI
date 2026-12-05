import { useState, useRef } from "react";
import { Monitor, Camera, Upload, Loader2, Sparkles, HelpCircle, AlertCircle } from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

const API = "http://localhost:8000";

export function ScreenCopilotView() {
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState(
    "Analyze what is visible on screen, identify any errors or bugs, and explain the exact fix."
  );
  const [result, setResult] = useState<{
    analysis: string;
    screenshot_url?: string;
    diagnosis?: string;
    preview_thumbnail?: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleCapture = async () => {
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const res = await fetch(`${API}/api/copilot/analyze`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: query.trim() }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setResult(data);
    } catch (e: any) {
      setError(e.message ?? "Failed to analyze screen");
    } finally {
      setLoading(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setLoading(true);
    setError(null);
    setResult(null);

    const reader = new FileReader();
    reader.onload = async () => {
      const base64Data = (reader.result as string).split(",", 1)[-1];
      try {
        const res = await fetch(`${API}/api/chat/message`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message: query.trim() || "Analyze this uploaded screenshot and diagnose any issues.",
            image_base64: base64Data,
            media_type: file.type || "image/png",
          }),
        });

        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        setResult({
          analysis: data.response,
          diagnosis: data.response,
          screenshot_url: reader.result as string,
        });
      } catch (err: any) {
        setError(err.message || "Failed to analyze uploaded screenshot.");
      } finally {
        setLoading(false);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const imageSrc = result?.screenshot_url || result?.preview_thumbnail;

  return (
    <div className="flex-1 overflow-y-auto bg-ag-canvas ag-grid-bg">
      <div className="max-w-4xl mx-auto px-6 py-8">
        {/* Header */}
        <div className="flex items-center gap-3 mb-2">
          <div className="w-10 h-10 rounded-xl bg-ag-accent/15 border border-ag-accent/30 flex items-center justify-center text-ag-accent shadow-ag-glow-sm">
            <Monitor className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-semibold text-ag-primary tracking-tight">
              Multimodal Screen Copilot
            </h1>
            <p className="text-xs text-ag-secondary">
              Vision-powered desktop debugger and workspace inspector
            </p>
          </div>
        </div>

        <p className="text-xs md:text-sm text-ag-secondary mb-6 max-w-2xl leading-relaxed">
          Inspect your active monitor or upload an image to diagnose terminal stack traces, review IDE code, explain interface layouts, and get actionable fixes.
        </p>

        {/* How to Use Guide */}
        <div className="mb-5 p-4 rounded-2xl bg-ag-panel border border-ag-border text-xs text-ag-secondary shadow-sm space-y-2">
          <div className="flex items-center gap-2 font-semibold text-ag-primary">
            <HelpCircle className="w-4 h-4 text-ag-accent" />
            <span>Capabilities</span>
          </div>
          <ul className="list-disc list-inside space-y-1 pl-1">
            <li>
              <strong className="text-ag-primary">Capture Desktop Screen:</strong> Grabs your primary monitor via Win32 GDI and routes it to the multimodal vision model.
            </li>
            <li>
              <strong className="text-ag-primary">Upload Screenshot:</strong> Upload an error dialog, cropped trace, or UI capture for targeted inspection.
            </li>
            <li>
              <strong className="text-ag-primary">Custom Inspection Query:</strong> Specify what Megan should focus on before running capture.
            </li>
          </ul>
        </div>

        {/* Query Input Card */}
        <div className="mb-5 p-5 rounded-2xl bg-ag-panel border border-ag-border shadow-sm space-y-3">
          <label className="block text-[10px] font-mono font-medium text-ag-muted uppercase tracking-wider">
            Inspection Prompt
          </label>
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="What should Megan inspect on your screen?"
            className="w-full px-3.5 py-2.5 bg-ag-canvas border border-ag-border rounded-xl text-xs text-ag-primary placeholder-ag-muted focus:border-ag-accent/70 focus:ring-2 focus:ring-ag-accent/15 transition-all"
          />

          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileUpload}
            accept="image/*"
            className="hidden"
          />

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              onClick={handleCapture}
              disabled={loading}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-ag-accent hover:bg-ag-accent-hover text-white text-xs font-medium transition-all disabled:opacity-50 shadow-ag-glow-sm active:scale-[0.99]"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Analyzing Screen...</span>
                </>
              ) : (
                <>
                  <Camera className="w-4 h-4" />
                  <span>Capture & Analyze Desktop</span>
                </>
              )}
            </button>

            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={loading}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-ag-elevated hover:bg-ag-hover border border-ag-border text-ag-secondary hover:text-ag-primary text-xs font-medium transition-colors disabled:opacity-50"
            >
              <Upload className="w-4 h-4" />
              <span>Upload Screenshot</span>
            </button>
          </div>
        </div>

        {error && (
          <div className="mb-6 p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs flex items-center gap-2 animate-fade-in">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>Error: {error}</span>
          </div>
        )}

        {result && (
          <div className="mt-6 space-y-4 animate-fade-in">
            {imageSrc && (
              <div className="rounded-2xl border border-ag-border overflow-hidden bg-ag-sidebar p-2 shadow-sm">
                <img
                  src={imageSrc}
                  alt="Inspected Screen"
                  className="w-full max-h-[460px] object-contain rounded-xl"
                />
              </div>
            )}
            <div className="p-5 rounded-2xl bg-ag-panel border border-ag-border shadow-sm">
              <div className="flex items-center gap-2 text-xs font-semibold text-ag-accent mb-3">
                <Sparkles className="w-4 h-4" />
                <span>Vision Copilot Diagnosis</span>
              </div>
              <ReactMarkdown
                className="ag-prose prose prose-sm max-w-none text-xs md:text-sm leading-relaxed"
                remarkPlugins={[remarkGfm]}
              >
                {result.analysis || result.diagnosis || ""}
              </ReactMarkdown>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
