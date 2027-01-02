# College Knowledge Assistant third-party notices

## LocalGPT

The INCEPTRON integration adapts the retrieval design and evaluation ideas of [PromtEngineer/localGPT, revision 34f3107](https://github.com/PromtEngineer/localGPT/tree/34f3107f56a88203859092312231b945a711c619). Copyright (c) 2025 PromptEngineer. The pinned repository has an [MIT license](https://github.com/PromtEngineer/localGPT/blob/34f3107f56a88203859092312231b945a711c619/LICENSE). Its full notice is [retained here](../backend/knowledge/LocalGPT-LICENSE). No separate upstream NOTICE file was present. See the [adaptation map](knowledge-retrieval.md) and [original integration notes](college-knowledge.md) for file-level changes. Upstream services, third-party packages and model weights are installed separately.

## Local runtime and models

| Component | License or terms |
|---|---|
| [ONNX Runtime](https://github.com/microsoft/onnxruntime/blob/main/LICENSE) | MIT, retain bundled third-party notices |
| [NumPy](https://github.com/numpy/numpy/blob/main/LICENSE.txt) | BSD-3-Clause and bundled component notices in the installed wheel |
| [Hugging Face Tokenizers](https://github.com/huggingface/tokenizers/blob/main/LICENSE), [LanceDB Python](https://github.com/lancedb/lancedb/blob/main/LICENSE), Apache Arrow | Apache-2.0 |
| [MiniLM encoder](https://huggingface.co/Xenova/all-MiniLM-L6-v2), [MS MARCO cross-encoder](https://huggingface.co/Xenova/ms-marco-MiniLM-L-6-v2) | Apache-2.0. ONNX revisions and file hashes are pinned in [models.py](../backend/knowledge/models.py). |
| Ollama | MIT. Local model licenses are separate. |
| Qwen3-VL 2B, Qwen2.5 0.5B and all-minilm | Local Ollama manifests include Apache-2.0 notices. Preserve all model and tokenizer notices when redistributing. |
| [EmbeddingGemma](https://ai.google.dev/gemma/terms) | Gemma Terms of Use apply separately. Optional comparison model. |
| PDF.js, Tesseract.js, Tesseract.js Core, Tesseract English trained data | Apache-2.0. The npm English data wrapper declares MIT. |
| Express, node-postgres, express-rate-limit, React, jsPDF and fflate | MIT |
| Lucide icons | ISC and applicable Feather MIT notice |
| Playwright, axe-core | Apache-2.0 and MPL-2.0 respectively. Test tools only. |

Local model options are an allowlist. Review the exact distribution and notices with `ollama show MODEL --license` before supplying any weights. The downloader installs original files into an ignored directory. Models and external services are not included in the frontend bundle. Retain the original license, copyright and applicable notices, including [Apache-2.0 section 4](https://www.apache.org/licenses/LICENSE-2.0#redistribution), with any redistributed dependencies. Recheck transitive licenses if packaging the Python environment or changing model revisions.
