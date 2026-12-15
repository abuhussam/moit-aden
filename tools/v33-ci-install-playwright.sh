#!/usr/bin/env bash
set -euo pipefail
# APT signature checks remain enabled. Playwright installs only Ubuntu
# libraries; an unrelated third-party Microsoft runner-image repository
# returned HTTP 403 before the tests could start (run 49614621796).
log="$(mktemp)"
trap 'rm -f "$log"' EXIT
if npx playwright install --with-deps "$@" 2>&1 | tee "$log"; then exit 0; fi
# Do not retry application failures, arbitrary download errors or signing errors.
if ! grep -Eq 'https://packages\.microsoft\.com/ubuntu/24\.04/prod/.*403[[:space:]]+Forbidden' "$log"; then
  echo 'PLAYWRIGHT_SETUP_FAILED: not the known unrelated APT 403' >&2
  exit 1
fi
# Disable only dedicated Microsoft APT source files on this ephemeral runner.
# Mixed files, Ubuntu mirrors, keys, signatures and all other sources remain untouched.
sudo python3 - <<'PY'
from pathlib import Path
import re
base=Path('/etc/apt/sources.list.d')
target='https://packages.microsoft.com/ubuntu/24.04/prod'
changed=[]
for p in sorted(base.iterdir()):
    if p.suffix not in ('.list','.sources') or not p.is_file() or p.is_symlink():
        continue
    text=p.read_text()
    if target not in text:
        continue
    urls=re.findall(r'https?://[^\s#]+', '\n'.join(l for l in text.splitlines() if not l.lstrip().startswith('#')))
    if not urls or not all(u.rstrip('/')==target for u in urls):
        continue
    backup=p.with_name(p.name+'.v33-ci-disabled')
    if backup.exists(): raise SystemExit('Existing disabled source: '+str(backup))
    p.rename(backup)
    changed.append(str(p))
if not changed:
    raise SystemExit('No dedicated Microsoft source found; refusing broad APT changes')
print('PLAYWRIGHT_APT_403_MITIGATION',changed)
PY
npx playwright install --with-deps "$@"
