# Initial save callsite audit
Base c0432ca9cf03e66c24a0e3446e87c84309e9dce9. Partial source reading only.
- saveReportInternally / persistScopedDraft: synchronous JSON, readback and boolean; last report and baseline.
- districtReportReviewSave: returns saveReportInternally boolean; image consumer requires ===true and readback in moitEvidenceDurableRow.
- price batch integration uses save result to roll back on failure; do not turn boolean into a Promise.
- moitPrepareMandatoryUpdate: synchronous gate, pending evidence, queue, report and export barriers; preserve handoff.
- Need complete callsite enumeration and actual browser tests before async cutover. No changes to these callsites in first G1 patch.

## Batch 3 compatibility integration
- persistScopedDraft: only after original exact LocalStorage readback, capture verified state/key into local-only preview, including reuse of identical scoped draft. Old return boolean unchanged. No preview outside explicit loopback flag.
- districtReportReviewSave and all synchronous consumers remain legacy-authoritative. No false claim that preview commit replaces evidence readback, send barriers or update gate.
- registerForm exposes only local preview restore adapter; before restore, original synchronous save, raw backup, shadow flush, immutable IDB checkpoint; scope, current fingerprint, selected revision, busy state checked. After restore exact form roundtrip and old save then preview flush. On failure rollback only if no newer edit arrived. No send in restore.
- Test https://github.com/abuhussam/moit-aden/actions/runs/49375926421/job/151961122609 covers actual built page save capture, local grouped restore and reload, not all callsites. Remaining: migrate authoritative save contract and all evidence/outbox/update/price consumers atomically before cutover.

## Final qualification freeze review
Candidate primary routes are already wired: saveReportInternally dispatches primary.schedule or saveReportDurable; districtReportReviewSave uses saveReportDurable; main input/change uses scheduleCurrent; startup skips legacy load in candidate; mandatory update uses primary.updateGate; submit uses flush/current durability, pinSubmission and recordReceipt; protected price refs are read from primary.priceReferences; legacy retirement is explicit and allowlisted. This is source audit, not proof of all callsites. See FINAL_CLOSURE.md and the acceptance ledger for remaining runtime checks. No changes to runtime routes in this batch.
