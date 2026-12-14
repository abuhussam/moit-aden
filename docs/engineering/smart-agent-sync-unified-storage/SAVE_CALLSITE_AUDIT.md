# Initial save callsite audit
Base c0432ca9cf03e66c24a0e3446e87c84309e9dce9. Partial source reading only.
- saveReportInternally / persistScopedDraft: synchronous JSON, readback and boolean; last report and baseline.
- districtReportReviewSave: returns saveReportInternally boolean; image consumer requires ===true and readback in moitEvidenceDurableRow.
- price batch integration uses save result to roll back on failure; do not turn boolean into a Promise.
- moitPrepareMandatoryUpdate: synchronous gate, pending evidence, queue, report and export barriers; preserve handoff.
- Need complete callsite enumeration and actual browser tests before async cutover. No changes to these callsites in first G1 patch.
