/**
 * SourceCitation — collapsible accordion showing source excerpts.
 */

import { useState } from "react";
import { ChevronDown, FileText } from "lucide-react";

function CitationItem({ citation, index }) {
  const [open, setOpen] = useState(false);

  return (
    <div
      className={`rounded-lg border transition-all duration-200 ${
        open
          ? "border-accent/40 shadow-glow-accent"
          : "border-border hover:border-accent/30"
      }`}
    >
      {/* Header */}
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center gap-2 px-3 py-2 text-left transition-colors"
      >
        <span className="shrink-0 flex h-4 w-4 items-center justify-center rounded text-xs font-mono font-bold bg-accent/15 text-accent">
          {index}
        </span>
        <FileText size={12} className="shrink-0 text-accent/70" />
        <span className="flex-1 truncate text-xs text-slate-300 font-medium">
          {citation.document_name}
          {" — "}
          <span className="text-muted">Page {citation.page_number}</span>
        </span>
        <ChevronDown
          size={13}
          className={`shrink-0 text-muted transition-transform duration-200 ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {/* Expanded excerpt */}
      {open && (
        <div className="px-3 pb-3 animate-fade-in">
          <div className="rounded-md border-l-2 border-accent bg-slate-900/80 px-3 py-2">
            <p className="font-mono text-xs leading-relaxed text-slate-400 whitespace-pre-wrap">
              {citation.excerpt}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

export default function SourceCitation({ citations }) {
  if (!citations || citations.length === 0) return null;

  return (
    <div className="mt-3 space-y-1.5">
      <p className="text-xs font-semibold uppercase tracking-wider text-muted">
        Sources
      </p>
      {citations.map((citation, i) => (
        <CitationItem key={i} citation={citation} index={i + 1} />
      ))}
    </div>
  );
}
