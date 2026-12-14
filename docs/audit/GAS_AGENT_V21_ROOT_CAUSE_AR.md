# V2.1 — Root cause correction and qualification (2026-12-14)

Status: RC_WITH_BLOCKERS. No production writes, no main merge, no Firebase or GAS deployment.

## Reproduction and changes
Source baseline 68264970b57d3232ae712070741d63f4cc3227d6. The preceding isolated deep suite reproduced 11 failures out of 14 edge cases (21/32 including the prior 18 merged-code cases). A locally regenerated GAS candidate from the user-supplied V1 source passed 32/32 with the same merged-code mock suite after the fixes. This is a Node VM mock, not native GAS. The production source was not independently exported.

| Root | Failed cases | Correction |
|---|---|---|
| Validation limited to V2 manual entry, type coercion in older routes | DEEP-01–04 | Shared writer checks fresh V2 operations before PREPARED; reject non-string names, invalid changed/new phones; keep unchanged legacy fields; preserve replay semantics. |
| Batch planning indexed current identities but not all final targets or source quality | DEEP-05–08 | Scoped near-name token cache, candidate comparisons, duplicate issue signatures, final-name collisions, newly shared-phone warnings. No fuzzy auto-merge. |
| Source checks existed only partially at the server/apply layer | DEEP-09–10 | Global reportId quarantine and strict calendar date parsing (text and spreadsheet serial); isolate invalid report rather than letting it poison the entire preview. |
| Readiness omitted device review sheet and could fall back to an older writer | DEEP-11 | Readiness requires review schema; explicit V2 activation fails closed if a dependency disappears. Intentional feature disable still permits legacy V1 operation. |
| Non-destructive existing behaviors | DEEP-12–14 | Re-tested without removing protections. |

Prior 43 automated tests pass in connector JS execution; new 16 ROOT tests pass. A new build gate runs all 16. The 32-case actual merged-code mock was executed locally on the exact matching patch and transformer blobs. Existing tests were not disabled; mocked readiness fixture was extended to include the newly required sheet.

## Live read-only preview
147 central entries and 147 unique IDs. 72 reports, 39 gas reports, 491 gas rows, 354 historical candidates, 94 excluded source rows. Corrected planning: 212 ADD, 142 REVIEW_CONFLICT. Previous preview had 214/140; two candidates in التواهي moved to review. No production data modified. Historical candidates still require explicit current approval, and all plans must be refreshed before use.

## Remaining release blockers
- Native GAS/Sheets isolated setup, original deployed-source reconciliation, backup/recovery and cross-device/browser tests; full A01–A52 not certified.
- Batch transport still sends status/apply per row; pure-plan performance improvements do not certify write throughput. 212 additions would imply up to 424 such requests on the old protocol.
- Signed UPDATE tickets still need stronger revalidation against newly introduced identity/phone conflicts in other agents before the write; current revision control protects target, not other identities.
- Review pending/error retry UX, actual 147/500/1000 IO performance, and test rollback on LAB; no claim that local tests establish field SLA.
- No PR because repository PR workflow automatically publishes a Firebase preview, contrary to current no-publish instruction.

Source-only correction; do not treat it as production certification. Use separate explicit approvals for deployment and historical data.
