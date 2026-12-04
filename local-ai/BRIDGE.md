# MOIT Local AI Bridge — v56 Phase 2 (isolated)
Outbound HTTPS agent + durable reference relay. No publicly exposed port on the workstation.
The relay is a reference server-side component, not a deployed cloud endpoint.
One authorized device per relay, dedicated worker DB, one in-flight page at a time.
Trusted submit/status methods must only be called by an authenticated server deriving scope
from the session; never expose them as an unauthenticated API. Device token is separate
from user PINs and Gemini keys; provision random 256-bit base64url token in OS secret
storage, not GitHub, browser, or logs. Device is allowed to process all pilot scopes.
HTTPS transport rejects redirects and ambient proxies. A real endpoint requires a
TLS hosting adapter implementing POST /v56/pull and /v56/result, mapping the bearer token
to Relay.exchange, enforcing body limits before JSON parsing, strict JSON, no caching,
rate limits, and restricted logs. Google Apps Script ContentService redirects and storage
limits mean it is not a drop-in HTTPS relay. Do not configure a GAS URL as this endpoint.
No new paid hosting or production services have been selected.

Run (only after pilot endpoint exists):
```powershell
.\.venv\Scripts\python.exe bridge.py --db private/bridge.db --endpoint https://YOUR-APPROVED-RELAY-HOST --device cpu
```
Set MOIT_LOCAL_AI_DEVICE_TOKEN securely in the worker process environment beforehand.
Do not print it. The worker holds completed receipts, even when ACK is lost; no auto-purge.
Reference relay uses bounded SQLite, preserves source and result, stops admission at
capacity. Retention/archival policy and backup are prerequisites for production.
An interrupted running inference blocks new assignment until explicit operator recovery;
no automatic cross-device transfer or Gemini fallback on an uncertain result.
Raw model blocks must pass domain parsing, source matching and review before Sheets.
Existing Gemini route remains unchanged. No automatic routing yet.
CI runs stdlib fixture-only tests: two durable DBs, lost requests and acknowledgements,
scope and delivery binding, corruption, rejected credentials, and single inference.
Real HTTPS endpoint, actual PDF/image samples, production authentication, UI integration,
device/model warmup, performance and Arabic accuracy remain separate acceptance gates.

Worker-only WSGI adapter is provided in relay_http.py. It checks authenticated POST, HTTPS scheme, route, content type, encoding and length before reading. CI uses an actual loopback TLS server with an ephemeral OpenSSL test certificate and validates trust/hostname failures. This is not a production web server; the hosting adapter must set wsgi.url_scheme based on trusted TLS termination, not user-provided forwarding headers. No public endpoint or user-facing route is exposed by this code.
