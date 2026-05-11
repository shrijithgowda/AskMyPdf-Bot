"""
LLM generation service: Gemini 1.5 Flash via LangChain with
per-session ConversationBufferMemory (max 10 turns).
"""

from __future__ import annotations

import time
from datetime import datetime, timezone
from typing import Any

from langchain.memory import ConversationBufferMemory
from langchain_google_genai import ChatGoogleGenerativeAI
from langchain.schema import HumanMessage, SystemMessage

from config import get_settings
from models.schemas import ChatResponse, Citation, ConversationHistory, ConversationTurn

settings = get_settings()

# ---------------------------------------------------------------------------
# System prompt
# ---------------------------------------------------------------------------

SYSTEM_PROMPT = """You are a precise document assistant. Answer ONLY using the provided context chunks.
If the answer is not in the context, say: 'I could not find this information in the uploaded documents.'
Always cite which document and page number your answer comes from.
Be concise and professional. Use markdown formatting for clarity (bullet points, bold key terms).
Do NOT make up information or draw on general knowledge outside the provided context."""

# ---------------------------------------------------------------------------
# Per-session state
# ---------------------------------------------------------------------------

# session_id → ConversationBufferMemory
_session_memories: dict[str, ConversationBufferMemory] = {}

# session_id → list of ConversationTurn (for history endpoint)
_session_history: dict[str, list[ConversationTurn]] = {}

MAX_TURNS = 10


def _get_memory(session_id: str) -> ConversationBufferMemory:
    """Return or create ConversationBufferMemory for a session."""
    if session_id not in _session_memories:
        _session_memories[session_id] = ConversationBufferMemory(
            return_messages=True,
            memory_key="history",
            human_prefix="Human",
            ai_prefix="Assistant",
        )
    return _session_memories[session_id]


def _trim_memory(session_id: str) -> None:
    """Trim session memory to MAX_TURNS most recent turns."""
    memory = _session_memories.get(session_id)
    if memory is None:
        return
    msgs = memory.chat_memory.messages
    if len(msgs) > MAX_TURNS * 2:  # each turn = 2 messages
        memory.chat_memory.messages = msgs[-(MAX_TURNS * 2):]


# ---------------------------------------------------------------------------
# Gemini LLM singleton
# ---------------------------------------------------------------------------

_llm: ChatGoogleGenerativeAI | None = None


def _get_llm() -> ChatGoogleGenerativeAI:
    global _llm
    if _llm is None:
        _llm = ChatGoogleGenerativeAI(
            model="gemini-flash-latest",
            google_api_key=settings.gemini_api_key,
            temperature=0.2,
            max_output_tokens=1024,
        )
    return _llm


# ---------------------------------------------------------------------------
# Context builder
# ---------------------------------------------------------------------------


def _build_context(chunks: list[dict[str, Any]]) -> str:
    """Format retrieved chunks into a structured context string."""
    parts = []
    for i, chunk in enumerate(chunks, start=1):
        meta = chunk["metadata"]
        source = meta.get("source", "unknown")
        page = meta.get("page", "?")
        excerpt = chunk["text"][:300]  # cap at 300 chars to stay within context
        parts.append(f"[{i}] Source: {source} | Page: {page}\n{excerpt}")
    return "\n\n---\n\n".join(parts)


# ---------------------------------------------------------------------------
# Main generation function
# ---------------------------------------------------------------------------


async def generate_answer(
    session_id: str,
    query: str,
    retrieved_chunks: list[dict[str, Any]],
) -> ChatResponse:
    """
    Generate a grounded answer using Gemini with conversation memory.

    Args:
        session_id: Unique session identifier
        query: User's question
        retrieved_chunks: Top-k chunks from hybrid retrieval

    Returns:
        ChatResponse with answer, citations, session_id, latency_ms
    """
    start_time = time.perf_counter()

    llm = _get_llm()
    memory = _get_memory(session_id)

    # Build context
    context = _build_context(retrieved_chunks)

    # Build conversation history string
    history_msgs = memory.chat_memory.messages
    history_str = ""
    for msg in history_msgs:
        prefix = "Human" if msg.type == "human" else "Assistant"
        history_str += f"{prefix}: {msg.content}\n"

    # Compose full prompt
    full_prompt = f"""{SYSTEM_PROMPT}

CONTEXT CHUNKS:
{context}

CONVERSATION HISTORY:
{history_str}
Human: {query}
Assistant:"""

    # Call Gemini
    response = await llm.ainvoke([HumanMessage(content=full_prompt)])
    answer_text: str = response.content

    # Save to memory
    memory.chat_memory.add_user_message(query)
    memory.chat_memory.add_ai_message(answer_text)
    _trim_memory(session_id)

    # Save to history log
    now = datetime.now(tz=timezone.utc)
    if session_id not in _session_history:
        _session_history[session_id] = []
    _session_history[session_id].append(
        ConversationTurn(role="human", content=query, timestamp=now)
    )
    _session_history[session_id].append(
        ConversationTurn(role="ai", content=answer_text, timestamp=now)
    )

    # Build citations
    seen_citations: set[tuple] = set()
    citations: list[Citation] = []
    for chunk in retrieved_chunks:
        meta = chunk["metadata"]
        key = (meta.get("source", ""), meta.get("page", 0))
        if key not in seen_citations:
            seen_citations.add(key)
            citations.append(
                Citation(
                    document_name=meta.get("source", "unknown"),
                    page_number=meta.get("page", 0),
                    excerpt=chunk["text"][:200],
                )
            )

    latency_ms = (time.perf_counter() - start_time) * 1000

    return ChatResponse(
        answer=answer_text,
        citations=citations,
        session_id=session_id,
        latency_ms=round(latency_ms, 2),
    )


# ---------------------------------------------------------------------------
# Session management helpers
# ---------------------------------------------------------------------------


def get_session_history(session_id: str) -> ConversationHistory:
    """Return the full conversation history for a session."""
    turns = _session_history.get(session_id, [])
    return ConversationHistory(session_id=session_id, turns=turns)


def clear_session(session_id: str) -> bool:
    """Clear memory and history for a session. Returns True if it existed."""
    existed = session_id in _session_memories or session_id in _session_history
    _session_memories.pop(session_id, None)
    _session_history.pop(session_id, None)
    return existed


def get_active_session_count() -> int:
    """Return the number of active sessions."""
    return len(_session_memories)
