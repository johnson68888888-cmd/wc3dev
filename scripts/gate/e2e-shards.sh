#!/usr/bin/env bash
# Sharded e2e: one Playwright shard per idle executor (scripts/gate/remote.sh), blob reports merged here into one.
#
#   GATE_REMOTE=<name=ssh,…> bash scripts/gate/e2e-shards.sh [playwright test args…]
#
# Hosts: `remote.sh --idle` (best first), at most GATE_E2E_SHARDS of them (default all idle). Shard i of N runs on the
# i-th host in the gate container: `npm run build`, then `npx playwright test --shard=i/N` (GPU executors: real iGPU,
# adapter asserted, see remote.sh). @perf tests are left out (--grep-invert @perf): they measure one host's load and
# fail on known over-budget numbers; run them with `remote.sh npx playwright test @perf`.
# Output: per-shard logs and blobs in GATE_E2E_OUT (default test-results/shards), the merged `line` report on stdout,
# the merged HTML report in playwright-report/. rc 0 only when every shard ran and passed and the merge succeeded;
# no idle executor, or a shard that could not run remotely (no local fallback): rc 75.
{ # whole file in braces: safe against in-place edits while running
set -uo pipefail

# in the container: build, run one shard, print its blob report base64 on stdout (everything else goes to stderr)
shard() { # <i> <n> [playwright args…]
  local i=$1 n=$2 blob rc
  shift 2
  blob=$TMPDIR/e2e-blob-$i.zip
  rm -f "$blob"
  npm run build >&2 || return 1
  PLAYWRIGHT_BLOB_OUTPUT_FILE=$blob npx playwright test --shard="$i/$n" --reporter=blob,line --grep-invert @perf "$@" >&2
  rc=$?
  [ ! -f "$blob" ] || base64 "$blob"
  return $rc
}

main() {
  local root out hosts=() h n i rc=0 r
  root=$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd -P)
  cd "$root" || exit 2
  while IFS= read -r h; do [ -z "$h" ] || hosts+=("$h"); done < <(bash scripts/gate/remote.sh --idle)
  n=${#hosts[@]}
  case ${GATE_E2E_SHARDS:-} in '' | *[!0-9]* | 0) ;; *) [ "$n" -le "$GATE_E2E_SHARDS" ] || n=$GATE_E2E_SHARDS ;; esac
  [ "$n" -gt 0 ] || { echo "e2e-shards: no idle executor in GATE_REMOTE='${GATE_REMOTE:-}'" >&2; exit 75; }
  out=${GATE_E2E_OUT:-$root/test-results/shards}
  rm -rf "$out" && mkdir -p "$out/blob" || exit 2
  echo "e2e-shards: $n shards on ${hosts[*]:0:$n}" >&2
  for ((i = 1; i <= n; i++)); do
    (
      GATE_REMOTE=${hosts[i - 1]} GATE_REMOTE_FALLBACK=fail bash scripts/gate/remote.sh \
        bash scripts/gate/e2e-shards.sh __shard "$i" "$n" "$@" > "$out/$i.b64" 2> "$out/$i.log"
      echo $? > "$out/$i.rc"
    ) &
  done
  wait
  for ((i = 1; i <= n; i++)); do
    r=$(cat "$out/$i.rc" 2> /dev/null || echo 75)
    base64 -d < "$out/$i.b64" > "$out/blob/report-$i.zip" 2> /dev/null && [ -s "$out/blob/report-$i.zip" ] ||
      { rm -f "$out/blob/report-$i.zip"; [ "$r" -ne 0 ] || r=75; }
    echo "e2e-shards: shard $i/$n on ${hosts[i - 1]} rc=$r log $out/$i.log" >&2
    [ "$rc" -ne 0 ] || rc=$r
  done
  # the config's root rebases the executors' checkout paths onto this one
  PLAYWRIGHT_HTML_OPEN=never npx playwright merge-reports -c playwright.config.ts --reporter=line,html "$out/blob" ||
    { [ "$rc" -ne 0 ] || rc=1; }
  echo "e2e-shards: rc=$rc" >&2
  exit "$rc"
}

if [ "${1:-}" = __shard ]; then
  shift
  shard "$@"
  exit
fi
main "$@"
}; exit $?
