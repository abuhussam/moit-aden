# v54.9 Direct commodity catalog — checkpoint
Baseline: 2e8d46bc94889b8f1815f13ede7435dcffccbda9 (v54.8.1).
## Scope and decisions
89 active entries. 10 new package IDs (r11,r12,o11-o14,f13-f15,s13), s7/s8 retired, s9 unchanged, f4-f6 and m11/m12 names updated with same IDs. One priceCatalogRevision marker in report extraData and local baseline prevents legacy prices of renamed/new items from appearing as new values; no historical catalog or database migration. New and changed editor fields initialize 0. Zero is excluded from positive price statistics. Existing raw reports and immutable queued operations are not changed. Old reports are intentionally rendered using the active catalog under the owner's simplified requirement; values of renamed items without the marker are not relabeled. Existing backend supports arbitrary valid price IDs and retains extraData; no Apps Script change. BASKET unchanged.
## Verification
80/80 contract assertions executed against exact candidate sources in JS isolate: catalog identity, retired ID handling, legacy reset, untouched data, statistical denominator, local structured/legacy OCR and local query planner. Inline scripts parsed (5 index / 2 ops).
CI: full real browser and regression campaign added. Do not merge until successful and approved. Real GAS authenticated production smoke and physical devices NOT RUN; no production mutation.
## Rollback
Prior main remains unchanged. Do not clear browser data or outbox. Export drafts/pending operations before any rollback. A rollback to v54.8.1 cannot render new IDs and could treat reused IDs under their former labels; avoid submitting from older UI.

## Follow-up integration
Embedded Excel aggregator also filters unmarked changed IDs. Compact workbook and CSV imports match exact names/units; observed affected items appear in WhatsApp reports. Operations normalization preserves local provenance. Retained the original phase-2 performance reference for the pre-existing baseline efficiency contract; do not compare two already optimized readers as if one were the unoptimized control.
