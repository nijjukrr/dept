# Private college retrieval and verification

This extends the existing authenticated **/knowledge** workspace on `feature/college-assistant-localgpt-complete`. No second login or standalone app is required. See [setup for the underlying portal](college-knowledge.md), [third-party notices](knowledge-third-party-notices.md) and [measured comparison data](../backend/knowledge/comparison.json).

## Running locally

Use a disposable portal database with the original authentication tables. Apply [018](../backend/db/migrations/018_knowledge.sql) once, then [019](../backend/db/migrations/019_knowledge_retrieval.sql) as schema owner. The second migration adds JSON columns for settings, indexed features and retrieval diagnostics, a memory reset timestamp and a private settings history table. The restricted Express role also needs CRUD privileges on the new table. Keep the schema outside PostgREST exposure. Set KNOWLEDGE_DATABASE_URL only on the server.

In PowerShell from the project root with Python, Node and local Ollama installed, run the following once. Model installation requires internet. Inference reads local files and local Ollama only.

```powershell
python -m venv scratch/knowledge-py
scratch/knowledge-py/Scripts/python.exe -m pip install --only-binary=:all: -r backend/knowledge/requirements.txt
scratch/knowledge-py/Scripts/python.exe backend/knowledge/models.py
ollama pull all-minilm
ollama pull qwen3-vl:2b
ollama pull qwen2.5:0.5b
ollama pull all-minilm:33m
```

The worker discovers this environment or a server-supplied KNOWLEDGE_PYTHON path. KNOWLEDGE_MODELS overrides the directory containing dense and cross model subfolders. KNOWLEDGE_EMBED sets the default embedding model. The worker never downloads files during a request. Its private stdin queue serializes model calls, bounds pending requests and stops an idle worker. A Python interpreter is required for the new text formats. The original browser PDF/image readers still work independently.

Students select a subject and optionally a document or unit. Ask for a cited answer or search excerpts. Use **History → Continue chat** to reopen a session. **Clear memory** excludes earlier turns from future resolution. **Delete chat** removes the session, including saved answers and feedback. Export resolves access again. A local copy of an export or source cannot be revoked later.

Faculty upload and publish through the existing workflow. New formats use logical sections up to 5,000 characters, preserving explicit breaks where possible. HTML previews are plain text. HTML originals download with a .txt suffix. Office documents and other untrusted downloads should still be scanned before opening. The parser reads Word body text only. Embedded media, complex table layouts, tracked changes, equations, headers and footers may be incomplete. The browser supplies page text for PDFs and images. This is a trusted faculty publishing boundary. English OCR can miss handwriting, diagrams and dense tables.

**Settings** is restricted to administrators and HODs. It exposes loopback Ollama ports 11434 and 11435, installed-model status, allowlisted answer, embedding, verification and follow-up models, reranker, character limits and overlap, initial and final result counts, pruning threshold, model context, temperature, streaming, Tesseract or no OCR, vector backend, memory, decomposition, verification, enrichment, sentence vectors and late pooling. Local endpoints must be trusted and operated without cloud forwarding. Restore one of the last ten settings snapshots. Settings change no document automatically. Rebuild each affected index in Processing, including after rollback. Changing the passage boundaries can invalidate saved answers. Old vectors with mismatched model revisions use lexical retrieval until rebuilt. Legacy vectors without a fingerprint use the model name. For large libraries validate memory and job latency before enabling experimental paths.

## Integration map

Paths on the left are relative to [the audited upstream tree](https://github.com/PromtEngineer/localGPT/tree/34f3107f56a88203859092312231b945a711c619). Server paths on the right are relative to backend/knowledge unless indicated. The audit covered the 232-entry tracked inventory and focused source review of the relevant subsystems. These are architectural adaptations.

| Upstream area | Portal implementation and verification |
|---|---|
| rag_system/ingestion/document_converter.py, docling_chunker.py, chunking.py | ingest.js, read_document.py, rag.js and frontend/src/pages/readPages.js. Signature checks, UTF-8, bounded ZIP member reads, no extraction to disk, no HTML execution, local PDF.js and Tesseract. Format and malformed input tests. |
| rag_system/indexing/contextualizer.py, embedders.py, latechunk.py | indexing.js, worker.py and models.py. Separate generatedContext for retrieval only. Ollama digest and strategy metadata. Up to six sentence vectors per passage. Late pooling uses 160 neighboring characters on each side and target offsets after MiniLM self-attention. Tests inspect stored features and compare real models. |
| rag_system/retrieval/retrievers.py, filters.py, document_fetch.py and pipelines/retrieval_pipeline.py | backend/routes/knowledge.js, retrieve.js, rag.js. Department, subject, role, publication, version and optional document and unit checks in PostgreSQL before ranking. LanceDB starts an isolated in-memory table with compatible authorized vectors and drops it after the query. PostgreSQL remains canonical. Tests exercise visibility, rebuilding and fallback. |
| rag_system/rerankers/reranker.py and sentence_pruner.py | retrieve.js, worker.js, worker.py. Local ONNX joint question and passage scores or lexical reranking. Pruning uses sentence term coverage with condition, definition and example guards. Retain the original when pruning would lose terms. Internal scores, selected indices and fallback reasons are recorded. |
| rag_system/retrieval/query_transformer.py, agent/loop.py and agent/verifier.py | routing.js, pipeline.js and rag.js. Bounded decomposition, explicit source mapping, owner-only recent context, optional constrained local follow-up rewrite, exact source checks and separate Ollama verification. No model-controlled tools or external research. Failed verification withholds that part. |
| src/components/ui/chat-settings-modal.tsx, session-chat.tsx and chat-input.tsx | frontend/src/pages/Knowledge.jsx, KnowledgeSettings.jsx and knowledge.css. Existing portal theme, department settings, session actions, verification labels and Insights. Chrome and axe checks use synthetic identities. |
| backend/ollama_client.py, .env.example and documentation | config.js and rag.js. Local allowlist and runtime validation. Token streaming from Ollama stays private during verification. The authenticated API streams progress and checked answer text. |
| eval/run_eval.py, eval/build_goldset.py | evaluate.js, compare.js and comparison.json. Fictional fixtures only. The same pipeline handles retrieval and generation. No production writes. |

POST operations under /api/knowledge now include **models**, **rollback**, **summary**, **reset**, **export** and **delete**. Updated operations include settings, upload, index, source, search, ask, history, metrics and library. The new delete operation is for personal chat sessions. Document removal still requires archiving. Tests are in backend/tests/knowledge.js and backend/tests/knowledge-advanced.js.

## Evidence and limitations

The gold set has ten fictional pages and 30 questions. A match means the final cited page set exactly equals the expected set, including abstention for all seven unsupported questions. This measures citation selection and abstention. It does not establish that every fact is correct. Retrieval precision and recall average over 23 answerable questions at three results per part. Context overlap is Jaccard similarity between those result IDs and expected IDs. Grounding checks quoted content against the original page. Verification accuracy compares the verdict to exact proposed page sets on drafts sent for verification. This small sample has few negative examples. Wrong and fabricated quotes are separately tested against the deterministic rejection step.

| Single change from baseline | Exact sets / 30 | Mean first model token, ms | Mean completion, ms |
|---|---:|---:|---:|
| Hybrid + lightweight ranking, Qwen3-VL 2B | 27 | 847 | 934 |
| MS MARCO MiniLM cross-encoder | 28 | 451 | 642 |
| Generated retrieval context | 28 | 447 | 641 |
| Sentence pruning | 26 | 591 | 750 |
| Decomposition | 28 | 461 | 803 |
| Sentence vectors | 28 | 497 | 679 |
| Late pooling | 27 | 422 | 613 |
| Separate Qwen2.5 0.5B verifier | 26 | 1,035 | 5,285 |
| Qwen2.5 0.5B generator | 16 | 732 | 734 |
| all-minilm:33m embeddings | 27 | 956 | 1,060 |
| LanceDB | 27 | 928 | 1,080 |

Each configuration declined all seven unsupported questions. Each retrieved all expected pages in the top three per part for all 23 answerable questions. The verifier agreed with 19 of 20 proposed page sets and rejected one correct proposal. Precision stayed approximately 0.906. The one-question gains were in final page selection. They do not demonstrate an improved retrieval rate. Keep existing defaults. The advanced switches remain experimental. Standard chunking stays enabled. Timings include local query processing and exclude initial indexing, SQL, browser work and network transport. First token is internal on the 23 questions reaching generation. Completion includes abstentions. Peak Node process RSS was about 70–73 MB and excludes the Python worker, Ollama, PostgreSQL and GPU. Model loading and competing workloads affect timings. The initial smaller-model run timed out during concurrent browser work. The last three configurations were run again successfully. The pruning row was refreshed after adding a guard that keeps the complete passage if pruning would remove necessary terms. All 330 cases in the stored runs completed without runtime exceptions.

Queries are limited to 3,000 authorized candidate passages and require shared terms. The system can miss synonyms or decline answerable questions. Splitting follows conjunctions and punctuation for up to five parts. Named units narrow the query where recognized. Summaries derive from recent authorized topics and source headings. No shared semantic answer cache, unconstrained agent, hosted inference or unrestricted web search is used. The independent checker can use a second model or the same model in a separate call. A positive verdict is a model assessment. Local models can still misjudge relevance. This implementation does not include full Docling layout analysis, neural Provence pruning, whole-book late attention, multimodal image vectors, continuous background processing or a persistent duplicate LanceDB index. The supplied Project 2 descriptions informed the scope. The original five images were unavailable.

## Local validation

- The frontend lint, production build and default backend suites passed. The build reported a large bundle warning. Attendance and career unit tests passed (7 and 11 respectively), as did their disposable PostgreSQL integration checks.
- The scanner, settings rollback, API stream parsing, protected sources and memory, failed-job retry, actual Ollama, ONNX and LanceDB paths passed. The initial stream implementation placed a literal backslash between JSON frames. The fixed integration test now parses each frame and compares the joined text to the final response.
- Chrome exercised PDF upload, faculty publication, question answering, saving, export, image OCR, search, settings and Insights. Scoped axe-core 4.14.1 checks found no WCAG 2.0/2.1 A or AA violations in the two tested views at 390 and 1280 pixels. Both fit without horizontal overflow. This is limited automated coverage.
- The unchanged portal suite passed 43 distinct cases across runs. The single-worker run passed 40. The public opportunities case passed with the existing live-data service running separately. The two conditional tests passed with the private desktop launcher and a synthetic scanned timetable built from the fixture dates. The original schedule was unavailable. Running many browser workers alongside local inference caused timeouts. Run these workloads separately on this machine.
- Only synthetic records and disposable databases were used for knowledge tests. A Windows cleanup failure and an interrupted run left two temporary test cluster directories. The operating environment rejected a follow-up cleanup attempt. Later tests used project scratch space and completed rollback.

## Reproduction

```powershell
npm.cmd run check
npm.cmd run test:attendance --prefix backend
npm.cmd run test:career --prefix backend
npm.cmd install --prefix scratch/knowledge-tools --no-save --ignore-scripts axe-core@4.14.1
node backend/tests/knowledge-advanced.js
$env:KNOWLEDGE_BROWSER='1'
$env:KNOWLEDGE_AXE='1'
node backend/tests/knowledge.js
node backend/knowledge/compare.js
```

The integration test creates a disposable PostgreSQL cluster and requires installed Chrome and PostgreSQL tools. Pass one or more variant names to compare.js to rerun selected configurations. It prints JSON lines. Review results before replacing the bundled comparison array. No user documents are included.
