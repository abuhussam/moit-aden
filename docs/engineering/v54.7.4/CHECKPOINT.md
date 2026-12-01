# v54.7.4 checkpoint — candidate / NO-GO
Base cb02c2d3c9f6e0270a6a988606b64ee573163911; checked-in backend d556b0824ff50f888431f91f9dc880e2430ce2f9. Backend and production unchanged. Actual deployed script not verified.

Confirmed: existing render always masks PIN, admin_get_dir_pins returns CONFIGURED/empty only in checked-in source; no verified secure reveal contract. PIN reveal BLOCKED. Do not enable reveal by guessing fields or endpoints. Separate owner-approved backend proposal: explicit administrative reauthentication, short-lived one-use scoped reveal authorization, rate limiting, auditing without values, no caching, explicit UI opt-in and clearing on close/background/30s/session expiration. No proposal applied.

Scope: ops.html admin panel only; authoritative PIN status, no raw PIN fallback, independent list loading, session/modal epoch guards, single-flight per group, bounded requests, safe fixed errors, strict key list/count/mask validation, unknown vs zero vs stale, capability-dependent toggle, nine-key cap preserved. No automatic write retry. No change to district/PDF, analytics, AI engine, worker, hosting configuration or backend.

Pre-commit V8: v54.7.4 contract PASS; parsed scripts: 2; 13 assertions passed against candidate source using assertion adapter. Browser, full regression, deployed backend and package SHA256 NOT RUN. Synthetic only, no production requests. Protected blobs: index.html 4aeb1519657d6ff0aa7167f5fb4b5f1900ee010f; sw.js b2eed8d10223f78b792a6038e00a8b646ba4f06a; ai-client-v54.7.js 32b75202a0492c5870685d0b1fb444af7934f121; analytics-v54.js 009e38e7fa90a15ee72c44f28fd4af0c9a4270e6; auto-update-v54.js 875b3b6fff95f9b2aae23309477a83c59f45ee5f; firebase.json d28ef756fbef415cd586e5531eb111d31e3ec12b.

Next: full browser and regression acceptance on exact branch head; deployed backend read-only verification by owner; no merge without explicit approval. Rollback: discard branch; main unchanged.

## Lifecycle checkpoint
v54.7.4 contract PASS; parsed scripts: 2
v54.7.4 lifecycle PASS: deduplication, stale response, timeout, failure, auth and write no-retry
38 cumulative V8 assertion checks on this candidate, including simulated deferred requests/timers and auth refusal; not a real-browser result. Added protection for late audit response and modal existence; explicit AUTH_REQUIRED/FORBIDDEN locks panel. CI and live validation still pending.

## CI acceptance setup
Added full-page Chromium/Firefox admin suite at 360, 390, 768 and 1440 widths using only synthetic Apps Script responses and intercepted requests; includes real login UI, status/count, legacy/modern capabilities, invalid/empty/network results, repeated reads, stale close, synthetic add/remove/toggle/PIN save and expiry. New isolated branch-only workflow retains full prior PDF/real frontend/silent-update gates, checks protected SHA256 against base, and produces one exact tested ZIP if successful. Browser script parsed in V8; actual browser and full CI results pending. No PR or live deployment performed at this checkpoint.
