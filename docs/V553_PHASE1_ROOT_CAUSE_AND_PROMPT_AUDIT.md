# MOIT Aden v55.3 — Phase 1 root cause and prompt audit
Status: PARTIAL — not accepted for production. 2026-12-04.
## Baseline
- main: b81c878d29d3cea74105fe5cb010e2dfca1c178d (v55.2.6).
- PR #28 is open/draft, unmerged, head 6b59fca349fb48ed81310bdae0e79f3f9ad76647; its push workflow 47324897109 completed successfully.
- v55.3 branch starts from that PR head to preserve responsive gas work, without merging either PR to main.
## Confirmed code findings
- index.html OcrP2.runBatch dispatches one send(p) per page, with initial workerLimit=1 and only authenticated capacity raises it.
- Price prompt and entire catalog are appended to each page payload. PDF preparation walks every page before analysis, using getTextContent/getOperatorList and JPEG render. Gas may prepare a preview for digital pages and reopen the PDF to render full vision input. Four pages imply four logical page submissions before cache/recovery; actual provider calls must be measured.
- ai-client-v54.7.js capability cache is session/scope keyed, TTL 10 s; unknown response switches to status-only rather than new generation. No scheduling bypass proposed.
- moitOcrPost542 previously parsed result.text after successful transport with a generic exception, making some JSON parse failures appear as NETWORK_OR_RESPONSE_ERROR.
- tools/patch-v55.2.6-gas.cjs replaces the district gas prompt with a server-owned prompt; it requires parts.length===2 and image MIME. Native PDF/multipage requires a new backend contract, not merely changing the client.
- OcrP2.validate checks identity, types, nulls, page emptiness, gas station/date and declaredTotal. Preserve current behavior until explicit migration.
- Existing getFull81PriceCatalog name is historical; existing catalog regression targets 89 items. Full new branch gate not yet verified.
- Ops uses separate gas and narrative routes; comprehensive report and Ops prompt consolidation remain open.
## Implemented
- Versioned MoitGeminiPromptEngine (v55.3-prompt-1), district prices and gas only, same legacy output fields; preserve catalog and existing gate.
- File read/hash/PDF initialization telemetry, missing samples displayed as unmeasured.
- Capture allowlisted finishReason and nonnegative integral token metadata when returned, including definitive errors; never copy arbitrary provider metadata, prompts or credentials.
- Distinguish JSON parse failure from transport failure; no new retry authorization.
- New mocked test file tests/document-turbocore-v55.3-phase1.cjs.
## Verified locally in isolated JavaScript execution
47 assertions passed, including four mocked transport outcomes (metadata, missing, terminal error, wrong page identity); 0 live provider calls. Price instructions excluding catalog 2484 -> 1429 UTF-16 code units (-42.47%); client gas 1209 -> 1095 (-9.43%). These are character lengths, not model token counts or measured speed. Server replaces direct-gas prompt, so gas shortening is not an observed provider improvement.
## Production measurement gaps
Reported four-page approximately 2 MB document: at 52 s two pages complete, one active, one pending; not a measured total or P50/P95. No original fixture or live timing traces available. Backend deployment source v55.2.6/current production and actual model capabilities not verified; historical RC4 source is not safe to substitute. 8192 token limit, lock contention, provider time, true token usage and free-project availability remain unverified. No credentials requested, no provider calls, no production deploy. No claim of 99% extraction accuracy.
## Official documentation reviewed
- https://ai.google.dev/gemini-api/docs/document-processing — PDF input possible, conditional on model and contract.
- https://ai.google.dev/gemini-api/docs/thinking — model/API-specific configuration; do not send unsupported fields.
- https://ai.google.dev/gemini-api/docs/structured-output — schema output, still validate semantics.
- https://ai.google.dev/gemini-api/docs/rate-limits — project-based RPM/TPM/RPD, not keys; verify active limits in AI Studio.
- https://ai.google.dev/gemini-api/docs/media-resolution — only model/API-supported settings.
- https://ai.google.dev/gemini-api/docs/pricing — explicitly verify free eligibility; no paid caching.
- https://developers.google.com/apps-script/guides/services/quotas — UrlFetch limit not proof of inbound Web App limit or safe batch size.
## Acceptance decision
Phase 1 remains open: run existing and new CI gates, acquire exact currently deployed full Apps Script source and read-only preflight, finish profiling across routes, centralize remaining prompts, confirm capability registry. Ground truth and approved free-tier production measurements required before claiming speed/accuracy. Phase 2 and 3 not accepted or deployed. No main merge. No Google Sheets/Firebase/Apps Script changes.

## Phase 1 closure addendum — 2026-12-04
- Run 47327675938: success, regression and browser jobs success, commit 09b1397924c27da36c61cfbd0a738d09cac4b4e2. GitHub also reports a preview deployment job, not a main merge or a verified production deployment.
- Recovered the saved full v55.2.5 JSON Mode Apps Script from the owner's project files; syntax checked and applied the repository's exact v55.2.6 gas transformer offline. This is a reconstruction, not a live deployment export.
- Confirmed fixed maxOutputTokens=8192, no thinkingConfig in that source, and non-STOP candidates collapsed into INCOMPLETE_RESPONSE. The provider is instructed with JSON MIME and appended schema text; strict local server validation, not a provider schema constraint.
- Critical compatibility finding: v552PublicRouteClass_ identifies prices and district gas by exact prompt prefixes. Phase 1 shortening had removed those prefixes, a real production compatibility risk missed by the previous mocked gate. Restored exact prefixes and executed the actual reconstructed route against both price vision/text and direct gas. Foreign prompt rejected.
- Revised instruction lengths (UTF-16 code units, excluding catalog): prices 2484 -> 1495, gas client 1209 -> 1159. Not token or latency measurements; server overwrites gas direct prompt.
- Phase 1 automated baseline passed, subsequent corrective changes require new CI. Production ground truth, actual live model and project quota verification still pending. Phase 2 development authorized; production acceptance remains blocked.
