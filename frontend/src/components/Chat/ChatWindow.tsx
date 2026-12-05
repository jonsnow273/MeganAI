import { useRef, useEffect } from "react";
import type { Message } from "../../types/chat";
import { MessageBubble } from "./MessageBubble";
import { TypingIndicator } from "./TypingIndicator";

interface Props {
  messages: Message[];
  loading: boolean;
}

export function ChatWindow({ messages, loading }: Props) {
  const bottomRef = useRef<HTMLDivElement>(null);

  const visibleMessages = messages.filter(
    (msg) => !(msg.role === "assistant" && msg.content === "")
  );
  const showTyping =
    loading && (messages.length === 0 || messages[messages.length - 1].content === "");

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  return (
    <div className="flex-1 overflow-y-auto bg-ag-canvas">
      <div className="max-w-chat mx-auto px-4 py-8">
        {messages.length === 0 && !loading && (
          <div className="flex flex-col items-center justify-center min-h-[60vh] text-center fade-in">
            <h2 className="text-xl font-medium text-ag-primary mb-2">
              How can I help you today?
            </h2>
            <p className="text-sm text-ag-secondary max-w-md">
              Megan is your privacy-first desktop AI assistant with multimodal screen perception and local automation.
            </p>
          </div>
        )}

        {visibleMessages.map((msg) => (
          <MessageBubble key={msg.id} message={msg} />
        ))}

        {showTyping && <TypingIndicator />}

        <div ref={bottomRef} />
      </div>
    </div>
  );
}
