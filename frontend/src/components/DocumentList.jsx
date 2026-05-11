/**
 * DocumentList — shows all uploaded PDFs with checkboxes and delete.
 */

import { useState } from "react";
import { FileText, Trash2, CheckSquare, Square, BookOpen } from "lucide-react";

function formatDate(iso) {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function DocumentRow({ doc, isSelected, onToggle, onDelete }) {
  const [confirmDelete, setConfirmDelete] = useState(false);

  return (
    <div
      className={`group flex items-start gap-2.5 rounded-lg px-3 py-2.5 transition-all duration-150 ${
        isSelected ? "bg-primary/10 border border-primary/20" : "bg-surface/60 border border-transparent hover:border-border"
      }`}
    >
      {/* Checkbox */}
      <button
        onClick={() => onToggle(doc.file_id)}
        className="mt-0.5 shrink-0 text-muted hover:text-primary transition-colors"
        title={isSelected ? "Deselect" : "Select"}
      >
        {isSelected ? (
          <CheckSquare size={15} className="text-primary" />
        ) : (
          <Square size={15} />
        )}
      </button>

      {/* Doc info */}
      <div className="flex-1 min-w-0">
        <p className="truncate text-xs font-medium text-slate-200" title={doc.filename}>
          {doc.filename}
        </p>
        <p className="text-xs text-muted mt-0.5">
          {doc.total_pages} {doc.total_pages === 1 ? "page" : "pages"} ·{" "}
          {formatDate(doc.uploaded_at)}
        </p>
      </div>

      {/* Delete */}
      {!confirmDelete ? (
        <button
          onClick={() => setConfirmDelete(true)}
          className="shrink-0 opacity-0 group-hover:opacity-100 text-muted hover:text-danger transition-all"
          title="Delete document"
        >
          <Trash2 size={13} />
        </button>
      ) : (
        <div className="flex items-center gap-1 shrink-0">
          <button
            onClick={() => {
              onDelete(doc.file_id);
              setConfirmDelete(false);
            }}
            className="rounded px-1.5 py-0.5 text-xs bg-danger/20 text-danger hover:bg-danger/30 transition-colors"
          >
            Delete
          </button>
          <button
            onClick={() => setConfirmDelete(false)}
            className="rounded px-1.5 py-0.5 text-xs text-muted hover:text-slate-300 transition-colors"
          >
            Cancel
          </button>
        </div>
      )}
    </div>
  );
}

export default function DocumentList({
  documents,
  isLoading,
  selectedDocumentIds,
  onToggle,
  onDelete,
  queryAll,
  onQueryAllChange,
}) {
  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <div className="h-5 w-5 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {/* Query all toggle */}
      <div className="flex items-center justify-between px-1">
        <span className="text-xs font-semibold uppercase tracking-wider text-muted">
          Documents ({documents.length})
        </span>
        <button
          onClick={() => onQueryAllChange(!queryAll)}
          className={`flex items-center gap-1.5 rounded-md px-2 py-1 text-xs transition-colors ${
            queryAll
              ? "bg-primary/15 text-primary"
              : "text-muted hover:text-slate-300"
          }`}
        >
          <BookOpen size={11} />
          Query all
        </button>
      </div>

      {/* Document list */}
      {documents.length === 0 ? (
        <div className="flex flex-col items-center py-8 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-slate-800">
            <FileText size={22} className="text-muted" />
          </div>
          <p className="text-sm font-medium text-slate-400">No documents yet</p>
          <p className="mt-1 text-xs text-muted">Upload a PDF to get started</p>
        </div>
      ) : (
        <div className="space-y-1.5 max-h-64 overflow-y-auto pr-0.5">
          {documents.map((doc) => (
            <DocumentRow
              key={doc.file_id}
              doc={doc}
              isSelected={selectedDocumentIds.has(doc.file_id)}
              onToggle={onToggle}
              onDelete={onDelete}
            />
          ))}
        </div>
      )}
    </div>
  );
}
