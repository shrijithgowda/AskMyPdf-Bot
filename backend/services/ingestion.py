"""
PDF ingestion pipeline: parse → chunk → embed → store in FAISS.
"""

from __future__ import annotations

import json
import os
import pickle
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import fitz  # PyMuPDF
from langchain.text_splitter import RecursiveCharacterTextSplitter
from langchain_community.vectorstores import FAISS
from langchain_huggingface import HuggingFaceEmbeddings

from config import get_settings
from models.schemas import DocumentInfo

settings = get_settings()


# ---------------------------------------------------------------------------
# Embedding singleton (expensive to load, share across requests)
# ---------------------------------------------------------------------------

_embeddings: HuggingFaceEmbeddings | None = None


def get_embeddings() -> HuggingFaceEmbeddings:
    """Return (or create) the shared HuggingFace embedding model."""
    global _embeddings
    if _embeddings is None:
        _embeddings = HuggingFaceEmbeddings(
            model_name=settings.embedding_model,
            model_kwargs={"device": "cpu"},
            encode_kwargs={"normalize_embeddings": True},
        )
    return _embeddings


# ---------------------------------------------------------------------------
# FAISS index singleton
# ---------------------------------------------------------------------------

_faiss_index: FAISS | None = None


def get_faiss_index() -> FAISS | None:
    """Return the in-memory FAISS index (may be None if not yet loaded)."""
    return _faiss_index


def set_faiss_index(index: FAISS) -> None:
    """Update the in-memory FAISS index."""
    global _faiss_index
    _faiss_index = index


# ---------------------------------------------------------------------------
# Step 1: Parse PDF
# ---------------------------------------------------------------------------


def parse_pdf(file_path: str) -> list[dict[str, Any]]:
    """
    Extract text from a PDF page by page using PyMuPDF.

    Returns:
        List of dicts: {page_number: int, text: str}
    """
    pages: list[dict[str, Any]] = []
    doc = fitz.open(file_path)
    for page_num in range(len(doc)):
        page = doc[page_num]
        text = page.get_text("text")
        if text.strip():  # skip blank pages
            pages.append({"page_number": page_num + 1, "text": text})
    doc.close()
    return pages


# ---------------------------------------------------------------------------
# Step 2: Chunk document
# ---------------------------------------------------------------------------


def chunk_document(
    pages: list[dict[str, Any]],
    file_id: str,
    filename: str,
) -> list[dict[str, Any]]:
    """
    Split page texts into overlapping chunks.

    Each chunk dict has:
        text: str
        metadata: {source, page, file_id}
    """
    splitter = RecursiveCharacterTextSplitter(
        chunk_size=settings.chunk_size,
        chunk_overlap=settings.chunk_overlap,
        separators=["\n\n", "\n", ".", " ", ""],
    )

    chunks: list[dict[str, Any]] = []
    for page in pages:
        page_chunks = splitter.split_text(page["text"])
        for chunk_text in page_chunks:
            chunks.append(
                {
                    "text": chunk_text,
                    "metadata": {
                        "source": filename,
                        "page": page["page_number"],
                        "file_id": file_id,
                    },
                }
            )
    return chunks


# ---------------------------------------------------------------------------
# Step 3: Embed and store in FAISS
# ---------------------------------------------------------------------------


def embed_and_store(chunks: list[dict[str, Any]], file_id: str) -> None:
    """
    Embed chunks and merge into persistent FAISS index.
    Also persists raw chunk texts for BM25.
    """
    global _faiss_index

    texts = [c["text"] for c in chunks]
    metadatas = [c["metadata"] for c in chunks]
    embeddings = get_embeddings()

    index_path = settings.faiss_index_path

    if _faiss_index is None:
        # No existing index — create fresh
        _faiss_index = FAISS.from_texts(texts, embeddings, metadatas=metadatas)
    else:
        # Merge into existing index
        _faiss_index.add_texts(texts, metadatas=metadatas)

    # Persist to disk
    Path(index_path).mkdir(parents=True, exist_ok=True)
    _faiss_index.save_local(index_path)

    # Persist raw chunks for BM25 (append, don't overwrite)
    raw_path = Path(settings.raw_chunks_path)
    existing_raw: list[dict] = []
    if raw_path.exists():
        with open(raw_path, "rb") as f:
            existing_raw = pickle.load(f)

    existing_raw.extend(chunks)
    with open(raw_path, "wb") as f:
        pickle.dump(existing_raw, f)


def load_faiss_index_from_disk() -> None:
    """Load persisted FAISS index on server startup."""
    global _faiss_index
    index_path = settings.faiss_index_path
    index_file = Path(index_path) / "index.faiss"
    if index_file.exists():
        embeddings = get_embeddings()
        _faiss_index = FAISS.load_local(
            index_path,
            embeddings,
            allow_dangerous_deserialization=True,
        )


def remove_document_from_index(file_id: str) -> None:
    """
    Remove all chunks belonging to file_id from FAISS and raw chunks.
    Rebuilds the index from the remaining chunks.
    """
    global _faiss_index

    raw_path = Path(settings.raw_chunks_path)
    if not raw_path.exists():
        return

    with open(raw_path, "rb") as f:
        all_chunks: list[dict] = pickle.load(f)

    remaining = [c for c in all_chunks if c["metadata"]["file_id"] != file_id]

    # Save filtered raw chunks
    with open(raw_path, "wb") as f:
        pickle.dump(remaining, f)

    # Rebuild FAISS index
    index_path = settings.faiss_index_path
    if remaining:
        embeddings = get_embeddings()
        texts = [c["text"] for c in remaining]
        metadatas = [c["metadata"] for c in remaining]
        _faiss_index = FAISS.from_texts(texts, embeddings, metadatas=metadatas)
        _faiss_index.save_local(index_path)
    else:
        _faiss_index = None
        # Remove index files
        for fname in ["index.faiss", "index.pkl"]:
            p = Path(index_path) / fname
            if p.exists():
                p.unlink()


# ---------------------------------------------------------------------------
# Document registry (JSON file)
# ---------------------------------------------------------------------------


def _load_registry() -> list[dict]:
    """Load the JSON document registry."""
    path = Path(settings.document_registry_path)
    if not path.exists():
        return []
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)


def _save_registry(registry: list[dict]) -> None:
    """Persist the JSON document registry."""
    path = Path(settings.document_registry_path)
    path.parent.mkdir(parents=True, exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        json.dump(registry, f, default=str, indent=2)


def register_document(doc: DocumentInfo) -> None:
    """Add a document to the persistent registry."""
    registry = _load_registry()
    registry.append(doc.model_dump())
    _save_registry(registry)


def deregister_document(file_id: str) -> bool:
    """Remove a document from the registry. Returns True if found."""
    registry = _load_registry()
    new_registry = [r for r in registry if r["file_id"] != file_id]
    if len(new_registry) == len(registry):
        return False
    _save_registry(new_registry)
    return True


def get_document_registry() -> list[DocumentInfo]:
    """Return all ingested DocumentInfo objects."""
    registry = _load_registry()
    return [DocumentInfo(**r) for r in registry]
