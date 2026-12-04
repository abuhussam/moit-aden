# V55.3 Phase 2 — TurboCore implementation
Status: PARTIAL / experimental. No merge to main, no production deployment.
## Implemented and connected to existing district workflows
- Restored exact v55.2.5 server routing prompt prefixes while retaining shorter instructions. Reconstructed full saved v55.2.5 source + repository v55.2.6 direct gas patch executed in isolation to verify actual routing.
- Direct gas digital PDF (1–4 pages): render once at prior full-vision dimensions/quality (2000, 0.90), retain full image for Gemini rather than rendering a 720px preview then reopening the PDF. Larger files keep prior lazy behavior; scanned PDF settings unchanged. Original file retained; page and PDF cleanup tested.
- Strict JSON parsing for v55.2.4 document contracts; never salvage malformed provider content with substring recovery. Existing non-document parser unchanged. No extra generation.
## Experimental offline module, not wired to live document dispatch
- MoitDocumentTurboRouter in ai-client-v54.7.js: requires exact advertised contract, free-only verified capacity, schema support, input/output/transport limits and page metadata. Groups only verified coordinate text prices from same document and scope, with 1–4 pages. Vision, mixed uncertain, or old server remain singleton plans. Blocks private text, unknown execution, daily hold, and active pages. Never schedules completed pages.
- Conservative estimated input/output budgets; not observed usage. Page adapter validates unique IDs, rejects foreign IDs, preserves validated pages and marks absent or failed pages explicitly. Recovery plan requires definitive terminal status, explicit retry permission, available quota, and zero prior recovery attempts. Thinking policy emits only server-advertised supported setting and range. No transport or direct provider calls.
- This module is intentionally not enabled in current production: server does not expose moit-v553-batch-1. No native PDF or multipage vision transport yet, no live cache or scheduling changes, no provider structured-output activation.
## Backend diagnosis and offline patch
- Saved full v55.2.5 source shows maxOutputTokens=8192, no thinkingConfig, and all non-STOP candidate outcomes mapped to INCOMPLETE_RESPONSE.
- tools/patch-v55.3-diagnostics.cjs requires exact v55.2.6 direct-gas input and unique anchor. Adds allowlisted finish reason, numeric token counters, explicit MAX_TOKENS and SAFETY_BLOCK messages, and read-only preflight. No automatic retries authorized, no quota changes, no live Apps Script writes.
- Tested on reconstructed full source (156209 code units, syntax compile only) and actual extracted route/provider result logic. Actual deployed Apps Script may differ; do not deploy without comparing exact source. Full private source was not published to public GitHub. Raw-file export unavailable in current project context.
## Evidence
- 79 isolated checks executed from tests/document-turbocore-v55.3-phase2.cjs using mocked inputs, including actual PDF preparation and strict JSON client functions; 18 additional assertions on reconstructed saved backend route and diagnostic fragments. No real Gemini calls.
- Synthetic four-page batch plan yields 1 group when approved cap=4, 2 when cap=2, 4 legacy singleton groups otherwise. Not a provider benchmark.
- Real P50/P95, tokens, accuracy, free-project eligibility, live schema support remain unmeasured. The 40%/25% timing and 99% accuracy goals are not claimed met.
- Existing CI will rerun all v55.2 gates plus new phase 2 test. No main merge.
## Remaining acceptance blockers
Verify exact deployed Apps Script source; design and test new server batch admission/schema with server-generated page mapping and quota reservation; wire experimental route only after authenticated capability and explicit feature flag; implement native PDF and vision batches, adaptive image preprocessing, model registry and actual benchmark; integrate all import routes including ops and comprehensive field reports; full browser matrix, real ground truth, and user-authorized free-tier live trials. Phase 2 not complete.


## Integrated candidate addendum
The earlier workflow 47340036641 passed. The planner is now wired to OcrP2 and authenticated admission: 2–4 text pages or two qualified scan images per same public price document. Existing single-page and old-server behavior retained. Partial results preserved, unresolved pages explicitly retried as singleton, unknown execution never replayed. Offline backend patch validates page manifest, scope, model, result and idempotency, reuses existing quota admission. Optional thinking and provider schema require exact-model verified policy. 69 integrated checks passed in isolated JS; final CI 47343468610. Production activation, full current backend source validation, native PDF, image enhancement and broader import routes remain open. No live provider calls or production deployment.
