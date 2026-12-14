# Protected contracts — source inventory only
Reference `c0432ca9cf03e66c24a0e3446e87c84309e9dce9`.
- index.html #moit567RecallPrices, recallPrices, validRecallScope, applyRecall, commitPriceBatch: preserve the price-only read_data requests, session, 60-day then all fallback, catalog matching, prior snapshot, animations, rollback and exact price semantics. Browser regression: tests/last-price-recall-browser-v56.7.cjs.
- #loadYesterdayPricesBtn: separate historical comparison and price reference path. Retain local references until all consumers verified.
- #openCloudHistoryBtn / modal: keep existing cloud/history flows unchanged. A66 requires actual before/after UI and request/response evidence.
- districtReportReviewSave, moitEvidenceDurableRow, moitPrepareMandatoryUpdate: keep synchronous contract until every caller is migrated with commit verification.
- gas_agent_v2 write/status/legacy offer, outbox, operationId, revision, SW, ops and backend not redesigned. Shared read change on index only. Existing 45s write scheduler retained deliberately, pending actual wakeup separation.
- No snapshots, browser traces, performance gates, or end-to-end equivalence collected yet. Do not use this inventory as PASS.
