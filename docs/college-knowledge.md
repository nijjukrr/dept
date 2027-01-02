# College Knowledge Assistant

See [advanced retrieval, local model setup and tests](knowledge-retrieval.md) and [third-party notices](knowledge-third-party-notices.md) for the current feature branch. The initial implementation and its original benchmark are documented below.

The authenticated portal route is **/knowledge**. Use **Knowledge assistant** in the sidebar. Student demo accounts have no college credentials, so the private API denies them. Production changes, including the database migration, are outside this local change.

## Local setup and use

1. Use a local or staging copy of the INCEPTRON database with its existing users, students and faculty. Apply [018_knowledge.sql](../backend/db/migrations/018_knowledge.sql) once using the local schema owner, followed by [019_knowledge_retrieval.sql](../backend/db/migrations/019_knowledge_retrieval.sql). The migration adds a private PostgreSQL schema and does not replace existing tables. Keep anonymous and authenticated PostgREST roles outside this schema. Use the same user database as the portal.
2. Set **KNOWLEDGE_DATABASE_URL** only in the Express environment. Use a restricted PostgreSQL connection with usage on knowledge, CRUD on its tables and read access to the required public user and faculty fields. Never ship this value in Vite. Configure existing portal authentication as usual. **KNOWLEDGE_EMBED** defaults to all-minilm. Other allowed local models are all-minilm:33m and embeddinggemma. Rebuild indexes after changing the model. A mismatched index falls back to lexical matching.
3. Run Ollama locally on 127.0.0.1 port 11434 with remote forwarding disabled. Install the models using `ollama pull all-minilm` and `ollama pull qwen3-vl:2b`. Alternatively run `docker compose -f backend/knowledge/compose.yaml up -d` and run those pull commands inside the ollama service. The optional container supplies inference only. Run INCEPTRON on the host using `npm run dev`. Use a persistent Express server that can reach the selected database and loopback model. A hosted browser cannot reach a laptop's Ollama through a remote backend.
4. A faculty member opens **Upload**, enters the subject, semester, year, unit, title, type and audience, then uploads a PDF, JPEG, PNG, DOCX, HTML, Markdown or TXT file. PDF text extraction and English OCR run locally in the browser. The four additional text formats use the local Python worker. Check the source before publishing the draft. The Processing view shows queued, processing, ready and failed jobs. Use **Rebuild index** for interrupted jobs. Replacement retains older bytes privately and creates a draft. Restore returns an archive to draft. Permanent removal requires archiving first.
5. A student selects a subject or source, asks or searches, then expands references to see the exact excerpt and page. The original opens in the browser with a PDF page fragment. Follow-up resolution uses up to eight permitted turns within the current subject. History and saved answers are personal. Faculty see aggregated student question text, report counts and frequency, without names. Avoid personal information. HOD and administrators configure models and retrieval per department and can restore earlier configurations.

## Provenance and implementation map

Inspected the [LocalGPT revision](https://github.com/PromtEngineer/localGPT/tree/34f3107f56a88203859092312231b945a711c619) using its tracked-file inventory and targeted source review, including README, Documentation system overview, architecture, design rationale, indexing, retrieval, installation, API, prompt and Docker guides, run_system.py, create_index_script.py, Dockerfiles, compose, requirements, UI and evaluation tooling. The upstream [MIT notice](../backend/knowledge/LocalGPT-LICENSE) is retained. The checkout has no separate NOTICE or Apache license file. These are architectural adaptations. No upstream Python service, user database, model weights or third-party package sources are redistributed. Existing portal dependencies retain their own license obligations. The five Project 2 reference descriptions supplied by the user guided the checks. There were no original image files to inspect.

| LocalGPT source and role | Portal implementation and dependencies | Access boundary and checks |
|---|---|---|
| backend/server.py, backend/database.py and src/lib/api.ts provide gateway, persistence and client calls | backend/server.js mounts backend/routes/knowledge.js using Express, pg and the existing authentication middleware. The migration stores documents, versions, jobs, chunks, sessions, messages, sources, bookmarks, feedback, settings and evaluations. | Private schema, JWT user lookup, scoped SQL and ownership checks. backend/tests/knowledge.js runs against disposable PostgreSQL with fictional JWTs and simulated identity rows. |
| rag_system/ingestion/document_converter.py and chunking.py handle OCR and parsing | frontend/src/pages/readPages.js adapts the portal PDF.js and Tesseract pipeline for multiple pages. backend/knowledge/rag.js uses heading-aware page chunks. | Faculty only. Type signatures, size and text bounds. Browser PDF and image checks. |
| rag_system/indexing/embedders.py, pipelines/indexing_pipeline.py, retrieval/retrievers.py and retrieval/filters.py cover indexing, LanceDB and hybrid retrieval | PostgreSQL real arrays, text vectors, local Ollama embeddings, cosine-equivalent dot product on unit vectors and reciprocal rank fusion. Metadata is joined through document ID and version. | Department and role filters run before ranking. Cross-department, draft, private, faculty, archive, replacement and rebuild checks. |
| rag_system/pipelines/retrieval_pipeline.py, rerankers/reranker.py, backend/ollama_client.py and agent/loop.py cover context selection, scoring and inference | rag.js combines lexical coverage and vector similarity in a lightweight reranker. Local Qwen proposes verbatim evidence from five or fewer passages. Only validated excerpts are returned. No tool execution. | Recheck source visibility before persistence, check for suspect instruction lines and abstain on insufficient coverage. Fixed questions and an instruction-filter regression. |
| src/components/ui/session-chat.tsx and chat-input.tsx cover chat and source presentation | frontend/src/App.jsx, components/Navbar.jsx, pages/Knowledge.jsx and pages/knowledge.css use React, Lucide and the existing theme. Fetch streams verified answer chunks as NDJSON. | History and citation checks on every read. The browser test includes saving an answer and revisiting the citation. |
| eval/build_goldset.py, eval/run_eval.py and eval/README.md define reference-based evaluation | backend/knowledge/evaluate.js and benchmark.json supply deterministic fictional fixtures, model comparisons and results to Insights. | No academic records used. Only aggregated benchmark results are served to faculty. |
| Dockerfile.backend, Dockerfile.rag-api and docker-compose.yml describe services | backend/knowledge/compose.yaml provides optional loopback Ollama. | Model container has no document mount. Docker execution remains unverified. |

## API and limitations

All operations use POST under `/api/knowledge/`. Authenticated operations are library, source, search, ask, history, bookmark, save and vote. Faculty operations are upload, index, state, remove and metrics. Settings, model status and rollback require HOD or admin access. Session summary, reset, export and deletion are restricted to the session owner. The browser posts base64 originals with extracted pages. Limits are 8 MB, 60 pages, 300,000 text characters and 600 chunks. Servers need an upload request limit of 14 MB. Extraction is faculty-supplied and is not independently verified against the original. Keep private uploads in a protected database with appropriate backup, malware scanning and retention policies before real use. Downloaded copies cannot be recalled.

The system derives student department from the class prefix, such as CSE-A, and uses the faculty department field. Confirm local naming conventions before rollout. Semester is metadata, not a separate access boundary. Private materials are owner-only. Published faculty materials are restricted to department staff. Department heads can manage non-private drafts. Removing a document invalidates saved answers that cite its chunks. Staff can review student question text. Original uploads include any metadata in the source file.

English OCR can miss handwriting, diagrams, formulae, complex columns and table alignment. Horizontal text order and line breaks are approximate. Indexing runs in the request. Interrupted jobs require a manual rebuild. Retrieval scores at most 3,000 candidates per query. Keyword coverage can miss paraphrases and short follow-ups. Model generation is extractive. The backend buffers the draft for validation and streams only the verified response. A citation shows where text came from and cannot prove that it answers the question. An unavailable model produces a retryable error.

## Reproduce checks

From the project root, use PowerShell with installed PostgreSQL, Chrome and Ollama. The test harness creates and removes its own temporary database. Set PG_BIN to the PostgreSQL bin directory if needed.

```powershell
npm run check
npm run test:career --prefix backend
$env:KNOWLEDGE_BROWSER='1'
node backend/tests/knowledge.js
$env:KNOWLEDGE_EVAL_AI='1'
node backend/knowledge/evaluate.js all-minilm all-minilm:33m embeddinggemma
```

Install comparison models first. Without KNOWLEDGE_EVAL_AI the script evaluates retrieval and deterministic excerpt assembly only. Optional KNOWLEDGE_RECORD=local persists a run using a loopback KNOWLEDGE_DATABASE_URL. Insights displays the newest stored run or the bundled benchmark. No production recording is automatic.

The 30 cases use ten synthetic pages and include 23 answerable questions and seven ambiguous or unsupported ones. Correct means exact expected page-set match, including abstention for an empty set. Relevant counts answerable questions with all expected pages among the top three. Cited counts answers containing only relevant references. Grounded checks verbatim page inclusion. Unsupported counts all abstentions, including false negatives. Failures count exceptions. Mean time covers query embedding, ranking and answer selection without document indexing, SQL or browser time. The benchmark uses direct in-memory vectors and token scores, so PostgreSQL full-text weighting is tested separately in integration. No manual accuracy score is claimed.

### Measured local results

The [raw results](../backend/knowledge/benchmark.json) contain six runs with Qwen3-VL 2B and the same 30 questions. The two MiniLM variants ran together. EmbeddingGemma ran later on the same workstation. Model loading, caching and competing workloads can affect response times.

| Embedding | Rerank | Exact page sets | Abstentions | Mean ms |
|---|---|---:|---:|---:|
| all-minilm | Off | 27/30 | 10 | 403.54 |
| all-minilm | On | 27/30 | 10 | 436.35 |
| all-minilm:33m | Off | 27/30 | 10 | 407.56 |
| all-minilm:33m | On | 27/30 | 10 | 390.33 |
| embeddinggemma | Off | 27/30 | 10 | 2969.26 |
| embeddinggemma | On | 28/30 | 9 | 1784.75 |

All six runs retrieved the expected pages in the top three for all 23 answerable questions. All correctly abstained on seven ambiguous or unsupported questions. In the highest-scoring run, 21 answers included verbatim evidence from the expected pages and two answerable questions were declined. Other runs declined three answerable questions. There were no runtime failures in the final 180 cases. Earlier experimental prompts returned invalid JSON or excessive abstentions. The final version matches proposed quotes against the source. Evaluate the results again with faculty-reviewed course materials before relying on them.

The portal build and lint, existing backend suites, eleven career tests and database checks passed locally. The existing Playwright suite ran 43 cases. 41 passed on the offline preview, the opportunities test passed on a separate run with the public feed, and the timetable fixture was unavailable. The new knowledge test covers real local embedding and Qwen calls, document revocation, cross-user access, faculty publishing, saved citations, image OCR and student search with synthetic records. Docker Compose configuration validation passed. No production credentials were used by the knowledge tests.
