# P1 draft recovery — checkpoint 01 (RC_WITH_BLOCKERS)

Baseline: a570ea46c56042854ca97e50fca4f039e06a8ef7. Source blob: 345574de62117322ea452fc5e749d813b04acb85. Branch: hotfix/p1-draft-storage-recovery-20261213.
No merge or deployment authorized. Existing pull-request workflow automatically deploys a Firebase preview, so a PR must not be opened until the user authorizes that preview or an approved no-deploy gate is established.

## Evidence
The exact baseline code gives each document a UUID, preserves unmatched last-report pointer events as unique legacy UUID keys, and enumerates all scoped copies. If a writer overwrites its scoped key before another document processes the earlier pointer event, the earlier distinct snapshot no longer matches a current key. Repeated delayed events can produce hundreds of legacy copies. The deterministic fixture tests this mechanism; the actual field devices and their raw exports were not accessible. The 10 MiB label is estimated storage usage, not a confirmed browser quota.

## This checkpoint
- Read-only v2 rescue export includes the live form, pending conflicts, scoped raw values, legacy pointer, saved history, V40 and session update handoff. It does not export authentication keys or claim to include the outbox; the existing outbox export remains separate.
- Rescue shortcut on failed saving / conflict; file generation is not download confirmation.
- Render stored copies in batches of 40. Skip redundant preservation of an unindexed legacy pointer only when its exact functional content equals the form being saved; the existing verified save still runs before pointer overwrite.
- Existing conflict, update, submission and outbox safety remains; no storage deletion, no schema migration on application startup. This does NOT cure full-storage conditions on its own.
- G0 partial; G1 partial; G2-G4 not implemented in application; G5 partial; G6 pending. No physical device access, no full repository clone in local runtime, Chromium navigation blocked by local execution environment. No D01-D48 full PASS may be inferred from targeted fixture tests.
- Next: implement async durable primary store across every synchronous save caller, safe legacy migration and recovery, scope-specific conflict state, update/submit gates, full browser and field tests. Preserve old raw sources until transaction and read-back verification. Do not deploy this checkpoint as an approved fix.
