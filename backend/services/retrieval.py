"""
Hybrid retrieval: FAISS semantic search + BM25 keyword search,
merged via Reciprocal Rank Fusion (RRF).
"""

from __future__ import annotations

import pickle
from pathlib import Path
from typing import Any, Optional

from rank_bm25 import BM25Okapi

from config import get_settings
from services.ingestion import get_faiss_index

settings = get_settings()


# ---------------------------------------------------------------------------
# FAISS semantic search
# ---------------------------------------------------------------------------


def faiss_search(
    query: str,
    file_ids: Optional[list[str]] = None,
    k: int = 10,
) -> list[dict[str, Any]]:
    """
    Semantic similarity search using FAISS.

    Args:
        query: User question text
        file_ids: If provided, restrict results to these document IDs
        k: Number of candidates to retrieve

    Returns:
        List of dicts with {text, metadata, score}
    """
    index = get_faiss_index()
    if index is None:
        return []

    # Retrieve more than k to allow filtering
    fetch_k = k * 4 if file_ids else k
    docs_with_scores = index.similarity_search_with_score(query, k=fetch_k)

    results = []
    for doc, score in docs_with_scores:
        meta = doc.metadata
        if file_ids and meta.get("file_id") not in file_ids:
            continue
        results.append(
            {
                "text": doc.page_content,
                "metadata": meta,
                "score": float(score),
            }
        )
        if len(results) >= k:
            break

    return results


# ---------------------------------------------------------------------------
# BM25 keyword search
# ---------------------------------------------------------------------------


def _load_raw_chunks() -> list[dict[str, Any]]:
    """Load pickled raw chunks for BM25 indexing."""
    raw_path = Path(settings.raw_chunks_path)
    if not raw_path.exists():
        return []
    with open(raw_path, "rb") as f:
        return pickle.load(f)


def bm25_search(
    query: str,
    file_ids: Optional[list[str]] = None,
    k: int = 10,
) -> list[dict[str, Any]]:
    """
    Keyword-based BM25 search over stored raw chunk texts.

    Args:
        query: User question text
        file_ids: If provided, restrict results to these document IDs
        k: Number of results

    Returns:
        List of dicts with {text, metadata, score}
    """
    all_chunks = _load_raw_chunks()
    if not all_chunks:
        return []

    # Filter by file_ids if requested
    if file_ids:
        chunks = [c for c in all_chunks if c["metadata"]["file_id"] in file_ids]
    else:
        chunks = all_chunks

    if not chunks:
        return []

    # Tokenise (simple whitespace split)
    tokenised_corpus = [c["text"].lower().split() for c in chunks]
    bm25 = BM25Okapi(tokenised_corpus)

    tokenised_query = query.lower().split()
    scores = bm25.get_scores(tokenised_query)

    # Pair (chunk, score) and sort descending
    ranked = sorted(zip(chunks, scores), key=lambda x: x[1], reverse=True)

    return [
        {
            "text": chunk["text"],
            "metadata": chunk["metadata"],
            "score": float(score),
        }
        for chunk, score in ranked[:k]
    ]


# ---------------------------------------------------------------------------
# Reciprocal Rank Fusion (RRF)
# ---------------------------------------------------------------------------


def _rrf_score(rank: int, k: int = 60) -> float:
    """Standard RRF scoring formula."""
    return 1.0 / (k + rank + 1)


def hybrid_retrieve(
    query: str,
    file_ids: Optional[list[str]] = None,
    k: int = 5,
) -> list[dict[str, Any]]:
    """
    Merge FAISS and BM25 results using Reciprocal Rank Fusion.

    Args:
        query: User question text
        file_ids: Optional document filter
        k: Final top-k chunks to return

    Returns:
        Top-k deduplicated chunks with merged RRF scores
    """
    fetch_k = max(k * 2, 10)
    faiss_results = faiss_search(query, file_ids=file_ids, k=fetch_k)
    bm25_results = bm25_search(query, file_ids=file_ids, k=fetch_k)

    # Build a score map keyed by chunk text (dedup by text identity)
    scores: dict[str, float] = {}
    chunks_map: dict[str, dict] = {}

    for rank, chunk in enumerate(faiss_results):
        key = chunk["text"]
        scores[key] = scores.get(key, 0.0) + _rrf_score(rank)
        chunks_map[key] = chunk

    for rank, chunk in enumerate(bm25_results):
        key = chunk["text"]
        scores[key] = scores.get(key, 0.0) + _rrf_score(rank)
        if key not in chunks_map:
            chunks_map[key] = chunk

    # Sort by combined RRF score
    ranked_keys = sorted(scores, key=lambda x: scores[x], reverse=True)

    return [chunks_map[key] for key in ranked_keys[:k]]
