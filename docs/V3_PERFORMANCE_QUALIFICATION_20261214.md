# V3 Performance TurboCore — qualification checkpoint

Candidate: 9d8cbdad960be245130bff347d81a995784bc09f, workflow 49388953132. Prior measured baseline: af381ddb7b87423291de049ffa0f616857d2b5e5, workflow 49387094189.
No production activation, deployment, backend, Sheets, Firebase, ops or protected-button changes.

## Findings and implementation
- Prior real-browser throttle benchmark: P95 autosave 1008.9–1150.3 ms (4x), 1415.3–1732.7 ms (6x). Fresh-origin logical report bytes 782748 → 211821 (72.94% reduction), not physical/migrated-device savings.
- Code audit found preparation decoded and hashed each distinct data URL on every save; each occurrence repeated byte matching, transactional get, restore get, blob decoding, SHA and encoding. New implementation bounds exact-content decode cache to 48 entries / estimated 8 MiB, verifies actual persisted blobs on every restore, deduplicates per occurrence without merging scope or digest collision slots, batches independent Blob validation, and retains exact transaction/readback checks. No persisted existence trust or altered schema. Cached committed serialized content removes repeated serialization of the durable side.
- Instrumentation records actual preparation, write transaction, readback, hash/attachment counts, cache size, collection, comparison, scheduling and commit timings. The new browser tests passed forced collision, cache reuse, and same-size corrupt stored Blob rejection on Chromium/Firefox.
- Old build fmtNum applies grouping; only old-display comparison allows correct thousands grouping of the same exact digits. All other fields and raw archive remain strict. Full rollback test remains required.
- Prior slow worker regression: Chromium timed out at 150000ms with WORKER_PROTOCOL silent-v4 after initial upgrade. Firefox passed. This is a separate blocker, not proof of a storage performance cause.
- Keep original performance thresholds, preserve recovery and pending operation guards, and no final ZIP/production switch merely because preview build succeeded.
- Retirement remains explicit in isolated candidate; former LocalStorage sources archived, not removed from field devices.
- A01–A76 and mandatory S01–S09 ledger now mirrors original contract text. Do not infer full acceptance from successful jobs; remaining cases have not been executed in full.
