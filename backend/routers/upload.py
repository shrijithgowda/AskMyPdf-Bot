"""
Upload router: PDF upload & ingestion endpoints.
"""

from __future__ import annotations

import os
import uuid
from datetime import datetime, timezone
from pathlib import Path

from fastapi import APIRouter, File, HTTPException, UploadFile
from starlette.concurrency import run_in_threadpool

from config import get_settings
from models.schemas import DocumentInfo, UploadResponse
from services.ingestion import (
    chunk_document,
    deregister_document,
    embed_and_store,
    get_document_registry,
    parse_pdf,
    register_document,
    remove_document_from_index,
)

router = APIRouter(tags=["Documents"])
settings = get_settings()

MAX_FILE_SIZE_MB = 50
MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024


@router.post("/upload", response_model=UploadResponse, summary="Upload and ingest a PDF")
async def upload_pdf(file: UploadFile = File(...)) -> UploadResponse:
    """
    Accept a multipart PDF upload, run the ingestion pipeline, and
    return metadata about the indexed document.
    """
    # Validate content type
    if file.content_type not in ("application/pdf", "application/octet-stream"):
        # Also accept by filename extension
        if not (file.filename or "").lower().endswith(".pdf"):
            raise HTTPException(
                status_code=400,
                detail="Only PDF files are accepted.",
            )

    # Read bytes and check size
    content = await file.read()
    if len(content) > MAX_FILE_SIZE_BYTES:
        raise HTTPException(
            status_code=413,
            detail=f"File exceeds maximum size of {MAX_FILE_SIZE_MB} MB.",
        )

    # Generate unique ID
    file_id = str(uuid.uuid4())
    safe_filename = Path(file.filename or "upload.pdf").name
    dest_path = Path(settings.uploads_path) / f"{file_id}_{safe_filename}"

    # Ensure upload directory exists
    dest_path.parent.mkdir(parents=True, exist_ok=True)

    # Save file
    with open(dest_path, "wb") as f:
        f.write(content)

    # Ingestion pipeline
    try:
        # Run heavy sync tasks in thread pool to avoid blocking the event loop
        pages = await run_in_threadpool(parse_pdf, str(dest_path))
        if not pages:
            raise HTTPException(
                status_code=422,
                detail="PDF appears to be empty or contains no extractable text.",
            )

        chunks = chunk_document(pages, file_id=file_id, filename=safe_filename)
        await run_in_threadpool(embed_and_store, chunks, file_id=file_id)

        doc_info = DocumentInfo(
            file_id=file_id,
            filename=safe_filename,
            total_pages=len(pages),
            uploaded_at=datetime.now(tz=timezone.utc),
        )
        register_document(doc_info)

    except HTTPException:
        raise
    except Exception as exc:
        # Cleanup uploaded file on ingestion failure
        if dest_path.exists():
            os.remove(dest_path)
        raise HTTPException(
            status_code=500,
            detail=f"Ingestion failed: {exc}",
        ) from exc

    return UploadResponse(
        file_id=file_id,
        filename=safe_filename,
        total_pages=len(pages),
        total_chunks=len(chunks),
        status="indexed",
    )


@router.get("/documents", response_model=list[DocumentInfo], summary="List all ingested PDFs")
async def list_documents() -> list[DocumentInfo]:
    """Return metadata for all currently ingested documents."""
    return get_document_registry()


@router.delete(
    "/documents/{file_id}",
    summary="Delete a document from the index",
)
async def delete_document(file_id: str) -> dict:
    """Remove a document from FAISS index, raw chunks, and registry."""
    found = deregister_document(file_id)
    if not found:
        raise HTTPException(status_code=404, detail="Document not found.")

    remove_document_from_index(file_id)

    # Remove uploaded file if still present
    uploads_dir = Path(settings.uploads_path)
    for f in uploads_dir.glob(f"{file_id}_*"):
        f.unlink(missing_ok=True)

    return {"status": "deleted", "file_id": file_id}
