/**
 * Axios API client for the AskMyPDF backend.
 * All API methods are centralised here.
 */

import axios from "axios";

const BASE_URL = import.meta.env.VITE_API_URL ?? "http://localhost:8001";

const api = axios.create({
  baseURL: BASE_URL,
  timeout: 60_000,
});

// ── Documents ──────────────────────────────────────────────

/**
 * Upload a PDF file with progress tracking.
 * @param {File} file
 * @param {function} onProgress - (percent: number) => void
 */
export async function uploadPDF(file, onProgress) {
  const form = new FormData();
  form.append("file", file);
  const { data } = await api.post("/upload", form, {
    headers: { "Content-Type": "multipart/form-data" },
    onUploadProgress: (e) => {
      if (onProgress && e.total) {
        onProgress(Math.round((e.loaded / e.total) * 100));
      }
    },
  });
  return data;
}

/**
 * Get all ingested documents.
 */
export async function getDocuments() {
  const { data } = await api.get("/documents");
  return data;
}

/**
 * Delete a document by ID.
 * @param {string} fileId
 */
export async function deleteDocument(fileId) {
  const { data } = await api.delete(`/documents/${fileId}`);
  return data;
}

// ── Chat ───────────────────────────────────────────────────

/**
 * Send a chat message.
 * @param {string} sessionId
 * @param {string} query
 * @param {string[]|null} documentIds
 */
export async function sendMessage(sessionId, query, documentIds = null) {
  const { data } = await api.post("/chat", {
    session_id: sessionId,
    query,
    document_ids: documentIds,
  });
  return data;
}

/**
 * Get conversation history for a session.
 * @param {string} sessionId
 */
export async function getChatHistory(sessionId) {
  const { data } = await api.get(`/chat/sessions/${sessionId}/history`);
  return data;
}

/**
 * Clear session memory.
 * @param {string} sessionId
 */
export async function clearSession(sessionId) {
  const { data } = await api.delete(`/chat/sessions/${sessionId}`);
  return data;
}

// ── System ─────────────────────────────────────────────────

/**
 * Get live CPU / RAM / session stats.
 */
export async function getSystemStats() {
  const { data } = await api.get("/system/stats");
  return data;
}

export default api;
