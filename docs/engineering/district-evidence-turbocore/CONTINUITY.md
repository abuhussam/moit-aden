# District Smart Evidence TurboCore — continuity
Baseline main: a9b8d8f3387fa6eea532285b950f98f2ab94de0a. First implementation: 54f2762d96c7dab69e6daafc721519b9f7cbea2f.
State: RC_WITH_BLOCKERS (not approved for production).

## G0 static evidence
Baseline index.html 3775–3815 reads the original File as Base64, decodes the full image, draws and encodes synchronously. 3913–3950 processes sequentially, refreshes only at the end and forces layout with offsetWidth. 4335–4625 stores verified report snapshots in localStorage, not IndexedDB; the durable outbox is a different store. 5540 and 5544 guard submit on _photoWork; 5919 serializes the current JPEG data URLs. No new network endpoint is required. Baseline historical measurements in the prompt are not remeasured yet.

## Implemented in index.html
Blob-based worker decode/resize/encode with per-job termination and URL cleanup; fallback via object URL and async canvas toBlob; bounded single global decode slot; only compressed JPEG converted to Base64. Retained 800px, .65 then .48 above 85KB, max 2, payload shape. Progressive actual compressed preview, immediate placeholder, each finished attachment passed to existing verified draft writer; save failure warning, retry on submit, unload warning. Removed forced layout and shortened transition. Existing scope checks and submit lock retained. No server, SW protocol, other modules or agent data changes.

## Open
G0 runtime numbers pending benchmark. G1 original fast thumbnail not implemented; only immediate placeholder then compressed preview. G3 parallelism not enabled, conservative single decode slot; physical memory measurement pending. G4 source Blob recovery and IndexedDB migration not implemented; existing main uses scoped localStorage, not a primary report IDB store. In-flight image cannot be restored after hard close. G5 actual server ACK/Drive and network recovery not verified; existing transport untouched. G6 complete acceptance and visual review pending. G7 field devices and safe test environment pending. Do not label ready or merge. Compare latest CI results before resuming. No release or deployment initiated.

## First qualification run 49319047699
Image benchmark PASS (20 repeats for 12MP and pair, 3 repeats other resolutions). CPU 4x p95 milliseconds:
12MP 225.3 -> 132.3; 2x12MP 496.8 -> 246.4; 48MP 3746.9 -> 397.6 (3 samples, not a reliable tail statistic).
Regression failed old premium test's no-writes allowlist: current main already contains an independent agent_registry_read call, absent from the old mock. Corrected fixture to explicitly mock this read (no writes/AI allowed), and separate central registry reads from price-specific count assertions. Added progressive save, quota/retry, submit gating and reload tests. Added isolated local preview artifact with external connect/form blocking, not a deployment build. Requalification pending. 

## Second qualification 49320175178
Both jobs PASS. However compressed byte telemetry detected a real storage regression on high-frequency synthetic images: 12MP 22->65KB, 24MP 18->61KB, 48MP 9->58KB. Same JPEG policy was insufficient to guarantee same byte distribution. Chromium 144 local resize probe compared filter modes; high-quality OffscreenCanvas downsampling produced 24,13,9KB respectively (legacy 22,18,9KB), with reduced aliasing. Applied high smoothing only when reducing dimensions; added explicit compressed-size regression gate, all eight EXIF orientations, alpha/no upscale, visual artifacts. Requalify before sharing as ready. 

## Recovery closure batch
Implemented temporary evidence write-ahead journal in IndexedDB, keyed by directorate/date/shift/violation/evidence owner/cloud revision. Original Blobs are only held temporarily, replaced by compressed JPEG in a committed transaction, then removed only after verifying the existing scoped draft. Cross-tab Web Locks serialize the same row; exact prefix verification prevents duplicate attachments after interruption. Reload/restore scan, explicit retry/cancel, submit and update gates, and quota handling. No migration of existing report snapshots; journal is narrowly scoped to pending evidence. Browsers without Web Locks retain session-only processing with explicit warning. Added isolated recovery browser tests in Chromium and Firefox. New CI outcome pending. No merge or deployment.

Recovery run 49327371741 failed the new browser test at color verification. Its asynchronous waitForFunction predicates did not establish committed journal/restore state reliably; replaced with explicit awaited IndexedDB polling plus synchronous DOM condition, and a deterministic controllable encoder gate instead of a timer. Added journal-add uncertain-commit reconciliation and shift-change protection. Added separate isolated transport regressions; requalification pending.

Run 49328041445: image benchmark PASS; Chromium recovery, order, cross-tab, cancellation, replacement PASS; Firefox timed out on automatic reload replay. The page-hide path now stops waiting on a nonmutating encoder, releases the Web Lock without deleting the journal, waits briefly for prior document lock release on restore, and avoids a leave confirmation once the journal is verified durable. Added exact diagnostic on recovery timeout. Requalification required; do not claim Firefox success before CI.
