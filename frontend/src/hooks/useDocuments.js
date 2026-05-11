/**
 * useDocuments — document list state with React Query, selection management.
 */

import { useState, useCallback } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getDocuments, deleteDocument } from "../api/client";

export function useDocuments() {
  const queryClient = useQueryClient();
  const [selectedDocumentIds, setSelectedDocumentIds] = useState(new Set());
  const [queryAll, setQueryAll] = useState(true);

  const { data: documents = [], isLoading, error, refetch } = useQuery({
    queryKey: ["documents"],
    queryFn: getDocuments,
    refetchOnWindowFocus: false,
    staleTime: 10_000,
  });

  const removeDocument = useCallback(
    async (fileId) => {
      await deleteDocument(fileId);
      setSelectedDocumentIds((prev) => {
        const next = new Set(prev);
        next.delete(fileId);
        return next;
      });
      queryClient.invalidateQueries({ queryKey: ["documents"] });
    },
    [queryClient]
  );

  const toggleDocument = useCallback((id) => {
    setSelectedDocumentIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const selectAll = useCallback(() => {
    setSelectedDocumentIds(new Set(documents.map((d) => d.file_id)));
  }, [documents]);

  const deselectAll = useCallback(() => {
    setSelectedDocumentIds(new Set());
  }, []);

  // Derive effective document IDs for queries
  const effectiveDocumentIds = queryAll
    ? null
    : selectedDocumentIds.size > 0
    ? Array.from(selectedDocumentIds)
    : null;

  return {
    documents,
    isLoading,
    error,
    refetch,
    removeDocument,
    selectedDocumentIds,
    toggleDocument,
    selectAll,
    deselectAll,
    queryAll,
    setQueryAll,
    effectiveDocumentIds,
  };
}
