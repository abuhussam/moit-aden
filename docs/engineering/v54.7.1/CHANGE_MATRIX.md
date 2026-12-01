# Scope
| File | Change |
|---|---|
| sw.js | verified silent generation lifecycle, navigation and pinning, conservative cleanup |
| auto-update-v54.js | no prompt, no reload, no fetch wrapping |
| prepare-hosting.sh | SRI plus existing versioned query and build hash |
| tests/auto-update-v54.4.1.test.cjs | replace obsolete vote expectations with new invariants, preserve build checks |
| tests/silent-update-browser.cjs | actual Chromium/Firefox lifecycle, original legacy worker, synthetic data and API |
| .github/workflows/firebase-hosting-merge.yml | serialized live deployments, stale-head guard and manifest verification |
| .github/workflows/v5471-isolated.yml | isolated acceptance build/browser checks |
No changes to index.html, ops.html, backend, local report schema, APIs, AI engine or Firebase project configuration.
