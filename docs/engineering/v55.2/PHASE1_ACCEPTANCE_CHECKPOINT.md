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
- Executable commit `96e8e18d81ddf14b6d15d51db0d6309e6fe5f5c7`, run [47234753606](https://github.com/abuhussam/moit-aden/actions/runs/47234753606). Await actual result; earlier PASS does not certify these changes.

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
