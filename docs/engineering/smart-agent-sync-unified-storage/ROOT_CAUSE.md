# V3 — G0 static source audit (partial)
Base main SHA independently read: `c0432ca9cf03e66c24a0e3446e87c84309e9dce9`. Reference CI push 49356042245 success; deploy 49359256096 success (historical only, not V3 qualification).
 
## Confirmed by source at base
- index.html:3523–3535: registry in RAM, read requires local session but sends only action/directorate. 10365: directorate AND date changes unconditionally clear registry and increment request generation. 14331–14351: agent write worker performs another read every eligible cycle; 14411–14417: administration dialog performs independent authenticated read. These are three independent fetch paths, not evidence of server authorization.
- index.html:10542–10685: floating menu captures the filtered rows in click handlers; no async redraw when the registry arrives. 10602–10603: selection overwrites address/phone with empty string when registry value missing. 3724–3750 (check current line offsets on head): name handler can also clear phone. No change to historical rows authorized.
- index.html:4695–4711 and 4872–4957: JSON serialized and stored in scoped key and last-report key; baseline updated and manual history stores a further complete state, up to 25. Byte overhead plausible, not yet measured.
- index.html:3926–3939: image durability reads scoped localStorage synchronously and requires districtReportReviewSave()===true. Mandatory-update gate is synchronous. This coupling prevents replacing the storage primitive with a Promise in isolation.
- 6276–6287 / 6378–6402 on V3 first patch: report collects original snapshot spread plus current values; history restores raw data. Do not strip unknown fields.
 
## Unknown / not measured
No browser storage dump, no live server contract verified, no actual agent count verified, no browser baseline or performance measurements. Git CLI checkout failed DNS in sandbox; GitHub connector can read/write text. Do not infer backend permission from mock. No first-use no-PIN claim. No production API requests made.

## Batch 3 dropdown regression closure
Run 49371934524 showed FRESH, 2 rows, 2 choices and correct menu HTML, but menuOpen=false while focus remained in gas-agent input. Source had global capture scroll handler with unconditional closeGasAgentDropdown for non-menu scroll. Replacement repositions on scroll/viewport resize while anchor remains visible and scope valid. Browser test dispatches scroll with visible anchor and asserts open, delayed reply, name/phone lookup, explicit ID and session cancellation. Fix d880424b; 49374293926 all 7 jobs PASS, including Chromium/Firefox original UI. Additional focus/caret assertion in 30cd35a1d4fee7b7dcec784c7f98ebb63446c92a, https://github.com/abuhussam/moit-aden/actions/runs/49375926421. No change to backend authentication.
