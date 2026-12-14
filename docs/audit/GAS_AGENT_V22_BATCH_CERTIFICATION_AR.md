# Gas Registry V2.2 — batch qualification checkpoint (2026-12-14)
Status: RC_WITH_BLOCKERS. Based on V2.1 5e9f4f2691c8c0f636dbc1aafba9364ea77cc4e7; no deployment, PR, main merge, or production write.

## Implemented
- Authenticated admin batch route, max 20 signed approved operations per request; preflight all rows, validate scope and base revision, reject global newly shared phone and scoped name conflicts; no fuzzy merge or delete. Existing shared numbers remain untouched unless changed.
- Contiguous Sheets setValues runs for registry and journal; durable PREPARED journal stores before/after, source refs and actor, then registry readback, then COMMITTED readback. No claim of cross-sheet ACID.
- Same operation IDs and hashes support idempotent replay, including a lost response after preparing or after registry writes. Existing unrelated PREPARED blocks new batch. Legacy writer receives shared identity guards before its PREPARED write and before resumed mutation.
- Browser outbox retains original approved tickets in IndexedDB, locks tabs, sends batches instead of status/apply per row, validates all receipts and resumes on reconnect when dialog is open. Explicit preflight rejection of entirely new operations is distinguishable from uncertain writes; uncertain operations stay pending.
- Differential before/after backup and compensating restoration of a committed update as a new signed revision; no deletion of additions and no overwrite of later edits. Historical references record report ID, revision, date, row/page and observed fields where source values match; report revision/scope checked on new historical application.
- Planner now flags newly shared phones across directorates consistently with writer. This is conservative review, not a finding of fraud or a merge. V2.1 preview 212 ADD /142 REVIEW cannot be reused for approval.

## Actual checks before push
Executed V2 43 PASS (plus one metric), V2.1 16 PASS, V2.2 27 PASS using connector JavaScript execution with mocked Sheets/auth boundary. Includes grouped writes, loss after journal/registry, exact replay, conflicting phones, stale revision, cross-scope historical source, preservation, compensating restore, later-update refusal, server reconstruction without browser tickets and legacy PREPARED update recovery. Syntax checks on patch and UI. CI configured for isolated branch, no deployment. No native GAS or browser claim.

## Remaining gates
- Reconcile original deployed GAS source with guarded transformer; qualify native isolated GAS/Sheets and full backup/export/restore rehearsal. Same-script lock only; external spreadsheet editors/scripts must be excluded from LAB writes or operationally controlled. Verify actual text/date formatting and range write/readback behavior.
- Browser visual/device/session/reconnect and cross-device recovery; automatic resume uses the original outbox; explicit admin recovery also reconstructs previously PREPARED operations from durable journal after checking their exact hashes and pending IDs; native cross-device behavior remains untested. Confirm rejected batch UX and intentional restore flow.
- Native performance 147/500/1000, concurrent native requests and interruption tests; audit all acceptance A01–A52, refresh read-only production preview using updated global phone rule. No historical application without separate explicit approval.
- Differential history is not a complete independent backup. A separate spreadsheet backup and native recovery drill are mandatory before production; no auto deletion of new additions. Do not certify as fully transactional.
- No PR because existing PR workflow deploys a preview.
