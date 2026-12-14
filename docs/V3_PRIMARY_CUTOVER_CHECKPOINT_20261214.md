# V3 primary cutover — checkpoint (2026-12-14)

Status: RC_WITH_BLOCKERS. This is an isolated implementation candidate, not a production release or a completed A01–A76/S01–S09 qualification.

## Implemented
- Explicit loopback-only primary mode `?v3Primary=1`; atomic IndexedDB draft/head writes, revision/generation CAS, stable tab identity, conflict branching and review, deferred autosave, readback, recovery export.
- Real editor save and evidence durability, compressed image Blob deduplication, update handoff via durable head; old writer protection; checkpoint and guarded scope changes.
- Exact legacy-source archiving and migration fence, original raw keys retained. New candidate writes stop on legacy-source mutation or ambiguous/corrupt migration. No retirement or cleanup.
- Integrated submit barriers, pinned immutable submission snapshots, receipt/source ledger before queue removal; existing durable queue retained. Full send/receipt and interrupted replay integration is not yet certified.
- Normal production path unchanged; no production deployment or server/Sheets/Apps Script/Firebase changes.

## Verified checkpoint
Code SHA `620d573e9b89301a03dee325864c7cf44f2f0640`: Actions [49380778062](https://github.com/abuhussam/moit-aden/actions/runs/49380778062), 9/9 jobs passed, including [primary browser test](https://github.com/abuhussam/moit-aden/actions/runs/49380778062/job/151978535301).

Equivalent fresh-origin fixture: 25 distinct saved versions, two identical actual compressed JPEGs; logical serialized UTF-8 + Blob bytes, not physical disk usage.

| Browser | Legacy report bytes | Candidate legacy report bytes | Candidate IDB logical bytes | Reduction | Explicit save + checkpoint P95 |
|---|---:|---:|---:|---:|---:|
| Chromium | 1,880,865 | 0 | 148,273 | 92.12% | 29.9 ms |
| Firefox | 1,965,969 | 0 | 149,455 | 92.40% | 38 ms |

Exact evidence, 25 versions, update wait/readback, reload, concurrent independent tabs and legacy-writer blocking passed. This is not the full 20-photo/3-cycle throttled matrix, not a measurement of migrated devices, and not last-input-to-commit timing.

## Newer work and blockers
- Later SHA `a2eac42381923de5e16b9c75e0c14ec8465e9bbc` includes receipt ledger and deferred DOM collection. Run [49381676757](https://github.com/abuhussam/moit-aden/actions/runs/49381676757) had a primary-test timeout in Firefox legacy photo-completion fixture. Chromium measurement passed. Root cause not established.
- New tests for transaction abort, explicit unsaved recovery, receipt idempotency/missing source, and legacy-origin transition at SHA `f4bdad51673849a47117d3fcd5526f64840d5c1d`; [49382301915](https://github.com/abuhussam/moit-aden/actions/runs/49382301915). No pass asserted until results are available.
- Remaining: complete migration and rollback/retirement proof on existing devices; old pending outbox records without pinned source; actual isolated end-to-end send/replay and receipt failure; all shift and async caller paths; full performance matrix and acceptance cases. Preserve old data until verified. No device-wide savings claim while legacy bytes remain.
- Release gate: no merge, no publish, no production changes, no deleting legacy keys. No final ZIP claim.
