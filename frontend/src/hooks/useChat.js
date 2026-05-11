/**
 * useChat — session state, message management, send/clear.
 */

import { useState, useCallback } from "react";
import { v4 as uuidv4 } from "uuid";
import { sendMessage, clearSession } from "../api/client";

function getOrCreateSessionId() {
  const key = "askmypdf_session_id";
  let id = sessionStorage.getItem(key);
  if (!id) {
    id = uuidv4();
    sessionStorage.setItem(key, id);
  }
  return id;
}

export function useChat() {
  const [sessionId] = useState(getOrCreateSessionId);
  const [messages, setMessages] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);

  const sendMsg = useCallback(
    async (query, documentIds = null) => {
      if (!query.trim()) return;

      const userMsg = {
        id: uuidv4(),
        role: "user",
        content: query,
        timestamp: new Date().toISOString(),
      };

      setMessages((prev) => [...prev, userMsg]);
      setIsLoading(true);
      setError(null);

      try {
        const response = await sendMessage(sessionId, query, documentIds);
        const aiMsg = {
          id: uuidv4(),
          role: "ai",
          content: response.answer,
          citations: response.citations ?? [],
          latency_ms: response.latency_ms,
          timestamp: new Date().toISOString(),
        };
        setMessages((prev) => [...prev, aiMsg]);
      } catch (err) {
        const detail =
          err?.response?.data?.detail ??
          "Something went wrong. Please try again.";
        setError(detail);
        const errMsg = {
          id: uuidv4(),
          role: "error",
          content: detail,
          timestamp: new Date().toISOString(),
        };
        setMessages((prev) => [...prev, errMsg]);
      } finally {
        setIsLoading(false);
      }
    },
    [sessionId]
  );

  const clearChat = useCallback(async () => {
    try {
      await clearSession(sessionId);
    } catch {
      // Ignore 404 (session may not exist on server yet)
    }
    setMessages([]);
    setError(null);
  }, [sessionId]);

  return { sessionId, messages, isLoading, error, sendMsg, clearChat };
}
