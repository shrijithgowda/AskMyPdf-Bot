# PDF RAG Chatbot — AI Coding Assistant Prompt

> **Stack:** Python (FastAPI) · LangChain · Google Gemini · FAISS · React (Vite + TailwindCSS)  
> **Use this prompt** with Claude Code, Cursor, GitHub Copilot Chat, or any AI coding assistant.  
> Paste the relevant section when starting each phase.

---

## MASTER CONTEXT (paste this at the start of every session)

```
You are helping me build a production-quality PDF RAG (Retrieval-Augmented Generation) chatbot.

STACK:
- Backend: Python 3.11, FastAPI, LangChain, Google Gemini 1.5 Flash (free tier), FAISS (local vector DB), PyMuPDF (fitz) for PDF parsing
- Frontend: React 18, Vite, TailwindCSS 3, shadcn/ui components, React Query (TanStack)
- Embeddings: sentence-transformers (BAAI/bge-small-en-v1.5)
- Memory: LangChain ConversationBufferMemory
- Deployment target: local dev first, then Docker

PROJECT STRUCTURE:
pdf-rag-chatbot/
├── backend/
│   ├── main.py               # FastAPI app entry point
│   ├── routers/
│   │   ├── upload.py         # PDF upload & ingestion endpoints
│   │   └── chat.py           # Chat & query endpoints
│   ├── services/
│   │   ├── ingestion.py      # PDF parsing, chunking, embedding, FAISS indexing
│   │   ├── retrieval.py      # Hybrid BM25 + FAISS retrieval
│   │   └── generation.py     # LangChain + Gemini answer generation
│   ├── models/
│   │   └── schemas.py        # Pydantic request/response models
│   ├── storage/
│   │   ├── faiss_index/      # Persisted FAISS index files
│   │   └── uploads/          # Uploaded PDF files
│   ├── config.py             # Settings (env vars, model names, chunk sizes)
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── ChatWindow.jsx
│   │   │   ├── MessageBubble.jsx
│   │   │   ├── SourceCitation.jsx
│   │   │   ├── PDFUploader.jsx
│   │   │   ├── DocumentList.jsx
│   │   │   └── SystemMonitor.jsx
│   │   ├── pages/
│   │   │   └── App.jsx
│   │   ├── hooks/
│   │   │   ├── useChat.js
│   │   │   └── useDocuments.js
│   │   ├── api/
│   │   │   └── client.js     # Axios API client
│   │   └── main.jsx
│   ├── index.html
│   ├── vite.config.js
│   └── tailwind.config.js
├── docker-compose.yml
└── .env.example

CORE RULES YOU MUST FOLLOW:
1. Every answer must include source citations: {document_name, page_number, chunk_excerpt}
2. If the answer is not in the documents, respond: "I could not find this information in the uploaded documents."
3. Never hallucinate — ground all answers strictly in retrieved chunks
4. Maintain conversation history (last 10 turns) per session
5. Support multiple PDFs simultaneously in one vector store
6. All API responses must use the Pydantic schemas defined in schemas.py
7. CORS must be configured for localhost:5173 (Vite dev server)
```

---

## PHASE 1 PROMPT — Backend Scaffold + PDF Ingestion

```
Using the master context above, build Phase 1 of the PDF RAG Chatbot.

TASK: Create the complete backend ingestion pipeline.

1. `backend/config.py`
   - Load from .env: GEMINI_API_KEY, CHUNK_SIZE (default 512), CHUNK_OVERLAP (default 50), MAX_RETRIEVAL_DOCS (default 5), EMBEDDING_MODEL (default "BAAI/bge-small-en-v1.5")
   - Use pydantic-settings BaseSettings

2. `backend/models/schemas.py`
   Define these Pydantic models:
   - UploadResponse: { file_id: str, filename: str, total_pages: int, total_chunks: int, status: str }
   - DocumentInfo: { file_id: str, filename: str, total_pages: int, uploaded_at: datetime }
   - ChatRequest: { session_id: str, query: str, document_ids: list[str] | None }
   - Citation: { document_name: str, page_number: int, excerpt: str }
   - ChatResponse: { answer: str, citations: list[Citation], session_id: str, latency_ms: float }
   - SystemStats: { cpu_percent: float, ram_used_mb: float, ram_total_mb: float, active_sessions: int }

3. `backend/services/ingestion.py`
   - parse_pdf(file_path): Use PyMuPDF (fitz) to extract text page by page, preserving page numbers
   - chunk_document(pages): Use LangChain RecursiveCharacterTextSplitter with chunk_size and chunk_overlap from config. Tag each chunk metadata: {source: filename, page: int, file_id: str}
   - embed_and_store(chunks, file_id): Use HuggingFaceEmbeddings with BAAI/bge-small-en-v1.5. Store in a persistent FAISS index at storage/faiss_index/. If index exists, merge (add_texts) rather than overwrite.
   - get_document_registry(): Return list of all ingested DocumentInfo from a JSON registry file (storage/document_registry.json)

4. `backend/routers/upload.py`
   - POST /upload: Accept multipart PDF file. Validate it's a PDF. Save to storage/uploads/{file_id}_{filename}. Run ingestion pipeline. Return UploadResponse.
   - GET /documents: Return list of DocumentInfo from registry
   - DELETE /documents/{file_id}: Remove from FAISS index and registry

5. `backend/main.py`
   - FastAPI app with CORS for localhost:5173
   - Include upload router
   - GET /health endpoint
   - On startup: load existing FAISS index if present

Write complete, runnable code. Include all imports. Add docstrings. Handle exceptions with proper HTTP status codes.
```

---

## PHASE 2 PROMPT — Retrieval + Generation (RAG Core)

```
Using the master context, build Phase 2: the retrieval and generation pipeline.

1. `backend/services/retrieval.py`
   Implement hybrid retrieval (FAISS semantic + BM25 keyword):
   - load_faiss_index(): Load persisted FAISS index
   - faiss_search(query, file_ids, k=5): Semantic search. If file_ids provided, filter results to only those document IDs.
   - bm25_search(query, file_ids, k=5): Keyword search over stored raw chunks (pickle the raw texts alongside FAISS).
   - hybrid_retrieve(query, file_ids, k=5): Merge and deduplicate results from both FAISS and BM25 using Reciprocal Rank Fusion (RRF). Return top-k chunks with metadata.

2. `backend/services/generation.py`
   - Initialize Google Gemini via LangChain: ChatGoogleGenerativeAI(model="gemini-1.5-flash")
   - Session memory store: dict[session_id -> ConversationBufferMemory] (max 10 turns)
   - SYSTEM_PROMPT: 
     "You are a precise document assistant. Answer ONLY using the provided context chunks.
      If the answer is not in the context, say: 'I could not find this information in the uploaded documents.'
      Always cite which document and page number your answer comes from.
      Be concise and professional."
   - generate_answer(session_id, query, retrieved_chunks) -> ChatResponse:
     * Build context string from chunks (include document name + page in each chunk header)
     * Build LangChain prompt with system prompt + context + conversation history + user query
     * Call Gemini, parse response
     * Extract citations from retrieved_chunks metadata
     * Return ChatResponse with answer, citations, latency

3. `backend/routers/chat.py`
   - POST /chat: Accept ChatRequest. Run hybrid_retrieve then generate_answer. Return ChatResponse.
   - GET /chat/sessions/{session_id}/history: Return conversation history for a session
   - DELETE /chat/sessions/{session_id}: Clear session memory
   - GET /system/stats: Return SystemStats (use psutil for CPU/RAM)

Add error handling: if FAISS index is empty (no documents uploaded), return 400 with message "Please upload at least one PDF before asking questions."
```

---

## PHASE 3 PROMPT — React Frontend (Full UI/UX)

```
Using the master context, build the complete React frontend.

DESIGN SYSTEM:
- Color palette: 
  * Primary: Indigo-600 (#4F46E5) — buttons, active states
  * Background: Slate-950 (#020617) — main app bg (dark theme)
  * Surface: Slate-900 (#0F172A) — cards, panels
  * Border: Slate-700 (#334155)
  * Text primary: Slate-50
  * Text secondary: Slate-400
  * Accent green: Emerald-400 (for citations, success states)
  * Accent red: Rose-400 (errors)
- Font: Inter (import from Google Fonts)
- Rounded corners: rounded-xl for cards, rounded-2xl for chat bubbles
- Subtle shadows: shadow-lg with indigo tint on hover
- Smooth transitions: transition-all duration-200

LAYOUT: Two-column (sidebar + main), responsive. On mobile: bottom sheet for sidebar.

1. `frontend/src/api/client.js`
   - Axios instance with baseURL from VITE_API_URL env var (default http://localhost:8000)
   - uploadPDF(file, onProgress): POST /upload with FormData, track upload progress
   - getDocuments(): GET /documents
   - deleteDocument(fileId): DELETE /documents/{fileId}
   - sendMessage(sessionId, query, documentIds): POST /chat
   - getChatHistory(sessionId): GET /chat/sessions/{sessionId}/history
   - getSystemStats(): GET /system/stats
   - clearSession(sessionId): DELETE /chat/sessions/{sessionId}

2. `frontend/src/components/PDFUploader.jsx`
   - Drag-and-drop zone (react-dropzone) + click to browse
   - Only accept .pdf files, max 50MB
   - Show upload progress bar (animated, indigo)
   - After upload: show success toast with "X pages, Y chunks indexed"
   - Show error if non-PDF or too large
   - Styling: dashed border, indigo on hover/drag-over, animated upload icon

3. `frontend/src/components/DocumentList.jsx`
   - List of uploaded PDFs with filename, page count, upload date
   - Each document has a checkbox to include/exclude from current query scope
   - Delete button (trash icon) with confirmation popover
   - "Query all documents" toggle at top
   - Empty state: illustrated placeholder "No documents yet — upload a PDF to get started"

4. `frontend/src/components/MessageBubble.jsx`
   User message:
   - Right-aligned, indigo-600 background, white text, rounded-2xl
   - Show timestamp on hover
   
   AI message:
   - Left-aligned, slate-800 background, slate-50 text
   - Show a small "Ask PDF Bot" label + bot icon above
   - Render markdown (use react-markdown with remark-gfm)
   - Show animated typing indicator (3 bouncing dots) while streaming
   - Below the answer: collapsible "Sources" section

5. `frontend/src/components/SourceCitation.jsx`
   - Collapsible accordion per citation
   - Header: "📄 {document_name} — Page {page_number}"
   - Expanded body: quoted excerpt in a code-block-style box (slate-800, left border in emerald-400)
   - Multiple citations numbered [1], [2], etc.
   - Hover: subtle emerald glow

6. `frontend/src/components/ChatWindow.jsx`
   - Scrollable message list (auto-scroll to bottom on new message)
   - Input bar at bottom: text input + send button (disabled while loading)
   - "Clear conversation" button in top right
   - Empty state: centered welcome card with 3 example questions as clickable chips
   - Keyboard: Enter to send, Shift+Enter for newline
   - Show token/latency info below each AI response in small muted text: "Answered in 1.2s"

7. `frontend/src/components/SystemMonitor.jsx`
   - Compact strip at bottom of sidebar
   - CPU % bar, RAM usage bar (animated progress bars)
   - Polls /system/stats every 5 seconds
   - Color: green → yellow → red based on usage thresholds

8. `frontend/src/pages/App.jsx`
   Two-panel layout:
   LEFT SIDEBAR (w-80, dark surface):
   - App logo + name "AskMyPDF" at top (indigo gradient text)
   - PDFUploader component
   - DocumentList component
   - SystemMonitor pinned at bottom
   
   MAIN AREA:
   - Top bar: "Chatting with: [document chips]" + session ID + clear session button
   - ChatWindow fills remaining height
   - Subtle grid/dot pattern on background for depth

9. `frontend/src/hooks/useChat.js`
   - sessionId: generate UUID on mount, persist in sessionStorage
   - messages state: array of {role, content, citations, latency, timestamp}
   - sendMessage(query): call API, optimistically add user message, then add AI response
   - isLoading, error states
   - clearChat(): call DELETE session endpoint, reset messages

10. `frontend/src/hooks/useDocuments.js`
    - documents state from GET /documents (React Query, refetch on upload)
    - selectedDocumentIds: set of checked document IDs
    - toggleDocument(id), selectAll, deselectAll

Write complete JSX with Tailwind classes. Make it visually polished — this is a portfolio project.
```

---

## PHASE 4 PROMPT — Docker + Environment Setup

```
Using the master context, create the Docker and environment configuration.

1. `backend/requirements.txt`
   Include exact versions for:
   fastapi, uvicorn[standard], python-multipart, pydantic-settings,
   langchain, langchain-google-genai, langchain-community, langchain-huggingface,
   google-generativeai, sentence-transformers, faiss-cpu, pymupdf,
   rank_bm25, psutil, python-dotenv, httpx

2. `backend/Dockerfile`
   - Base: python:3.11-slim
   - Install system deps for PyMuPDF (libmupdf-dev equivalent)
   - Copy requirements, pip install
   - Expose 8000
   - CMD: uvicorn main:app --host 0.0.0.0 --port 8000

3. `frontend/Dockerfile`
   - Build stage: node:20-alpine, npm install, npm run build
   - Serve stage: nginx:alpine serving the dist/ folder
   - Expose 80

4. `docker-compose.yml`
   - backend service: build ./backend, port 8000:8000, volume for storage/, env_file .env
   - frontend service: build ./frontend, port 3000:80, depends_on backend
   - Network: bridge

5. `.env.example`
   GEMINI_API_KEY=your_key_here
   CHUNK_SIZE=512
   CHUNK_OVERLAP=50
   MAX_RETRIEVAL_DOCS=5
   EMBEDDING_MODEL=BAAI/bge-small-en-v1.5

6. `README.md`
   - Quick start (3 commands to run locally)
   - Architecture diagram (ASCII)
   - API endpoints table
   - Environment variables table
   - Known limitations
```

---

## DEBUGGING PROMPTS (use when things break)

### Fix CORS errors
```
I'm getting CORS errors from my React frontend (localhost:5173) to FastAPI (localhost:8000).
Show me the exact FastAPI CORS middleware configuration that allows all methods and headers from localhost:5173 and localhost:3000.
```

### Fix FAISS persistence
```
My FAISS index resets every time I restart the FastAPI server. 
Using faiss-cpu and LangChain FAISS wrapper, show me how to:
1. Save the index to disk after every upload (save_local)
2. Load it on server startup (load_local with allow_dangerous_deserialization=True)
3. Merge new documents into an existing index without overwriting old ones
```

### Fix Gemini context length
```
I'm hitting Gemini's context window limit when I pass too many chunks.
Show me how to limit the total context to ~3000 tokens by:
1. Truncating each chunk's excerpt to 300 characters
2. Capping retrieved chunks at 5
3. Using tiktoken to count tokens before sending
```

### Fix React scroll behavior
```
My chat window doesn't scroll to the bottom when new messages arrive.
Using React useRef and useEffect, show me the correct implementation that smoothly scrolls to the latest message whenever the messages array updates.
```
