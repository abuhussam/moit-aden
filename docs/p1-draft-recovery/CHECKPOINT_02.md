# P1 checkpoint 02 (RC_WITH_BLOCKERS)
Base checkpoint ff4c201045aa50478d618d21068f885f3b88a9bb, original main a570ea46c56042854ca97e50fca4f039e06a8ef7.
- Existing LocalStorage save contract stays synchronous to preserve all existing callers. This is NOT the completed IndexedDB-primary draft engine.
- New independent IndexedDB archive preserves exact raw snapshots and origin provenance; exact comparison follows fingerprint lookup. Unmatched legacy storage events are staged there, verified after commit, with original LocalStorage fallback and in-memory pending protection.
- The emergency reclaim button requires the operator to verify a backup and secure/close other tabs. It archives all listed recovery sources, then releases only legacy UUID keys after exact read-back. Never touches writer keys, pointer, history or outbox. New UI can read and restore device-origin archives. Old clients cannot read the new archive; do not reclaim while any old client is open.
- Imported v1/v2/archive files are quarantined for review/download, never applied or sent automatically; full validated import-to-form remains a blocker.
- 350ms autosave coalescing, 2s max wait, immediate change/explicit save, dirty/pagehide/update/submit guards. Scope-specific pending guard; current pointer must still be durably protected.
- No automatic migration/reclaim, no stable ID across reopen, no canonical timestamp-only dedup, no production validation. Complete G2-G4 and D01-D48 remain open; use only as isolated candidate.
- No merge or PR (PR workflow deploys preview); no production deployment.
