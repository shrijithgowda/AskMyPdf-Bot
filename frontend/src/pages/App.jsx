/**
 * App.jsx — two-panel layout: sidebar + main chat area.
 */

import { useCallback } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Sparkles, FileText } from "lucide-react";

import PDFUploader from "../components/PDFUploader";
import DocumentList from "../components/DocumentList";
import SystemMonitor from "../components/SystemMonitor";
import ChatWindow from "../components/ChatWindow";

import { useChat } from "../hooks/useChat";
import { useDocuments } from "../hooks/useDocuments";

const queryClient = new QueryClient();

function Inner() {
  const {
    sessionId,
    messages,
    isLoading: chatLoading,
    sendMsg,
    clearChat,
  } = useChat();

  const {
    documents,
    isLoading: docsLoading,
    refetch,
    removeDocument,
    selectedDocumentIds,
    toggleDocument,
    queryAll,
    setQueryAll,
    effectiveDocumentIds,
  } = useDocuments();

  const handleSend = useCallback(
    (query) => sendMsg(query, effectiveDocumentIds),
    [sendMsg, effectiveDocumentIds]
  );

  const handleUploadSuccess = useCallback(() => {
    refetch();
  }, [refetch]);

  // Active document chips for top bar
  const activeDocNames =
    queryAll || effectiveDocumentIds === null
      ? documents.map((d) => d.filename)
      : documents
          .filter((d) => effectiveDocumentIds?.includes(d.file_id))
          .map((d) => d.filename);

  return (
    <div className="flex h-screen overflow-hidden bg-background dot-grid">
      {/* ── LEFT SIDEBAR ─────────────────────────────────────── */}
      <aside className="flex w-72 shrink-0 flex-col gap-4 border-r border-border bg-surface/60 px-4 py-5 overflow-y-auto">
        {/* Logo */}
        <div className="flex items-center gap-2.5 px-1">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary/20 border border-primary/30">
            <Sparkles size={16} className="text-primary" />
          </div>
          <div>
            <h1 className="font-display text-base font-bold text-gradient leading-tight">
              AskMyPDF
            </h1>
            <p className="text-xs text-muted">AI Document Assistant</p>
          </div>
        </div>

        <hr className="border-border" />

        {/* Upload */}
        <div className="space-y-2">
          <p className="px-1 text-xs font-semibold uppercase tracking-wider text-muted">
            Upload PDF
          </p>
          <PDFUploader onUploadSuccess={handleUploadSuccess} />
        </div>

        <hr className="border-border" />

        {/* Document list */}
        <DocumentList
          documents={documents}
          isLoading={docsLoading}
          selectedDocumentIds={selectedDocumentIds}
          onToggle={toggleDocument}
          onDelete={removeDocument}
          queryAll={queryAll}
          onQueryAllChange={setQueryAll}
        />

        {/* System monitor — pinned at bottom */}
        <div className="mt-auto">
          <SystemMonitor />
        </div>
      </aside>

      {/* ── MAIN AREA ────────────────────────────────────────── */}
      <main className="flex flex-1 flex-col overflow-hidden">
        {/* Context bar */}
        <div className="flex flex-wrap items-center gap-2 border-b border-border bg-surface/40 px-5 py-2.5 shrink-0">
          <div className="flex items-center gap-1.5 text-xs text-muted">
            <FileText size={12} />
            <span>Chatting with:</span>
          </div>
          {activeDocNames.length === 0 ? (
            <span className="text-xs text-muted italic">
              No documents selected — upload a PDF
            </span>
          ) : activeDocNames.length <= 3 ? (
            activeDocNames.map((name, i) => (
              <span
                key={i}
                className="rounded-md bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary border border-primary/20 truncate max-w-[160px]"
                title={name}
              >
                {name}
              </span>
            ))
          ) : (
            <>
              {activeDocNames.slice(0, 2).map((name, i) => (
                <span
                  key={i}
                  className="rounded-md bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary border border-primary/20 truncate max-w-[140px]"
                  title={name}
                >
                  {name}
                </span>
              ))}
              <span className="rounded-md bg-slate-800 px-2 py-0.5 text-xs text-muted border border-border">
                +{activeDocNames.length - 2} more
              </span>
            </>
          )}
        </div>

        {/* Chat */}
        <div className="flex-1 overflow-hidden">
          <ChatWindow
            messages={messages}
            isLoading={chatLoading}
            onSend={handleSend}
            onClear={clearChat}
            sessionId={sessionId}
          />
        </div>
      </main>
    </div>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <Inner />
    </QueryClientProvider>
  );
}
