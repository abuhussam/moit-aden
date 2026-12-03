# Phase gates and plan
Phase 1 IN_PROGRESS: verified reference, source inspection, targeted SW single-flight fix and regression. Remaining: obtain full private backend and repository tree; isolated baseline for cold/warm load, request count, historical data, memory and P95; run Node gates and Chromium/Firefox. Only optimize demonstrated hotspots. Keep production and source data untouched.
Phase 2 BLOCKED until phase 1 clears: reuse existing outbox, scheduler, session and hybrid engines; verify global quota contract on LAB; exercise lost acknowledgment and evidence ownership. No Gemini calls in CI. No paid service, no extra engines without proof.
Phase 3 BLOCKED: 8/16/32 synthetic users, fault injection, real browser and isolated LAB, security and export parity, measured before/after, rollback rehearsal. Explicit user approval required for main merge and production.

## Follow-up checkpoint
Isolated client code regression and real browser fixture gate PASS on run 47197011344. Phase 1 overall remains PARTIAL due to live performance/LAB/backend verification; isolated Phase 2 client OCR admission/cache scope completed, other Phase 2 work blocked by backend verification. Continue only with verified deployed private source and isolated LAB; do not merge. All 18 requested document names now exist as interim evidence, not certification.
