# MOIT v56 — Local PaddleOCR-VL-1.8 qualification
Status: isolated candidate; no browser/GAS production routing enabled.
Official documentation: https://www.paddleocr.ai/latest/en/version3.x/pipeline_usage/PaddleOCR-VL.html

## تشغيل تجريبي على الجهاز المركزي
استخدم Python 3.11 في بيئة افتراضية، مع مجلد بيانات خاص خارج مجلد الويب. اختبر توفر عجلات التثبيت المناسبة لجهازك ونظامك. لا تثبت إصدار CPU وGPU في نفس البيئة.
```powershell
py -3.11 -m venv .venv
.\.venv\Scripts\python.exe -m pip install paddlepaddle==3.2.1 -i https://www.paddlepaddle.org.cn/packages/stable/cpu/
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m unittest -v test_worker
```
For CUDA 12.6, replace CPU package with the official paddlepaddle-gpu==3.2.1 wheel and cu126 index. Check device/driver compatibility first. Linux/WSL2 or official 3.8 GPU containers are alternatives; not all native Windows devices have been verified.
Run in local-ai with an existing private directory (example private/). Initial model downloads need internet and disk; actual inference uses local Paddle, not paid API.
```powershell
mkdir private
.\.venv\Scripts\python.exe worker.py --db private/queue.db submit --scope ADMIN --job pilot01 --page page1 --kind PUBLIC_GAS --file C:/Samples/page1.png
.\.venv\Scripts\python.exe worker.py --db private/queue.db run --device cpu --once
.\.venv\Scripts\python.exe worker.py --db private/queue.db status --scope ADMIN --job pilot01 --page page1
```
Use run without --once to keep model loaded; one active task per database. Prepared PNG/JPEG pages only: existing app PDF renderer can split PDFs in the future integration; do not label a multi-page PDF complete until every page is checked.
Status output contains source-derived content: keep private, never commit data or credentials. SQLite is not encrypted; restrict OS ACL, disk encryption and backups. The operator-only CLI is not a network API. Do not publish it via port forwarding.
If worker dies during inference, inspect status and stop all prior workers before explicit recover --scope ... --job ... --page ... --attempt N --confirm-worker-stopped. No automatic replay of uncertain tasks. Keep original source separately. Purge only after durable downstream receipt; exact receipt hash is SHA256 of canonical JSON (sorted keys, UTF-8, compact separators). Purged identities retain a bounded tombstone (no source/result text) to prevent duplicate inference; back up before reaching 10,000 retired identities. The 512 MiB application budget reserves result space for every queued task; SQLite overhead/WAL and actual free disk still require host monitoring.
No automatic remote commit, no local provider fallback until qualified. Raw model blocks are untrusted evidence; never render HTML without sanitizing, never fill missing values with zero. Domain mapping, cross-session recovery, device authentication, remote relay, actual samples, performance and real inference are separate acceptance gates. CI injects fixtures and never imports Paddle or downloads models. Initial model/device startup timing and per-page timing must be measured separately on actual equipment.

## Windows pilot package (phase 5; no live routing)
From the pinned development branch, run PowerShell in local-ai. The default invocation only checks readiness; explicit -Install installs into a per-user isolated environment under LOCALAPPDATA, not the web app. Choose CPU first unless NVIDIA CUDA 12.6 compatibility has been confirmed.
```powershell
.\Install-LocalAI.ps1 -Mode CPU
.\Install-LocalAI.ps1 -Mode CPU -Install
$root = Join-Path $env:LOCALAPPDATA 'MOIT\LocalAI-v56'
$py = Join-Path $root 'venv-cpu\Scripts\python.exe'
$db = Join-Path $root 'private\pilot.db'
& $py worker.py --db $db submit --scope ADMIN --job gas-pilot01 --page page-1 --kind PUBLIC_GAS --file C:/Samples/page1.png
& $py worker.py --db $db run --device cpu --once
& $py pilot.py export --db $db --scope ADMIN --job gas-pilot01 --kind PUBLIC_GAS --pages 1 --out (Join-Path $root 'private\gas-pilot01.json')
```
Use a fresh job ID and dedicated test database for each independent pilot. For multi-page documents supply every prepared PNG/JPEG as page-1, page-2, etc., run the existing durable worker until all pages complete, and export with the exact expected count. Export rejects missing, extra, purged, mixed-kind, corrupt, or incomplete pages; never overwrites an existing JSON file. Source images and credentials are not exported. Import the JSON with the matching original in the existing review UI; human comparison remains mandatory. Direct PDF rasterization in the Windows package, automatic remote gateway hosting, real runtime verification and model qualification are still pending. No CI model downloads or provider calls. Use GPU mode only after verifying the official driver matrix. Package readiness is not evidence of actual inference or accuracy.

## Direct PDF/image pilot admission
Use `pilot.py submit-document --db PATH --scope ADMIN --job unique-job --kind PUBLIC_GAS --file ORIGINAL.pdf`. All pages (max 30, 28 MiB original, 25M pixels/page) are rasterized locally at 240 dpi, then admitted in one transaction; oversized or unsupported inputs reject, never truncate. PNG/JPEG are verified and retained byte-for-byte. Run worker.py --db PATH run --device cpu (or gpu:0); export with pilot.py export and exact page count. The new envelope binds the original file SHA256 and ordered per-page receipt hashes; browser verification is required before import. Legacy manually prepared page exports remain unbound and require manual comparison. No automatic qualification. PDFium is pinned at 5.15.2; rendering fixtures install only PDFium and Pillow, never Paddle or model weights.

## One command (after explicit installation)
```powershell
.\Run-LocalAI.ps1 -File 'C:\Samples\gas.pdf' -Scope ADMIN -Kind PUBLIC_GAS -Mode CPU
```
For district forms use the exact district name as scope and select PUBLIC_GAS, PUBLIC_PRICES or PUBLIC_REPORT. Existing completed tasks export without new inference; an incomplete queued job resumes, but failed or uncertain running pages stop without replay. No other job is claimed. Output is never overwritten. The first actual model inference may download model weights; real runtime, accuracy and throughput remain unqualified until tested on the workstation. No cloud provider or report write is invoked. The 240 DPI preparation is an explicit pilot choice, not a proven optimal resolution.
