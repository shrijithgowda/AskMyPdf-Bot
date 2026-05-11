"""
Pydantic request / response schemas for the PDF RAG Chatbot API.
"""

from __future__ import annotations

from datetime import datetime
from typing import Optional

from pydantic import BaseModel, Field


# ---------------------------------------------------------------------------
# Upload / Document schemas
# ---------------------------------------------------------------------------


class UploadResponse(BaseModel):
    """Returned after a successful PDF upload and ingestion."""

    file_id: str = Field(..., description="Unique identifier for the uploaded file")
    filename: str = Field(..., description="Original filename")
    total_pages: int = Field(..., description="Number of pages in the PDF")
    total_chunks: int = Field(..., description="Number of text chunks indexed")
    status: str = Field(default="indexed", description="Ingestion status")


class DocumentInfo(BaseModel):
    """Metadata for a single ingested document."""

    file_id: str
    filename: str
    total_pages: int
    uploaded_at: datetime


# ---------------------------------------------------------------------------
# Chat schemas
# ---------------------------------------------------------------------------


class ChatRequest(BaseModel):
    """Incoming chat request from the frontend."""

    session_id: str = Field(..., description="Client-generated session UUID")
    query: str = Field(..., min_length=1, description="User question")
    document_ids: Optional[list[str]] = Field(
        default=None,
        description="Limit retrieval to these document IDs; None means all docs",
    )


class Citation(BaseModel):
    """A single source citation."""

    document_name: str
    page_number: int
    excerpt: str


class ChatResponse(BaseModel):
    """Full response from the RAG pipeline."""

    answer: str
    citations: list[Citation]
    session_id: str
    latency_ms: float


class ConversationTurn(BaseModel):
    """A single turn in a conversation (for history endpoint)."""

    role: str  # "human" | "ai"
    content: str
    timestamp: datetime


class ConversationHistory(BaseModel):
    """Full history for a session."""

    session_id: str
    turns: list[ConversationTurn]


# ---------------------------------------------------------------------------
# System monitoring
# ---------------------------------------------------------------------------


class SystemStats(BaseModel):
    """Live system resource usage."""

    cpu_percent: float
    ram_used_mb: float
    ram_total_mb: float
    active_sessions: int
