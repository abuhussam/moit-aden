# Regression status
Run 46755376424 passed source/build (including prepare-hosting unit suites), recovery, session sync, admin, actual PDF, full frontend, silent update, source equivalence. Run 46757190953 passed source/build then failed new library browser test; remaining steps SKIPPED. Current branch new fixes need exact-head campaign. No prior assertion removed. Production main and backend not edited.

## Run 46757943339
PASS source/build, optional-library browser, IDB storage-resilience browser, source equivalence. FAIL performance only (startup threshold). Downstream admin, report recovery, sync, PDF, full frontend and silent-update regression were SKIPPED for this commit. New workflow retains every hard gate and runs independent regression steps after source/build/tool success even if another gate fails. No main merge, Firebase change, backend write, Gemini call or production report used.

## Run 46760598526
PASS source/build, optional libraries, IndexedDB resilience, network/auth timeout, price equivalence, comparative performance, PDF/heap, phase1 recovery 48, phase2 sync 70, admin, real PDF 273, full frontend 117, silent update 78. FAIL only static CSS and exact v54.7.4 startup due shared readiness predicate timeout. Actual CSS parity and reference startup NOT RUN. Test-only correction; no assertion removed.

## Run 46812220676
PASS source/build, optional libs, IDB, network, price equivalence, exact production startup, PDF/heap, recovery, sync, admin, PDF, frontend, silent update. FAIL CSS cascade (font weight), phase2 Firefox startup 27.76% instead of 30%. Build-only correction pending browser evidence; additional strict cascade/fav icon checks. No tests removed.

## Run 46813768405
PASS all source/build, recovery, sync, network, comparative performance, PDF, admin, frontend and silent update gates. FAIL CSS exact parity Firefox solely quote serialization, and exact startup first-edit paint Chromium 140.7ms. Actual startup speed threshold passed both. Fix preserves CSS comparison and first-edit threshold. Local V8 exact loader unit and script parse passed; new full campaign pending.
