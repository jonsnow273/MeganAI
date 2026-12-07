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
  isDark?: boolean;
}

function CopyButton({ text, isDark }: { text: string; isDark: boolean }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = () => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <button
      onClick={handleCopy}
      className={`p-1 rounded-[3px] border border-transparent ${
        isDark
          ? "text-[#c2bcb6]/55 hover:text-[#c2bcb6] hover:bg-[#191919] hover:border-[#c2bcb6]/20"
          : "text-[#0f0f0f]/60 hover:text-[#0f0f0f] hover:bg-[#b5aea7] hover:border-[#0f0f0f]/25"
      } transition-colors`}
      aria-label="Copy"
      title="Copy text"
    >
      {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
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
    <div className="relative my-2.5 rounded-[4px] overflow-hidden border border-[#c2bcb6]/20 bg-[#0a0a0a]">
      <div className="flex items-center justify-between px-3 py-1 border-b border-[#c2bcb6]/15 bg-[#141414]">
        <span className="text-[10.5px] text-[#c2bcb6]/75 font-mono uppercase tracking-wider">
          {language || "text"}
        </span>
        <button
          onClick={handleCopy}
          className="flex items-center gap-1 text-[10.5px] font-mono text-[#c2bcb6]/75 hover:text-[#c2bcb6] transition-colors rounded-[3px]"
        >
          {copied ? (
            <>
              <Check className="w-2.5 h-2.5 text-emerald-400" />
              <span className="text-emerald-400">Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-2.5 h-2.5" />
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
          background: "#0a0a0a",
          fontSize: "0.75rem",
          lineHeight: "1.5",
          padding: "0.75rem",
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
  isDark = true,
}: Props) {
  const [feedback, setFeedback] = useState<"up" | "down" | null>(null);
  const isUser = message.role === "user";

  if (isUser) {
    return (
      <div className="flex justify-end mb-3.5 animate-fade-in">
        <div
          className={`max-w-[82%] sm:max-w-[74%] rounded-[4px] px-3 py-1.5 text-[12.5px] sm:text-[13px] whitespace-pre-wrap leading-[1.45] border ${
            isDark
              ? "bg-[#171717] border-[#1e3c73] text-[#c2bcb6]"
              : "bg-[#0f0f0f] border-[#1e3c73] text-[#c2bcb6]"
          }`}
        >
          {message.content}
        </div>
      </div>
    );
  }

  const proseStyle = isDark
    ? "prose prose-sm max-w-none text-[12.5px] sm:text-[13px] text-[#c2bcb6] prose-p:my-1.5 prose-p:text-[12.5px] sm:prose-p:text-[13px] prose-p:leading-[1.58] prose-p:text-[#c2bcb6] prose-headings:text-[#c2bcb6] prose-headings:font-semibold prose-headings:tracking-tight prose-h1:text-[15px] prose-h1:mt-3.5 prose-h1:mb-1.5 prose-h2:text-[14px] prose-h2:mt-3 prose-h2:mb-1.5 prose-h3:text-[13px] prose-h3:mt-2.5 prose-h3:mb-1 prose-strong:text-[#e2ddd7] prose-strong:font-semibold prose-ul:my-1.5 prose-ul:list-disc prose-ul:pl-4 prose-ol:my-1.5 prose-ol:list-decimal prose-ol:pl-4 prose-li:my-0.5 prose-li:text-[12.5px] sm:prose-li:text-[13px] prose-li:leading-[1.55] prose-li:text-[#c2bcb6] prose-li:marker:text-[#c2bcb6]/55 [&_ul_ul]:my-1 [&_ul_ul]:list-[circle] [&_ul_ul]:pl-4 [&_ol_ul]:my-1 [&_ol_ul]:pl-4 prose-a:text-[#c2bcb6] prose-a:underline prose-blockquote:border-l-2 prose-blockquote:border-[#1e3c73] prose-blockquote:pl-3 prose-blockquote:text-[#c2bcb6]/75 prose-code:text-[#c2bcb6] prose-code:font-mono prose-code:text-[11.5px] prose-code:bg-[#222222] prose-code:border prose-code:border-[#c2bcb6]/20 prose-code:px-1 prose-code:py-0.5 prose-code:rounded-[2px] prose-code:before:content-none prose-code:after:content-none prose-hr:my-3 prose-hr:border-[#c2bcb6]/20"
    : "prose prose-sm max-w-none text-[12.5px] sm:text-[13px] text-[#0f0f0f] prose-p:my-1.5 prose-p:text-[12.5px] sm:prose-p:text-[13px] prose-p:leading-[1.58] prose-p:text-[#0f0f0f] prose-headings:text-[#0f0f0f] prose-headings:font-semibold prose-headings:tracking-tight prose-h1:text-[15px] prose-h1:mt-3.5 prose-h1:mb-1.5 prose-h2:text-[14px] prose-h2:mt-3 prose-h2:mb-1.5 prose-h3:text-[13px] prose-h3:mt-2.5 prose-h3:mb-1 prose-strong:text-[#0f0f0f] prose-strong:font-semibold prose-ul:my-1.5 prose-ul:list-disc prose-ul:pl-4 prose-ol:my-1.5 prose-ol:list-decimal prose-ol:pl-4 prose-li:my-0.5 prose-li:text-[12.5px] sm:prose-li:text-[13px] prose-li:leading-[1.55] prose-li:text-[#0f0f0f] prose-li:marker:text-[#0f0f0f]/60 [&_ul_ul]:my-1 [&_ul_ul]:list-[circle] [&_ul_ul]:pl-4 [&_ol_ul]:my-1 [&_ol_ul]:pl-4 prose-a:text-[#1e3c73] prose-a:underline prose-blockquote:border-l-2 prose-blockquote:border-[#1e3c73] prose-blockquote:pl-3 prose-blockquote:text-[#0f0f0f]/80 prose-code:text-[#0f0f0f] prose-code:font-mono prose-code:text-[11.5px] prose-code:bg-[#c8c2bc] prose-code:border prose-code:border-[#0f0f0f]/20 prose-code:px-1 prose-code:py-0.5 prose-code:rounded-[2px] prose-code:before:content-none prose-code:after:content-none prose-hr:my-3 prose-hr:border-[#0f0f0f]/20";

  const toolbarBtn = isDark
    ? "text-[#c2bcb6]/55 hover:text-[#c2bcb6] hover:bg-[#191919] hover:border-[#c2bcb6]/20"
    : "text-[#0f0f0f]/60 hover:text-[#0f0f0f] hover:bg-[#b5aea7] hover:border-[#0f0f0f]/25";

  return (
    <div className="group mb-4 sm:mb-5 flex gap-2.5 animate-fade-in">
      <div className="flex-shrink-0 mt-0.5">
        <MeganMark size={20} variant="brutalist" isDark={isDark} />
      </div>

      {/* Borderless assistant prose */}
      <div className="flex-1 min-w-0 pt-0.5">
        <ReactMarkdown
          className={proseStyle}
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
                <div className={`overflow-x-auto my-3 rounded-[4px] border overflow-hidden ${
                  isDark ? "border-[#c2bcb6]/20" : "border-[#0f0f0f]/25"
                }`}>
                  <table
                    className={`w-full text-xs border-collapse ${
                      isDark ? "bg-[#1c1c1c]" : "bg-[#dcd7d1]"
                    }`}
                  >
                    {children}
                  </table>
                </div>
              );
            },
            th({ children }) {
              return (
                <th
                  className={`border px-3 py-2 text-left font-semibold ${
                    isDark
                      ? "bg-[#1a1a1a] border-[#c2bcb6]/20 text-[#c2bcb6]"
                      : "bg-[#0f0f0f] border-[#0f0f0f]/25 text-[#c2bcb6]"
                  }`}
                >
                  {children}
                </th>
              );
            },
            td({ children }) {
              return (
                <td
                  className={`border px-3 py-2 ${
                    isDark
                      ? "border-[#c2bcb6]/15 text-[#c2bcb6]/85"
                      : "border-[#0f0f0f]/20 text-[#0f0f0f]"
                  }`}
                >
                  {children}
                </td>
              );
            },
          }}
        >
          {message.content}
        </ReactMarkdown>

        {/* Hover Action Toolbar */}
        <div className="flex items-center gap-0.5 mt-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
          <CopyButton text={message.content} isDark={isDark} />

          {onSpeak && (
            <button
              onClick={() => {
                if (isSpeaking) {
                  onStopSpeech?.();
                } else {
                  onSpeak(message.content, message.id);
                }
              }}
              className={`p-1 rounded-[3px] border transition-colors ${
                isSpeaking
                  ? "bg-[#1e3c73] text-[#c2bcb6] border-[#c2bcb6]/30 animate-pulse"
                  : `border-transparent ${toolbarBtn}`
              }`}
              aria-label={isSpeaking ? "Stop reading" : "Read aloud"}
              title={isSpeaking ? "Stop reading" : "Read aloud"}
            >
              {isSpeaking ? <VolumeX className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
            </button>
          )}

          {onRegenerate && (
            <button
              onClick={onRegenerate}
              className={`p-1 rounded-[3px] border border-transparent ${toolbarBtn} transition-colors`}
              aria-label="Regenerate"
              title="Regenerate response"
            >
              <RefreshCw className="w-3 h-3" />
            </button>
          )}

          <button
            onClick={() => setFeedback((prev) => (prev === "up" ? null : "up"))}
            className={`p-1 rounded-[3px] border transition-colors ${
              feedback === "up"
                ? "bg-[#1e3c73] text-[#c2bcb6] border-[#c2bcb6]/30"
                : `border-transparent ${toolbarBtn}`
            }`}
            aria-label="Good response"
            title="Helpful response"
          >
            <ThumbsUp className="w-3 h-3" />
          </button>

          <button
            onClick={() => setFeedback((prev) => (prev === "down" ? null : "down"))}
            className={`p-1 rounded-[3px] border transition-colors ${
              feedback === "down"
                ? "bg-red-500/20 text-red-400 border-red-500/40"
                : `border-transparent ${toolbarBtn}`
            }`}
            aria-label="Bad response"
            title="Needs improvement"
          >
            <ThumbsDown className="w-3 h-3" />
          </button>
        </div>
      </div>
    </div>
  );
}
