/**
 * PDFUploader — drag-and-drop PDF upload with progress bar.
 */

import { useCallback, useState } from "react";
import { useDropzone } from "react-dropzone";
import { Upload, FileText, CheckCircle, AlertCircle, X } from "lucide-react";
import { uploadPDF } from "../api/client";

const MAX_SIZE_MB = 50;
const MAX_SIZE_BYTES = MAX_SIZE_MB * 1024 * 1024;

export default function PDFUploader({ onUploadSuccess }) {
  const [state, setState] = useState("idle"); // idle | uploading | success | error
  const [progress, setProgress] = useState(0);
  const [toast, setToast] = useState(null);
  const [errorMsg, setErrorMsg] = useState("");

  const showToast = (msg, type = "success") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 5000);
  };

  const handleDrop = useCallback(
    async (acceptedFiles, rejectedFiles) => {
      if (rejectedFiles.length > 0) {
        const err = rejectedFiles[0].errors[0];
        const msg =
          err.code === "file-too-large"
            ? `File too large — max ${MAX_SIZE_MB} MB`
            : "Only PDF files are accepted.";
        setErrorMsg(msg);
        setState("error");
        return;
      }

      const file = acceptedFiles[0];
      setState("uploading");
      setProgress(0);
      setErrorMsg("");

      try {
        const result = await uploadPDF(file, setProgress);
        setState("success");
        showToast(
          `✅ ${result.filename} — ${result.total_pages} pages, ${result.total_chunks} chunks indexed`
        );
        if (onUploadSuccess) onUploadSuccess(result);
        setTimeout(() => setState("idle"), 2500);
      } catch (err) {
        const detail = err?.response?.data?.detail ?? "Upload failed.";
        setErrorMsg(detail);
        setState("error");
      }
    },
    [onUploadSuccess]
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop: handleDrop,
    accept: { "application/pdf": [".pdf"] },
    maxSize: MAX_SIZE_BYTES,
    multiple: false,
  });

  const borderColor =
    isDragActive
      ? "border-primary shadow-glow-sm"
      : state === "error"
      ? "border-danger"
      : state === "success"
      ? "border-accent"
      : "border-border hover:border-primary/50";

  return (
    <div className="space-y-2">
      {/* Drop zone */}
      <div
        {...getRootProps()}
        className={`relative flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-6 cursor-pointer transition-all duration-200 ${borderColor} bg-surface/40`}
      >
        <input {...getInputProps()} />

        {/* Icon */}
        <div
          className={`mb-3 flex h-10 w-10 items-center justify-center rounded-full transition-colors ${
            isDragActive
              ? "bg-primary/20 text-primary"
              : state === "success"
              ? "bg-accent/20 text-accent"
              : state === "error"
              ? "bg-danger/20 text-danger"
              : "bg-slate-800 text-muted"
          }`}
        >
          {state === "success" ? (
            <CheckCircle size={20} />
          ) : state === "error" ? (
            <AlertCircle size={20} />
          ) : (
            <Upload size={20} className={isDragActive ? "animate-bounce" : ""} />
          )}
        </div>

        {/* Label */}
        <p className="text-center text-xs font-medium text-slate-300">
          {isDragActive ? (
            <span className="text-primary">Drop your PDF here</span>
          ) : state === "uploading" ? (
            <span className="text-primary">Uploading…</span>
          ) : state === "success" ? (
            <span className="text-accent">Upload complete!</span>
          ) : state === "error" ? (
            <span className="text-danger">{errorMsg}</span>
          ) : (
            <>
              <span className="text-slate-200 font-semibold">Click to browse</span>{" "}
              or drag a PDF
              <br />
              <span className="text-muted text-xs">Max {MAX_SIZE_MB} MB</span>
            </>
          )}
        </p>
      </div>

      {/* Progress bar */}
      {state === "uploading" && (
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
          <div
            className="h-full shimmer rounded-full transition-all duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>
      )}

      {/* Toast notification */}
      {toast && (
        <div
          className={`flex items-start gap-2 rounded-lg p-3 text-xs animate-slide-up ${
            toast.type === "success"
              ? "bg-accent/10 border border-accent/30 text-accent"
              : "bg-danger/10 border border-danger/30 text-danger"
          }`}
        >
          <FileText size={14} className="mt-0.5 shrink-0" />
          <span className="flex-1 leading-relaxed">{toast.msg}</span>
          <button onClick={() => setToast(null)} className="shrink-0 opacity-60 hover:opacity-100">
            <X size={12} />
          </button>
        </div>
      )}
    </div>
  );
}
