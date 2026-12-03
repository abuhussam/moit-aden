# Phase 1 root causes and candidate mitigations
| Area | Evidence in owner-supplied Code.gs / client | Candidate mitigation | Proof / residual risk |
|---|---|---|---|
| Legacy bypass | ai547Enabled_ OFF admits legacy without ai547Policy_ | fail-closed entry and reservation; explicit approved configuration digest | helper mock checks; full private source integration blocked; do not deploy |
| Provider deadline | gemini_ checks elapsed before fetch; client has shorter wall deadline | stable aiDeadlineAt on strict envelope; bounded timeoutSeconds + no redirects | client tests; real GAS parameter behavior unverified |
| Unknown outcomes | legacy retries 5xx; same session scope in receipt | remove 5xx retry; preserve uncertain outcome; bounded directorate/request dispatch fence persisted under reservation lock | synthetic patch and helper tests; full crash/concurrency LAB blocked |
| Privacy | client attestation alone is not proof of redaction | exact approved public-payload digest scoped to directorate, temporary LAB-only mechanism | helper tests; not a production redactor; no arbitrary cloud payloads |
| Admin tests | authorizeAndTestGemini generates; listing is provider call | read-only manual diagnostic; separately approved model listing only | mock helper checks; full VM pending |
| Telemetry | daily aggregate lacks classified failures | measured failure source histogram + unknown outcome count; historical missing counters remain null | helper checks; UI integration deferred |
| Lock contention | single ScriptLock protects reports and scheduler | reuse short reservation lock; new helper never fetches inside lock; do not move report writes | report lock reduction and live contention profiling remain BLOCKED |
| Capacity and receipt lifetime | bounded Properties, 20s ticket, 120s strict ID; cache eviction | expiring dispatch fence bounded 7500 bytes; preserves strict freshness and blocks replay | queue/receipt redesign, fair scheduling and persistent result recovery in phase 2; not solved yet |
| Data integrity | doPost and report/PIN/evidence functions private | patch generator requires PIN-reveal baseline; checks prefix and dispatcher unchanged | synthetic fixture only, actual private input still required |

Google official UrlFetch reference documents timeoutSeconds; LAB runtime verification remains necessary. Google project-level limits and free-plan policy are not inferred from key count or model listing.
