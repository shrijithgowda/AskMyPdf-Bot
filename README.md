# AskMyPDF — AI-Powered PDF RAG Chatbot

AskMyPDF is a production-grade RAG (Retrieval-Augmented Generation) application that allows users to upload PDF documents and have grounded, context-aware conversations with them. It uses a high-performance hybrid retrieval system and Google's Gemini 2.0/Flash models for precise answering.

---

## 🌟 Key Features

- **Hybrid Retrieval Engine**: Combines FAISS semantic search (vector-based) with BM25 keyword search for maximum accuracy.
- **Intelligent RAG Pipeline**: Powered by LangChain and Google Gemini, ensuring every answer is strictly grounded in your documents with source citations.
- **Concurrent Processing**: Backend tasks are offloaded to thread pools, keeping the UI responsive even during heavy PDF ingestion.
- **Advanced UI/UX**: A premium dark-themed interface with glassmorphism, real-time system monitoring, and animated message bubbles.
- **Source Transparency**: Every AI response includes collapsible citations showing the exact page and excerpt used.
- **Multimodal Monitoring**: Live CPU and RAM usage tracking directly in the sidebar.

---

## 🛠 Tech Stack

### Backend (Python 3.11)
- **FastAPI**: High-performance web framework.
- **LangChain**: Orchestration for retrieval and generation.
- **Google Gemini**: LLM for grounded answer generation.
- **FAISS**: Local vector database for semantic indexing.
- **PyMuPDF (fitz)**: High-speed PDF parsing and text extraction.
- **Rank-BM25**: Keyword-based ranking algorithm.

### Frontend (React 18)
- **Vite**: Ultra-fast build tool and dev server.
- **Tailwind CSS 3**: Custom dark-mode design system.
- **TanStack Query (React Query)**: State management for API data.
- **Lucide React**: Beautiful, consistent iconography.
- **React Dropzone**: Seamless drag-and-drop file uploads.

---

## 🚀 Getting Started

### 1. Environment Setup
Clone the repository and create your `.env` file in the project root:
```bash
cp .env.example .env
```
Add your **GEMINI_API_KEY** from [Google AI Studio](https://makersuite.google.com/app/apikey).

### 2. Run Locally (Windows/macOS/Linux)

**Backend:**
```powershell
cd backend
pip install -r requirements.txt
uvicorn main:app --reload --port 8001
```

**Frontend:**
```bash
cd frontend
npm install
npm run dev
```
Open [http://localhost:5173](http://localhost:5173) in your browser.

### 3. Run with Docker
```bash
docker-compose up --build
```

---

## 🏗 Architecture Detail

### The Ingestion Pipeline
1. **Extraction**: `PyMuPDF` reads the PDF page-by-page.
2. **Chunking**: `RecursiveCharacterTextSplitter` breaks text into 512-character chunks with a 50-character overlap.
3. **Indexing**: Chunks are embedded using `BAAI/bge-small-en-v1.5` and stored in a persistent `FAISS` index.
4. **Keyword Store**: Raw chunks are pickled for the BM25 keyword search engine.

### The Hybrid Retrieval Flow
When you ask a question:
1. **Semantic Search**: FAISS finds the top-K chunks with similar meanings.
2. **Keyword Search**: BM25 finds the top-K chunks with exact word matches.
3. **Fusion**: Both results are merged using **Reciprocal Rank Fusion (RRF)** to give you the most relevant context possible.

---

## 🔌 API Reference

| Endpoint | Method | Description |
|:---|:---:|:---|
| `/upload` | `POST` | Upload a PDF and trigger ingestion. |
| `/documents` | `GET` | List all indexed document metadata. |
| `/documents/{id}` | `DELETE` | Remove a document from the index. |
| `/chat` | `POST` | Query the RAG pipeline with a question. |
| `/chat/sessions/{id}`| `DELETE` | Clear conversation history for a session. |
| `/system/stats` | `GET` | Real-time CPU, RAM, and session metrics. |

---

## 🔧 Troubleshooting & Notes

- **Port 8001**: The backend runs on `8001` by default to avoid common conflicts with other services on `8000`.
- **First-run Delay**: On the very first upload, the backend downloads the ~130MB embedding model. This only happens once.
- **CORS**: Configured to allow origins from `localhost:5173` and `5174`.
- **Windows Support**: Uses `pymupdf>=1.24.0` to ensure DLL compatibility on Windows systems.

---

## 📂 Project Structure

```text
pdf-rag-chatbot/
├── backend/
│   ├── main.py            # FastAPI Entry Point
│   ├── routers/           # API Endpoint Handlers
│   ├── services/          # RAG, Ingestion, & Retrieval Logic
│   ├── models/            # Pydantic Schemas
│   └── storage/           # Persistent DB & Uploads
├── frontend/
│   ├── src/
│   │   ├── components/    # UI Components
│   │   ├── hooks/         # Custom React Hooks (useChat, useDocuments)
│   │   └── api/           # Axios Client
│   └── tailwind.config.js # Design Tokens
└── docker-compose.yml     # Container Orchestration
```
