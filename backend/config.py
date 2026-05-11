"""
Application configuration using pydantic-settings.
Loads settings from environment variables / .env file.
"""

from pydantic_settings import BaseSettings
from pydantic import Field
from functools import lru_cache


class Settings(BaseSettings):
    """Central settings object — all config lives here."""

    # Google Gemini
    gemini_api_key: str = Field(..., env="GEMINI_API_KEY")

    # Chunking parameters
    chunk_size: int = Field(default=512, env="CHUNK_SIZE")
    chunk_overlap: int = Field(default=50, env="CHUNK_OVERLAP")

    # Retrieval
    max_retrieval_docs: int = Field(default=5, env="MAX_RETRIEVAL_DOCS")

    # Embedding model
    embedding_model: str = Field(
        default="BAAI/bge-small-en-v1.5", env="EMBEDDING_MODEL"
    )

    # Storage paths (relative to backend/)
    faiss_index_path: str = "storage/faiss_index"
    uploads_path: str = "storage/uploads"
    document_registry_path: str = "storage/document_registry.json"

    # Raw chunks pickle path (for BM25)
    raw_chunks_path: str = "storage/raw_chunks.pkl"

    class Config:
        # Support .env in either the backend/ dir OR the project root (one level up)
        env_file = (".env", "../.env")
        env_file_encoding = "utf-8"
        extra = "ignore"


@lru_cache()
def get_settings() -> Settings:
    """Return cached settings instance."""
    return Settings()
