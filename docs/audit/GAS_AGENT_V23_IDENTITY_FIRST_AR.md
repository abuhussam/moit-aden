# Gas Registry V2.3 — identity first / الهوية أولاً
2026-12-14. Based on 76b4be0d6ebb47d074d6208cb5fa394b4d067029 (published V2.2).
Status: candidate; no production writes, main merge, or deployment.

## Actual production evidence before this change
User's operations UI showed 207/207 historical additions confirmed, followed by central readback of 354 agents (147 previous + 207). This is user-supplied evidence, not a fresh independent Sheets read. New additions and the remaining historical review totals must be recomputed against that live baseline; 147 review candidates were counted BEFORE those additions and are not a guaranteed remaining count.

## Policy
- Historical extraction only: valid name + recognized directorate required; secondary fields optional. Keep ADD/ENRICH_MISSING tickets and existing explicit status approval workflow.
- Allow-list of secondary issues: multiple/invalid addresses, multiple/invalid/shared phones, conflicting historical address/phone/notes/coverage, and coverage notes. Defer entire affected phone pair, rather than guessing a number or attaching a shared number. Existing nonempty values are preserved; new uncertain values stay blank. Non-conflicting missing fields may be enriched. No deletion or automatic merge.
- Invalid/ambiguous entity, generic report labels, mixed type, duplicate target, near-name/variant/collision, untrusted/unknown issue and cross-scope identity remain blocked. Named showrooms remain supported with explicit source evidence.
- Preserve original report evidence, signed source references with deferred fields/reasons, current revisions, authorization, batch writer and idempotency. Strict Excel and manual validation remain unchanged. New status never inferred from historical dispensing.
- UI shows deferred fields and missing phone/address, with the same central approval flow. No additional spreadsheet schema, properties, or setup.
- Editor-only preflightGasAgentV23: read-only counts by district, fresh historical plan, unique IDs, pending operations and existing fingerprint; no signed write tickets and no Gemini calls.

## Verification and handoff
Existing V2/V2.1/V2.2 suites: 43 + 16 + 27 pass. V2.3: 36 pass (pure planner and actual GAS route/batch code with mocked services, source revisions, replay, provenance, previous data retention, diagnostic lock). Offline upgrader separately executed against the previously supplied full V1 source transformed to V2.2 plus a user helper; generated result exactly matched cumulative V2.3 transformation, refused repeated/mismatched source. This is not an independent export of the deployed GAS code. Real native V2.3 and cross-device browser synchronization still pending.

1. Record current V2.2 preflight; take independent backup of Sheets and code.
2. Download offline upgrader; paste current complete V2.2 main .gs; generate and replace only that file. Exact anchors fail closed. No setup, activation or change to properties. Keep other files.
3. Save; run preflightGasAgentV23. Expect enabled=true, current count and fingerprint unchanged, uniqueIds equal count, pending=0. Review new counts. Update existing GAS deployment only after checking.
4. Merge only with user's approval; verify live frontend. Re-run historical preview; explicitly approve verified statuses; test one addition/enrichment and the district UI before a bulk batch.
5. Full backup/restore drill and cross-device synchronization remain unverified. No claim of full production certification.
