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
