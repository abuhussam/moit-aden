# Phase 1 acceptance checkpoint — 2026-12-04
**Overall gate: BLOCKED. Not an approved release.**

## Verified executable checkpoint
- Commit `c0e132c60c606e6832cbe0ec65c48ef2a669e103`: run [47233805027](https://github.com/abuhussam/moit-aden/actions/runs/47233805027) completed PASS for both jobs.
- 415 core assertions; independent ZIP/XML validation; Chromium + Firefox 8 district scopes each, 712 unique-price checks per browser; exact numeric restoration of 89 prices after reload; local draft and non-price field preservation, warm offline creation/import, repeated import, no server POST during measured Excel operations.
- Secure native OOXML path passed CRC, shared strings, scope, formulas, concurrent editing and expired session tests with legacy XLSX.read forbidden. Embedded writer SHA-256 `1c7abf2993ff2cd61e508f9268e9acda0098c9796f3925d2ba0d2579072653e2`.
- Existing mocked regression, verified worker A/B/cache/IndexedDB and prior control-panel Excel/Word/PDF browser tests passed.
- Evidence: [core](https://github.com/abuhussam/moit-aden/actions/runs/47233805027/artifacts/15787526575), [browser](https://github.com/abuhussam/moit-aden/actions/runs/47233805027/artifacts/15787314725).
- Supersedes earlier Excel MIME and restore-string failures; no waiver of acceptance criteria.

## Additional phase 1 hardening (distinct gate)
- Bind file chooser to the authenticated scope, report revision, current prices and session **before** opening the picker; reject stale result without writing.
- Independently resave generated XLSX with openpyxl and check hidden stable ID and metadata plus re-import in both browsers.
- Verify local lazy writer execution only once for concurrent callers, no XLSX CDN fetch, and unchanged legacy optional export dependency behavior.
- Executable commit `96e8e18d81ddf14b6d15d51db0d6309e6fe5f5c7`, run [47234753606](https://github.com/abuhussam/moit-aden/actions/runs/47234753606). Run 47234753606 failed at the independent resave fixture: reserializing through the legacy library dropped column presentation. Corrected the fixture to independently fill the original downloaded template, retaining the hidden-column assertion.

## Latest executable checkpoint
- Commit `c74bb296fd263642472fb5d6e94674299f911eac`: [run 47235058140](https://github.com/abuhussam/moit-aden/actions/runs/47235058140) completed PASS for both jobs.
- Original template independently loaded, blank price cells and hidden ID/metadata verified, filled and saved by openpyxl, then imported in actual Chromium and Firefox. File chooser scope binding, numeric restoration, legacy parser denial, offline writer, optional-loader single execution and zero XLSX CDN requests passed. No criteria were waived.
- Both browsers passed worker recovery and previous Excel/Word/PDF tests. [Core evidence](https://github.com/abuhussam/moit-aden/actions/runs/47235058140/artifacts/15788951993), [browser evidence](https://github.com/abuhussam/moit-aden/actions/runs/47235058140/artifacts/15788556775).
- Latest indexed RC4 final TXT independently confirms the categorical vision guard before admission. Exact source bytes are still unavailable. A private, locally tested patch candidate exists outside GitHub: 158 synthetic assertions, 8 district scopes and ADMIN, zero real provider calls and property writes. It requires exact original source and full server/client integration tests; it is not a deployed or approved backend. No private implementation or credentials are committed here.
- Three inherited legacy report import call sites still use the old XLSX parser (two in index, one in ops); the secure price-template path does not certify those legacy routes. Record as outstanding release security review, not a regression waiver.

## Outstanding gates
| Gate | Status |
| --- | --- |
| Private approved RC4 exact original bytes + deployment identity | BLOCKED |
| Restore Gemini vision with server-verifiable eligibility and preserve quotas | BLOCKED |
| Gemini-first orchestration and end-to-end policy/admission verification | BLOCKED |
| District upload/export after Excel import on actual service | NOT_TESTED |
| Cold offline after verified installation, physical phones and Microsoft Excel | NOT_TESTED |
| Stage 2/3 | BLOCKED by phase 1 |
No real Gemini calls; no changes to GAS, Sheets or Firebase settings; no main merge or deployment. No private server source or credentials in GitHub. No final ZIP claimed. Do not promote until the required private source is supplied and all relevant gates pass.
