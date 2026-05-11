"""
FastAPI application entry point for the PDF RAG Chatbot.
"""

from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from routers import upload as upload_router
from routers import chat as chat_router
from services.ingestion import load_faiss_index_from_disk


# ---------------------------------------------------------------------------
# Lifespan: load persisted FAISS index on startup
# ---------------------------------------------------------------------------


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Load the FAISS index from disk when the server starts."""
    print("[startup] Loading FAISS index from disk…")
    try:
        load_faiss_index_from_disk()
        print("[startup] FAISS index loaded ✓")
    except Exception as exc:
        print(f"[startup] No existing FAISS index found ({exc}). Starting fresh.")
    yield
    print("[shutdown] Bye!")


# ---------------------------------------------------------------------------
# App definition
# ---------------------------------------------------------------------------

app = FastAPI(
    title="AskMyPDF — PDF RAG Chatbot API",
    description="Upload PDFs and ask questions grounded in their content using Gemini 1.5 Flash.",
    version="1.0.0",
    lifespan=lifespan,
)

# CORS — allow Vite dev server and Docker frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",   # Vite dev server
        "http://localhost:5174",   # Alternative Vite port
        "http://localhost:3000",   # Docker nginx
        "http://127.0.0.1:5173",
        "http://127.0.0.1:5174",
        "http://127.0.0.1:3000",
        "http://localhost:8001",
        "http://127.0.0.1:8001",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---------------------------------------------------------------------------
# Routers
# ---------------------------------------------------------------------------

app.include_router(upload_router.router)
app.include_router(chat_router.router)

# ---------------------------------------------------------------------------
# Health check
# ---------------------------------------------------------------------------


@app.get("/health", tags=["Health"])
async def health() -> dict:
    """Simple health check."""
    return {"status": "ok", "service": "AskMyPDF API"}
