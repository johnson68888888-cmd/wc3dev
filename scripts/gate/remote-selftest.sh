#!/usr/bin/env bash
# Live selftest of scripts/gate/remote.sh against real executors; last line REMOTE_SELFTEST_OK.
#
#   GATE_REMOTE=<name=ssh,… (two or more)> bash scripts/gate/remote-selftest.sh
#
# Executor side uses its own base /var/tmp/cards-gate-wc3dev-selftest (real slots and caches untouched); local state in
# a temp dir; both removed at the end. Covers: unset GATE_REMOTE runs locally; executor run returns output and rc as is;
# all hosts down → REMOTE_FALLBACK (rc 75 with GATE_REMOTE_FALLBACK=fail); loadavg over the limit → next host / fallback;
# load-based pick with pins; Node mismatch → error with the fix + fallback; no leftovers; cache/slot-dir cleanup.
# Scheduling cases that need no executor: remote-sched-selftest.sh.
set -uo pipefail

ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd -P)
R=$ROOT/scripts/gate/remote.sh
TB=/var/tmp/cards-gate-wc3dev-selftest
T=$(mktemp -d)
step=0 total=8
names=() sshs=()

fail() { echo "FAIL: $*" >&2; echo "REMOTE_SELFTEST_FAIL"; exit 1; }
ok() { step=$((step + 1)); echo "PROGRESS $step/$total ok: $*"; }
has() { grep -qF -- "$2" "$1" || fail "$3: $1 lacks '$2': $(tr '\n' ' ' < "$1" | cut -c1-400)"; }
hasnt() { ! grep -qF -- "$2" "$1" || fail "$3: $1 must not contain '$2'"; }
rsh() { ssh -o BatchMode=yes -o ConnectTimeout=10 "$@"; }
cleanup() {
  local s
  for s in ${sshs[@]+"${sshs[@]}"}; do rsh "$s" "rm -rf $TB" < /dev/null > /dev/null 2>&1; done
  rm -rf "$T"
}
trap cleanup EXIT

IFS=, read -r -a v <<< "${GATE_REMOTE:-}"
for e in ${v[@]+"${v[@]}"}; do
  e=$(printf %s "$e" | tr -d ' ')
  [ -n "$e" ] || continue
  case $e in *=*) names+=("${e%%=*}") && sshs+=("${e#*=}") ;; *) names+=("$e") && sshs+=("$e") ;; esac
done
[ ${#names[@]} -ge 2 ] || fail "GATE_REMOTE needs two or more executors (host switch cases), got: ${GATE_REMOTE:-empty}"
A=${names[0]} AS=${sshs[0]} B=${names[1]} BS=${sshs[1]}
for s in "$AS" "$BS"; do rsh "$s" "rm -rf $TB && mkdir -p $TB" < /dev/null || fail "cannot reach $s"; done

run() { # <name> <want rc> [VAR=value…] -- <cmd…>: run remote.sh with its own state dir and card; output in $T/<name>.out/.err
  local n=$1 want=$2 rc
  shift 2
  local envs=()
  while [ "$1" != -- ]; do envs+=("$1") && shift; done
  shift
  mkdir -p "$T/st.$n"
  (cd "$ROOT" && env GATE_REMOTE_BASE=$TB GATE_REMOTE_STATE="$T/st.$n" GATE_CARD="selftest-$n" ${envs[@]+"${envs[@]}"} \
    bash "$R" "$@") > "$T/$n.out" 2> "$T/$n.err"
  rc=$?
  [ "$rc" = "$want" ] || fail "$n: rc=$rc, want $want; stderr: $(tail -n 5 "$T/$n.err" | tr '\n' ' ')"
}

# 1. GATE_REMOTE unset: runs locally as is, no executor contacted
run local 3 GATE_REMOTE= -- bash -c 'uname -s; exit 3'
has "$T/local.out" "$(uname -s)" local
hasnt "$T/local.err" "gate-remote:" local
hasnt "$T/local.err" REMOTE_FALLBACK local
ok "unset GATE_REMOTE runs locally (rc=3 as is)"

# 2. executor run: output and rc come back as is
run remote 1 GATE_REMOTE="$A=$AS" -- bash -c 'echo out-$(uname -s); echo err-x >&2; exit 1'
has "$T/remote.out" out-Linux remote
has "$T/remote.err" err-x remote
has "$T/remote.err" "REMOTE_HOST=$A " remote
hasnt "$T/remote.err" REMOTE_FALLBACK remote
run remote0 0 GATE_REMOTE="$A=$AS" -- bash -c 'test "$(uname -s)" = Linux'
has "$T/remote0.err" "REMOTE_HOST=$A " remote0
ok "ran on $A, rc=1/0 returned as is"

# 3. all executors down: REMOTE_FALLBACK then local run; GATE_REMOTE_FALLBACK=fail: no run, rc 75
run down 4 GATE_REMOTE=nohost=gate@192.0.2.1 GATE_REMOTE_CONNECT_TIMEOUT=3 -- bash -c "uname -s; exit 4"
has "$T/down.err" "REMOTE_FALLBACK nohost unreachable" down
has "$T/down.out" "$(uname -s)" down
run downfail 75 GATE_REMOTE=nohost=gate@192.0.2.1 GATE_REMOTE_CONNECT_TIMEOUT=3 GATE_REMOTE_FALLBACK=fail -- bash -c "echo ran-locally"
has "$T/downfail.err" "REMOTE_NOFALLBACK" downfail
hasnt "$T/downfail.out" ran-locally downfail
ok "all down → REMOTE_FALLBACK local run / fail mode rc=75"

# 4. loadavg over cores*0.75: A fakes 999, B fakes 0 → B with the reason; both over → fallback with the reason
rsh "$AS" "echo '999.00 999.00 999.00 1/1 1' > $TB/loadavg.override" < /dev/null || fail "writing $A loadavg override failed"
rsh "$BS" "echo '0.00 0.00 0.00 1/1 1' > $TB/loadavg.override" < /dev/null || fail "writing $B loadavg override failed"
mkdir -p "$T/st.load"
echo "$A" > "$T/st.load/aff.selftest-load"
run load 0 GATE_REMOTE="$A=$AS,$B=$BS" -- true
has "$T/load.err" "REMOTE_HOST=$B " load
grep -q "picked $B(.*$A=[0-9.]*(la 999.00/[0-9]*c slots [0-9]*/[0-9]*[a-z ]* busy)" "$T/load.err" ||
  fail "load: pick line does not mark $A busy: $(grep picked "$T/load.err")"
rsh "$BS" "echo '999.00 999.00 999.00 1/1 1' > $TB/loadavg.override" < /dev/null || fail "writing $B loadavg override failed"
run loadall 0 GATE_REMOTE="$A=$AS,$B=$BS" -- true
has "$T/loadall.err" "REMOTE_FALLBACK" loadall
has "$T/loadall.err" "$B busy (loadavg 999.00 >" loadall
hasnt "$T/loadall.err" "REMOTE_HOST=" loadall
rsh "$AS" "rm -f $TB/loadavg.override" < /dev/null
rsh "$BS" "rm -f $TB/loadavg.override" < /dev/null
ok "loadavg over the limit: ${A}→${B} / all over falls back, reasons printed"

# 5. load-based pick (loadavg override per host core count; PEER_GLOB points nowhere so real peers do not count):
#    A busy B idle → B, pinned; pin slightly busier (≤0.25) → still pin; pin much busier → B, pin kept; one down → skipped
setla() { # <ssh> <factor>: loadavg = factor*cores on SSD; drop last (warm would zero the loadavg)
  rsh "$1" "rm -f $TB/last && echo 0 > $TB/rota.override && awk -v f=$2 -v n=\$(nproc) 'BEGIN { printf \"%.2f 1.00 1.00 1/1 1\\n\", f * n }' > $TB/loadavg.override" < /dev/null ||
    fail "writing $1 loadavg override failed"
}
LB=(GATE_REMOTE="$A=$AS,$B=$BS" GATE_REMOTE_PEER_GLOB=/nonexistent-gate-peer/x GATE_CARD=ST-load)
mkdir -p "$T/st.lb1"
setla "$AS" 0.6 && setla "$BS" 0.0
run lb1 0 "${LB[@]}" -- true
has "$T/lb1.err" "REMOTE_HOST=$B " lb1
has "$T/lb1.err" "picked $B(by score): $A=0.600" lb1
[ "$(cat "$T/st.lb1/pin/ST-load")" = "$B" ] || fail "lb1: first successful host not pinned"
echo "$A" > "$T/st.lb1/pin/ST-load"
setla "$AS" 0.2 && setla "$BS" 0.0
cp -r "$T/st.lb1" "$T/st.lb2"
run lb2 0 "${LB[@]}" -- true
has "$T/lb2.err" "REMOTE_HOST=$A " lb2
has "$T/lb2.err" "preferred $A within" lb2
setla "$AS" 0.6 && setla "$BS" 0.0
cp -r "$T/st.lb2" "$T/st.lb3"
run lb3 0 "${LB[@]}" -- true
has "$T/lb3.err" "REMOTE_HOST=$B " lb3
has "$T/lb3.err" "preferred $A busy or over best" lb3
[ "$(cat "$T/st.lb3/pin/ST-load")" = "$A" ] || fail "lb3: the move changed the pin: $(cat "$T/st.lb3/pin/ST-load")"
mkdir -p "$T/st.lb4"
run lb4 0 GATE_REMOTE="nohost=gate@192.0.2.1,$A=$AS" GATE_REMOTE_PEER_GLOB=/nonexistent-gate-peer/x GATE_REMOTE_PROBE_TIMEOUT=2 -- true
has "$T/lb4.err" "REMOTE_HOST=$A " lb4
has "$T/lb4.err" "nohost unreachable" lb4
[ -f "$T/st.lb4/down.nohost" ] || fail "lb4: unreachable host not marked down"
rsh "$AS" "rm -f $TB/loadavg.override" < /dev/null
rsh "$BS" "rm -f $TB/loadavg.override" < /dev/null
ok "load pick: busy A → B; pin within 0.25 kept; 0.6 over → B with pin kept; down host skipped and marked"

# 6. executor Node differs from local (fake local node): error with the fix + REMOTE_FALLBACK, never silent
mkdir -p "$T/fakebin"
printf '#!/bin/sh\necho v0.0.1\n' > "$T/fakebin/node"
chmod +x "$T/fakebin/node"
run tool 0 GATE_REMOTE="$A=$AS" PATH="$T/fakebin:$PATH" -- true
has "$T/tool.err" "REMOTE_FALLBACK did not run on $A" tool
has "$T/tool.err" "differs from local v0.0.1 (fix:" tool
ok "Node mismatch → error with the fix + REMOTE_FALLBACK"

# 7. no gate containers left; the toolchain image is wc3dev-gate:<hash>
c=$(rsh "$AS" "docker ps -aq --filter label=wc3dev.gate-remote" < /dev/null)
[ -z "$c" ] || fail "$A has gate containers left: $c"
rsh "$AS" "docker images --format '{{.Repository}}:{{.Tag}}' wc3dev-gate" < /dev/null | grep '^wc3dev-gate:[0-9a-f]\{12\}$' > /dev/null ||
  fail "$A has no wc3dev-gate:<hash> image"
ok "$A: no leftover containers, image wc3dev-gate:<hash>"

# 8. cleanup: npm cache over the cap trimmed by atime to 80%; slot dirs beyond the slot count / unused too long removed
# (the cache is emptied first: earlier steps' npm ci left fresher files that the trim would rightly keep instead)
# shellcheck disable=SC2016 # expanded remotely
rsh "$AS" 'set -e; b='"$TB"'; c=$b/home/.npm/_cacache; rm -rf $c; mkdir -p $c $b/ws/s9 $b/ws/s0
  for i in 1 2 3 4 5 6; do head -c 250000 /dev/zero > $c/f$i; done
  for i in 1 2 3; do touch -a -d "3 days ago" $c/f$i; done
  touch -a -d "1 hour ago" $c/f4 $c/f5 $c/f6
  touch $b/ws/s0.used && touch -a -d "10 days ago" $b/ws/s0.used' < /dev/null || fail "preparing the cleanup case on $A failed"
out=$(rsh "$AS" "GATE_REMOTE_BASE=$TB GATE_REMOTE_CACHE_MB=1 bash -s -- __agent gc 1 force" < "$R" 2>&1) || fail "gc failed: $out"
case $out in *"GC done"*) ;; *) fail "unexpected gc output: $out" ;; esac
left=$(rsh "$AS" "cd $TB/home/.npm/_cacache && ls | tr '\n' ' '; ls -d $TB/ws/s* 2> /dev/null | wc -l" < /dev/null)
case $left in "f4 f5 f6 "*) ;; *) fail "after the atime trim only f4 f5 f6 should remain, got: $left" ;; esac
case $left in *" 0") ;; *) fail "ws/s9 (over slot count) and ws/s0 (10 days unused) should both be gone, ${left##* } left" ;; esac
ok "cleanup: cache trimmed by atime, extra/stale slot dirs removed ($out)"

echo "REMOTE_SELFTEST_OK"
