# Controlled performance baseline
Base v54.9.6 bc9197a. Deterministic JavaScript mock using actual fetched source: 8 concurrent online/focus/pageshow events with delayed register; 8 registration calls before resolution, 9 including late load. Candidate: 1 before and after late load (87.5% reduction during burst, 88.9% including late load). One registration rejection followed by online event: candidate total 2, one successful update. No live network or browser measured. P95, Sheets calls, memory, LCP, INP, CLS: NOT_TESTED/BLOCKED. No extrapolation to live speed.

## Additional controlled fixture measurements
8,000 synthetic reports: 31,996,001 old findIndex comparisons vs 8,002 new input iterations; output equality. Same OCR job duplicate invocation: two mock sends before, one after; tests with 8/16/32 repeated invocations passed. No live P95/heap/Sheets measurements, no user-facing speed ratio inferred.
