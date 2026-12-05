import { useState, type ReactNode } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkBreaks from "remark-breaks";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import { oneDark } from "react-syntax-highlighter/dist/esm/styles/prism";
import { Copy, Check, RefreshCw, ThumbsUp, ThumbsDown, Volume2, VolumeX } from "lucide-react";
import type { Message } from "../../types/chat";
import { MeganMark } from "../Brand/MeganMark";

interface Props {
  message: Message;
  onRegenerate?: () => void;
  isSpeaking?: boolean;
  onSpeak?: (text: string, id: string) => void;
  onStopSpeech?: () => void;
}

const PROSE_CLASSES = `ag-prose prose prose-sm max-w-none
  prose-p:my-2 prose-p:leading-relaxed text-sm
  prose-headings:font-semibold prose-headings:mt-4 prose-headings:mb-2
  prose-h1:text-base prose-h2:text-sm prose-h3:text-xs
  prose-strong:font-semibold
  prose-ul:my-2 prose-ul:pl-5 prose-li:my-1
  prose-ol:my-2 prose-ol:pl-5 prose-li:my-1
  prose-blockquote:border-l-2 prose-blockquote:pl-3 prose-blockquote:my-2.5 prose-blockquote:italic
  prose-a:underline prose-a:font-medium
  prose-hr:border-ag-border`;

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = () => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <button
      onClick={handleCopy}
      className="p-1.5 rounded-md text-ag-muted hover:text-ag-primary hover:bg-ag-hover transition-colors"
      aria-label="Copy"
      title="Copy text"
    >
      {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
    </button>
  );
}

function CodeBlock({ language, code }: { language?: string; code: string }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="relative my-3 rounded-xl overflow-hidden border border-ag-border bg-[#0c0e13] shadow-sm">
      <div className="flex items-center justify-between px-3.5 py-1.5 border-b border-white/[0.08] bg-[#13161e]">
        <span className="text-[11px] text-[#9aa2b1] font-mono uppercase tracking-wider">
          {language || "text"}
        </span>
        <button
          onClick={handleCopy}
          className="flex items-center gap-1.5 text-[11px] font-mono text-[#9aa2b1] hover:text-white transition-colors"
        >
          {copied ? (
            <>
              <Check className="w-3 h-3 text-emerald-400" />
              <span className="text-emerald-400">Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-3 h-3" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <SyntaxHighlighter
        style={oneDark}
        language={language || "text"}
        PreTag="div"
        customStyle={{
          margin: 0,
          borderRadius: 0,
          background: "#0c0e13",
          fontSize: "0.81rem",
          lineHeight: "1.55",
          padding: "0.9rem",
        }}
        codeTagProps={{
          style: { fontFamily: "'JetBrains Mono', 'Fira Code', monospace" },
        }}
      >
        {code}
      </SyntaxHighlighter>
    </div>
  );
}

interface ElementProps {
  className?: string;
  children?: ReactNode;
}

function elementProps(node: ReactNode): ElementProps {
  if (node && typeof node === "object" && "props" in node) {
    return (node as { props: ElementProps }).props ?? {};
  }
  return {};
}

function nodeText(node: ReactNode): string {
  if (node === null || node === undefined) return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(nodeText).join("");
  if (typeof node === "object" && "props" in node) {
    return nodeText((node as { props: ElementProps }).props?.children);
  }
  return "";
}

export function MessageBubble({
  message,
  onRegenerate,
  isSpeaking,
  onSpeak,
  onStopSpeech,
}: Props) {
  const [feedback, setFeedback] = useState<"up" | "down" | null>(null);
  const isUser = message.role === "user";

  if (isUser) {
    return (
      <div className="flex justify-end mb-5 animate-fade-in">
        <div className="max-w-[78%] bg-ag-elevated border border-ag-border text-ag-primary text-sm rounded-2xl px-4 py-2.5 shadow-sm whitespace-pre-wrap leading-relaxed">
          {message.content}
        </div>
      </div>
    );
  }

  return (
    <div className="group mb-7 flex gap-3.5 animate-fade-in">
      {/* Antigravity Geometric Megan Mark */}
      <div className="flex-shrink-0 mt-0.5">
        <MeganMark size={26} />
      </div>

      {/* Borderless natural prose response */}
      <div className="flex-1 min-w-0 pt-0.5">
        <ReactMarkdown
          className={PROSE_CLASSES}
          remarkPlugins={[remarkGfm, remarkBreaks]}
          components={{
            pre({ children }) {
              const child = Array.isArray(children) ? children[0] : children;
              const { className, children: codeChildren } = elementProps(child);
              const code = nodeText(codeChildren).replace(/\n$/, "");
              const match = /language-([\w-]+)/.exec(className || "");
              return <CodeBlock language={match?.[1]} code={code} />;
            },
            a({ children, href }) {
              return (
                <a href={href} target="_blank" rel="noopener noreferrer">
                  {children}
                </a>
              );
            },
            table({ children }) {
              return (
                <div className="overflow-x-auto my-3">
                  <table className="w-full text-xs border-collapse border border-ag-border rounded-lg overflow-hidden bg-ag-panel">
                    {children}
                  </table>
                </div>
              );
            },
            th({ children }) {
              return (
                <th className="bg-ag-elevated border border-ag-border px-3 py-2 text-left text-ag-primary font-semibold">
                  {children}
                </th>
              );
            },
            td({ children }) {
              return (
                <td className="border border-ag-border px-3 py-2 text-ag-secondary">
                  {children}
                </td>
              );
            },
          }}
        >
          {message.content}
        </ReactMarkdown>

        {/* Subtle Hover Action Toolbar */}
        <div className="flex items-center gap-1 mt-2 opacity-0 group-hover:opacity-100 transition-opacity">
          <CopyButton text={message.content} />

          {onSpeak && (
            <button
              onClick={() => {
                if (isSpeaking) {
                  onStopSpeech?.();
                } else {
                  onSpeak(message.content, message.id);
                }
              }}
              className={`p-1.5 rounded-md transition-colors ${
                isSpeaking
                  ? "text-ag-accent bg-ag-accent/15 ring-1 ring-ag-accent/30 animate-pulse"
                  : "text-ag-muted hover:text-ag-primary hover:bg-ag-hover"
              }`}
              aria-label={isSpeaking ? "Stop reading" : "Read aloud"}
              title={isSpeaking ? "Stop reading" : "Read aloud"}
            >
              {isSpeaking ? (
                <VolumeX className="w-3.5 h-3.5 text-ag-accent" />
              ) : (
                <Volume2 className="w-3.5 h-3.5" />
              )}
            </button>
          )}

          {onRegenerate && (
            <button
              onClick={onRegenerate}
              className="p-1.5 rounded-md text-ag-muted hover:text-ag-primary hover:bg-ag-hover transition-colors"
              aria-label="Regenerate"
              title="Regenerate response"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            onClick={() => setFeedback((prev) => (prev === "up" ? null : "up"))}
            className={`p-1.5 rounded-md transition-colors ${
              feedback === "up"
                ? "text-emerald-400 bg-emerald-500/10"
                : "text-ag-muted hover:text-ag-primary hover:bg-ag-hover"
            }`}
            aria-label="Good response"
            title="Helpful response"
          >
            <ThumbsUp className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={() => setFeedback((prev) => (prev === "down" ? null : "down"))}
            className={`p-1.5 rounded-md transition-colors ${
              feedback === "down"
                ? "text-red-400 bg-red-500/10"
                : "text-ag-muted hover:text-ag-primary hover:bg-ag-hover"
            }`}
            aria-label="Bad response"
            title="Needs improvement"
          >
            <ThumbsDown className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
