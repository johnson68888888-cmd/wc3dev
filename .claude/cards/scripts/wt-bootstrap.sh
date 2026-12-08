#!/usr/bin/env bash
# Card worktree bootstrap (config repos[].bootstrap; run in the new worktree root after it is created).
# New worktrees have no node_modules (not in git). Install from the shared ~/.npm cache only (--prefer-offline):
# no per-card download. Existing node_modules (lock unchanged) is left alone. Last line WT_BOOTSTRAP_OK.
{
set -uo pipefail
for d in /usr/local/bin "$HOME/.local/bin"; do case ":$PATH:" in *":$d:"*) ;; *) PATH="$d:$PATH" ;; esac; done
root=$(git rev-parse --show-toplevel 2>/dev/null) || { echo "WT_BOOTSTRAP_FAIL not in a git repo: $PWD"; exit 2; }
cd "$root" || exit 2
# docs/CODEMAP.md is untracked and generated: refresh it in every worktree (needs node only, not node_modules)
if [ -f scripts/codemap.ts ]; then node scripts/codemap.ts >/dev/null 2>&1 || echo "WT_BOOTSTRAP_WARN codemap rc=$?"; fi
[ -f package-lock.json ] || { echo "WT_BOOTSTRAP_OK no package-lock.json"; exit 0; }
stamp=node_modules/.wt-lock
want=$(git hash-object package-lock.json)
if [ -d node_modules ] && [ "$(cat "$stamp" 2>/dev/null)" = "$want" ]; then
  echo "WT_BOOTSTRAP_OK node_modules up to date"; exit 0
fi
npm ci --prefer-offline --no-audit --no-fund || { echo "WT_BOOTSTRAP_FAIL npm ci rc=$?"; exit 1; }
echo "$want" > "$stamp"
echo "WT_BOOTSTRAP_OK"
}; exit $?
