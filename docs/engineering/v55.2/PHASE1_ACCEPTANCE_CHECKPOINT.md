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

## Follow-up 2026-12-04 (06:40 Asia/Aden)
- User provided the previous private **patch candidate ZIP**, not the original full RC4 source. Its six listed SHA-256 checks and all 158 original synthetic assertions were independently rerun locally and passed.
- Private Rev2 candidate (not in GitHub): 187 synthetic assertions, including file-type header sanity checks on both approval producer and backend guard, exact authenticated session role, explicit enablement blocked without active RC4, and safe patch CLI SHA/source preservation/BOM/CRLF/no overwrite. The legacy compatibility path stays unchanged only while the new feature is disabled. No proof of complete file safety from signatures alone; human review and exact digest remain required. No actual provider or property writes, no integrated RC4 source.
- Client commit `c4867c7317c4aca81df8c14560ac85b16e81daf2`: do not send redundant cancellation after explicit unbound pre-admission rejection; mismatched request identities remain unknown. Tests commit `2cdb5720d82773d2e50a614c3c98a8d23c48a2fa`. [Run 47261165777](https://github.com/abuhussam/moit-aden/actions/runs/47261165777): regression PASS, all six refusal tests and foreign-ID test passed; 415 Excel assertions and independent XML validation PASS. Browser result pending at this checkpoint.
- Overall phase gate remains BLOCKED. No merge, deploy, or production configuration changes. Exact original `MOIT_Aden_v55_FreeGuard_RC4_Code.txt` or matching complete GS required, not another copy of the patch bundle.

## 2026-12-04 — source supplied and integrated candidate
- Owner provided original full RC4 source and separate nine-project setup. Exact source bytes now available locally. Patch applied to a new private file; original SHA-256 unchanged. No private source, setup, key references, attachments or credentials uploaded to GitHub.
- Complete original and integrated scripts tested through the actual doPost/gemini/admission/reservation/receipt code in Node VM with synthetic Google services and provider. Integrated candidate: 266 PASS; independent patch suite: 187 PASS; local review CLI: 8 PASS. No real provider calls or production property writes. All nine scopes, global RPM/RPD ceilings, scope-bound keys, history hold, replay, unknown outcome, malformed results and preflight exercised. This is not actual GAS deployment/runtime validation.
- New error OCR_APPROVAL_REQUIRED separates a reviewed-payload handoff from other privacy refusals. Public client changes include local-only explicit review download without credentials, pause without automatic retry, manual retry after approval, ops gas version marker and nonpersonal gas prompt. Existing local-first behavior is retained. Exact per-document approval is an interim design, not automatic Gemini-first.
- Executable head fd879fa52c73335b32a00c76c76bec47de7c3928: [run 47263555940](https://github.com/abuhussam/moit-aden/actions/runs/47263555940) both jobs PASS, six new client contract assertions and existing 415 Excel core assertions; Chromium and Firefox district workbook, worker, old export, and existing studio/browser regressions PASS. [Browser evidence](https://github.com/abuhussam/moit-aden/actions/runs/47263555940/artifacts/15808285219). Dedicated browser acceptance of new review download UI and actual deployed GAS end-to-end remain outstanding.
- Overall phase 1 remains NOT APPROVED FOR PRODUCTION; source availability blocker closed; private integrated source provided separately. Actual GAS read-only preflight, review-policy approval, paired integration, new UI acceptance, inherited legacy Excel import routes, and phase 2/3 gates remain. No merge or deployment.
