# Change matrix — Phase 1 partial

| File | Defect / change | Evidence |
|---|---|---|
| index.html | Legacy admission poll clipped retryAfterMs to 8000; now respects finite nonnegative numeric server hint and remaining deadline | 15 transport wait checks including long cooldown, cancellation, identity, legacy behavior |
| tests/ai-admission-wait-v54.7.test.cjs | Deterministic virtual clock and synthetic provider responses | 15 PASS |
| prepare-hosting.sh | New gate before hosting build | Source inspected; full hosting build NOT_RUN |
| docs/engineering/v54.7/* | Checkpoint and matrix | Source limitation documented |

No backend, credentials, quota limits, production files or stored user data changed. Prior preflight changes remain intact. Q01–Q17 and S01 require verified backend integration before certification; S02 and phase 2/3 acceptance remain NOT_RUN. Legacy transport checks provide partial evidence only.
