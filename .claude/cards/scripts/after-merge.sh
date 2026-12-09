#!/usr/bin/env bash
# deploy_auto.after_merge hook: prepend one CHANGELOG.md entry for the batch's cards (titles from merge subjects).
# Usage: bash .claude/cards/scripts/after-merge.sh <ids,comma-separated>   cwd = main checkout on the batch branch.
# Last line AFTER_MERGE_OK (rc 0) or AFTER_MERGE_RED <why> (rc 1). AFTER_MERGE_DRY=1 prints the entry, no commit.
set -uo pipefail
export LC_ALL=C.UTF-8
f=CHANGELOG.md
red() { echo "AFTER_MERGE_RED $*"; exit 1; }
[ -f "$f" ] || red "no $f"
lines=()
IFS=, read -ra ids <<<"${1:-}"
for id in "${ids[@]}"; do
  [ -n "$id" ] || continue
  grep -qF "（${id}）" "$f" && continue   # rerun after a handoff: already logged
  s=$(git log --merges -1 --format=%s --grep="^Merge card/$id[:]" HEAD)
  t=${s#Merge card/"$id": }
  [ -n "$s" ] && [ "$t" != "$s" ] || continue   # no titled merge commit: nothing to say
  t=${t//\`/}   # docs.test treats `x.ts` as a file reference
  [ ${#t} -gt 100 ] && t="${t:0:99}…"
  lines+=("- ${t}（${id}）")
done
[ ${#lines[@]} -gt 0 ] || { echo "AFTER_MERGE_OK nothing new"; exit 0; }
entry=$(printf '## %s\n\n' "$(TZ=America/Los_Angeles date '+%Y-%m-%d %H:%M')"; printf '%s\n' "${lines[@]}")
[ -n "${AFTER_MERGE_DRY:-}" ] && { printf '%s\n' "$entry"; echo "AFTER_MERGE_OK dry"; exit 0; }
# Insert before the first dated heading (keeps the title and intro paragraph on top).
E=$entry awk '!done && /^## /{print ENVIRON["E"]; print ""; done=1} {print} END{if(!done){print ""; print ENVIRON["E"]}}' "$f" >"$f.tmp" \
  && mv "$f.tmp" "$f" || red "write $f"
git add -- "$f" && git commit -q -m "changelog: ${#lines[@]} cards (${1})" -- "$f" || red "commit $f"
echo "AFTER_MERGE_OK ${#lines[@]} lines"
