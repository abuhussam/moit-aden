# Phase 1 backend integration — private candidate / NO-GO

The complete backend supplied by the owner was patched locally at 35 exact anchors. The runtime source and original production resource identifiers remain private; they are not committed to this public repository.

Offline evidence: 26 helper checks + 28 full-backend Node VM checks passed; syntax and exact-anchor patch checks passed; all tests rerun from the extracted candidate ZIP. 50 mock provider dispatches in the full-backend suite; zero real Gemini calls. Nested synchronous service doubles simulated 9 overlapping leases and 30 requests; this is not real Apps Script concurrency. Non-AI report/schema/permission code and dispatcher verified unchanged textually.

Strict scheduler defaults OFF. The new client contract requires timestamped stable request IDs, public-redacted classification and privacy attestation, authenticated capabilities/status/cancel, and an administratively approved free policy under shared authorized limits. Queue tickets have a 20s renewable lifetime and max 24; dispatch requires the client/source present. No automatic generation after an uncertain outcome. Privacy attestation alone is not proof of redaction. The candidate also enforces idle-key selection on the legacy path.

Next: phase 2 client integration, actual deployment-version verification, isolated Apps Script and browser tests. No production changes, no CI started, no billing changes. G0/G1 not certified; G2–G5 not complete. Keep strict scheduler OFF. Do not deploy the private candidate until the paired system passes acceptance.
