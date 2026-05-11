/**
 * ChatWindow — scrollable message list with input bar.
 */

import { useRef, useEffect, useState, useCallback } from "react";
import { Send, Trash2, Sparkles } from "lucide-react";
import MessageBubble from "./MessageBubble";

const EXAMPLE_QUESTIONS = [
  "Summarise the key findings in this document.",
  "What are the main conclusions on the last page?",
  "List all recommendations mentioned in the report.",
];

export default function ChatWindow({
  messages,
  isLoading,
  onSend,
  onClear,
  sessionId,
}) {
  const [input, setInput] = useState("");
  const bottomRef = useRef(null);
  const textareaRef = useRef(null);

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  const handleSend = useCallback(() => {
    const q = input.trim();
    if (!q || isLoading) return;
    onSend(q);
    setInput("");
    textareaRef.current?.focus();
  }, [input, isLoading, onSend]);

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const isEmpty = messages.length === 0;

  return (
    <div className="flex h-full flex-col">
      {/* Top bar */}
      <div className="flex items-center justify-between border-b border-border px-5 py-3 shrink-0">
        <div className="flex items-center gap-2">
          <Sparkles size={14} className="text-primary" />
          <span className="text-xs font-mono text-muted truncate max-w-[200px]">
            Session: {sessionId?.slice(0, 8)}…
          </span>
        </div>
        <button
          onClick={onClear}
          className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs text-muted hover:text-danger hover:bg-danger/10 transition-all"
        >
          <Trash2 size={12} />
          Clear
        </button>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5">
        {isEmpty ? (
          /* Welcome / empty state */
          <div className="flex flex-col items-center justify-center h-full text-center space-y-6 animate-fade-in">
            <div className="space-y-2">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 border border-primary/20">
                <Sparkles size={28} className="text-primary" />
              </div>
              <h2 className="font-display text-xl font-bold text-gradient">
                AskMyPDF
              </h2>
              <p className="text-sm text-muted max-w-xs">
                Upload a PDF in the sidebar, then ask me anything about it.
              </p>
            </div>

            {/* Example chips */}
            <div className="space-y-2 w-full max-w-sm">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                Try asking
              </p>
              {EXAMPLE_QUESTIONS.map((q, i) => (
                <button
                  key={i}
                  onClick={() => onSend(q)}
                  className="w-full rounded-xl border border-border bg-surface/60 px-4 py-2.5 text-left text-sm text-slate-300 hover:border-primary/40 hover:text-white hover:bg-primary/5 transition-all duration-150"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <>
            {messages.map((msg) => (
              <MessageBubble key={msg.id} message={msg} />
            ))}
            {/* Typing indicator */}
            {isLoading && (
              <MessageBubble
                message={{ id: "typing", role: "ai", content: "", timestamp: new Date().toISOString() }}
                isTyping
              />
            )}
          </>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input bar */}
      <div className="shrink-0 border-t border-border px-4 py-3">
        <div
          className={`flex items-end gap-2 rounded-xl border bg-surface px-3 py-2 transition-all ${
            isLoading ? "border-border opacity-70" : "border-border focus-within:border-primary/50 focus-within:shadow-glow-sm"
          }`}
        >
          <textarea
            ref={textareaRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask a question about your documents…"
            rows={1}
            disabled={isLoading}
            className="flex-1 resize-none bg-transparent py-1 text-sm text-slate-200 placeholder-muted outline-none leading-relaxed max-h-32"
            style={{ fieldSizing: "content" }}
          />
          <button
            onClick={handleSend}
            disabled={!input.trim() || isLoading}
            className="mb-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary text-white transition-all hover:bg-primary-dark disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Send size={14} />
          </button>
        </div>
        <p className="mt-1.5 text-center text-xs text-muted">
          Enter to send · Shift+Enter for newline
        </p>
      </div>
    </div>
  );
}
