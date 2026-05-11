"""
Chat router: RAG query, session history, system stats.
"""

from __future__ import annotations

import psutil
from fastapi import APIRouter, HTTPException
from starlette.concurrency import run_in_threadpool

from config import get_settings
from models.schemas import (
    ChatRequest,
    ChatResponse,
    ConversationHistory,
    SystemStats,
)
from services.generation import (
    clear_session,
    generate_answer,
    get_active_session_count,
    get_session_history,
)
from services.ingestion import get_faiss_index
from services.retrieval import hybrid_retrieve

router = APIRouter(tags=["Chat"])
settings = get_settings()


@router.post("/chat", response_model=ChatResponse, summary="Send a message to the RAG chatbot")
async def chat(request: ChatRequest) -> ChatResponse:
    """
    Run hybrid retrieval then Gemini generation.
    Returns a grounded answer with source citations.
    """
    # Guard: FAISS index must exist
    if get_faiss_index() is None:
        raise HTTPException(
            status_code=400,
            detail="Please upload at least one PDF before asking questions.",
        )

    # Retrieve relevant chunks (run in threadpool as it involves BM25 indexing/search)
    chunks = await run_in_threadpool(
        hybrid_retrieve,
        query=request.query,
        file_ids=request.document_ids,
        k=settings.max_retrieval_docs,
    )

    if not chunks:
        raise HTTPException(
            status_code=400,
            detail="No relevant content found. Try uploading more documents or rephrasing your question.",
        )

    # Generate grounded answer
    response = await generate_answer(
        session_id=request.session_id,
        query=request.query,
        retrieved_chunks=chunks,
    )

    return response


@router.get(
    "/chat/sessions/{session_id}/history",
    response_model=ConversationHistory,
    summary="Get conversation history for a session",
)
async def get_history(session_id: str) -> ConversationHistory:
    """Return the full conversation history for the given session."""
    return get_session_history(session_id)


@router.delete(
    "/chat/sessions/{session_id}",
    summary="Clear session memory",
)
async def delete_session(session_id: str) -> dict:
    """Wipe conversation memory for a session."""
    existed = clear_session(session_id)
    if not existed:
        raise HTTPException(status_code=404, detail="Session not found.")
    return {"status": "cleared", "session_id": session_id}


@router.get("/system/stats", response_model=SystemStats, summary="Get live system stats")
async def system_stats() -> SystemStats:
    """Return current CPU and RAM utilisation."""
    ram = psutil.virtual_memory()
    return SystemStats(
        cpu_percent=psutil.cpu_percent(interval=0.1),
        ram_used_mb=round(ram.used / (1024 ** 2), 1),
        ram_total_mb=round(ram.total / (1024 ** 2), 1),
        active_sessions=get_active_session_count(),
    )
