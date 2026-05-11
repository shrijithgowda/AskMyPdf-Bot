/**
 * MessageBubble — renders a single user or AI message.
 */

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Bot } from "lucide-react";
import SourceCitation from "./SourceCitation";

function TypingIndicator() {
  return (
    <div className="flex items-center gap-1 px-1 py-2">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="typing-dot inline-block h-1.5 w-1.5 rounded-full bg-primary animate-bounce-dot"
          style={{ animationDelay: `${i * 150}ms` }}
        />
      ))}
    </div>
  );
}

function Timestamp({ iso }) {
  const t = new Date(iso);
  return (
    <time
      className="absolute -bottom-4 text-xs text-muted opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap"
      dateTime={iso}
    >
      {t.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
    </time>
  );
}

export default function MessageBubble({ message, isTyping }) {
  const isUser = message.role === "user";
  const isError = message.role === "error";

  if (isUser) {
    return (
      <div className="flex justify-end animate-slide-up">
        <div className="group relative max-w-[78%]">
          <div className="rounded-2xl rounded-br-sm bg-primary px-4 py-2.5 shadow-glow-sm">
            <p className="text-sm text-white leading-relaxed whitespace-pre-wrap">
              {message.content}
            </p>
          </div>
          <Timestamp iso={message.timestamp} />
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex justify-start animate-slide-up">
        <div className="max-w-[85%] rounded-2xl rounded-bl-sm bg-danger/10 border border-danger/30 px-4 py-2.5">
          <p className="text-sm text-danger leading-relaxed">{message.content}</p>
        </div>
      </div>
    );
  }

  // AI message
  return (
    <div className="flex justify-start animate-slide-up">
      <div className="max-w-[85%] space-y-1">
        {/* Bot label */}
        <div className="flex items-center gap-1.5 px-1">
          <div className="flex h-5 w-5 items-center justify-center rounded-full bg-primary/20 text-primary">
            <Bot size={11} />
          </div>
          <span className="text-xs font-semibold text-primary font-display">
            AskMyPDF
          </span>
        </div>

        {/* Bubble */}
        <div className="rounded-2xl rounded-bl-sm bg-slate-800 border border-border px-4 py-3">
          {isTyping ? (
            <TypingIndicator />
          ) : (
            <div className="prose-dark">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>
                {message.content}
              </ReactMarkdown>
            </div>
          )}
        </div>

        {/* Citations */}
        {!isTyping && message.citations && message.citations.length > 0 && (
          <div className="px-1">
            <SourceCitation citations={message.citations} />
          </div>
        )}

        {/* Latency */}
        {!isTyping && message.latency_ms != null && (
          <p className="px-1 text-xs text-muted">
            Answered in {(message.latency_ms / 1000).toFixed(2)}s
          </p>
        )}
      </div>
    </div>
  );
}
