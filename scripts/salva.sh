#!/usr/bin/env bash
# salva.sh "messaggio" percorsi...: commit e push dal flusso di GitHub. Se nel frattempo qualcuno ha caricato altro, si riallinea e riprova.
set -euo pipefail
git config user.name 'github-actions[bot]'
git config user.email '41898282+github-actions[bot]@users.noreply.github.com'
M="$1"; shift
git add -A -- "$@"
git diff --cached --quiet && exit 0
git commit -qm "$M"
for n in 1 2 3; do
  git push -q origin HEAD:main && exit 0
  sleep $((n * 5)); git pull -q --rebase --autostash origin main || { git rebase --abort || true; break; }
done
git push -q origin HEAD:main
