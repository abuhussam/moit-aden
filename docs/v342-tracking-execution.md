# V3.4.2 candidate
Base / rollback: fc2c89d2d904d0d8dbbe9a0d7bd6424151b5a055. Branch feature/v342-smart-report-tracking-20261221.
No PR, merge, deployment or production writes.
G0: current normalization is last accepted row per directorate/date; timestamp and sentAt are mutually populated. Source field does not prove first accepted arrival; legacy zone-less stamps unverified. No backend modifications.
G1-G4: embedded core and daily/archive/performance UI; local optional analytical policy, default off. Existing export engines reused. Loaded cloud data only; no new fetch. Unknown on incomplete coverage.
G5: 26 synthetic assertions executed on pre-commit core logic in connector isolate. Committed tests still need CI readback. Browser, visual, actual export, full regression, before/after benchmark, production historical readback and packaging not yet verified. CANDIDATE, not FIELD_READY.
