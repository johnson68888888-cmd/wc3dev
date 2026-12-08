#!/usr/bin/env bash
# Scheduling selftest of scripts/gate/remote.sh: no executor, simulated in a temp dir; last line REMOTE_SCHED_OK.
#
#   bash scripts/gate/remote-sched-selftest.sh
#
# Each fake executor = two bases under $T/h/<name>/: wc3dev-gate (ours) and gocdn-gate (a peer project); the peer
# glob also matches ours (must be skipped). Slot holders are a live sleep or a dead pid; loadavg via
# $BASE/loadavg.override. PATH gets a fake ssh (swaps BASE per host and runs the remote part locally; `__agent run`
# answers FAKE_RUN rc=0) and no-op docker/rsync.
# Covers: (0) empty GATE_REMOTE runs locally, Dockerfile Playwright = package-lock; (1) free slots counted machine-wide;
# (2) warm exemption only when nobody else runs; (3) pick by score then config order; (4) pin within margin, hdd
# penalty, hung probe killed and marked down; (5) --idle lists idle hosts without holding a slot; (6) a new slot is seeded
# only from an idle slot with .gate-lock; the in-container npm ci skip needs a complete node_modules.
set -uo pipefail

ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd -P)
R=$ROOT/scripts/gate/remote.sh
T=$(mktemp -d)
step=0 total=21
HOLD=''
OWN=wc3dev-gate

fail() { echo "FAIL: $*" >&2; echo "REMOTE_SCHED_FAIL"; exit 1; }
ok() { step=$((step + 1)); echo "PROGRESS $step/$total ok: $*"; }
cleanup() {
  [ -z "$HOLD" ] || kill "$HOLD" 2> /dev/null
  rm -rf "$T"
}
trap cleanup EXIT

# ---------- (0) local mode and image pin ----------
out=$(cd "$ROOT" && GATE_REMOTE= bash "$R" bash -c 'echo local-$$; exit 3' 2>&1)
rc=$?
[ $rc = 3 ] && case $out in local-*) [ "$(printf '%s\n' "$out" | wc -l)" = 1 ] ;; *) false ;; esac ||
  fail "(0) empty GATE_REMOTE: want only the command's output and rc 3, got rc=$rc: $out"
ok "(0) empty GATE_REMOTE execs locally, output and rc as is"
pw=$(sed -n 's/.*npx -y playwright@\([0-9.]*\) install.*/\1/p' "$ROOT/scripts/gate/linux.Dockerfile")
pl=$(node -p 'require(process.argv[1]).packages["node_modules/@playwright/test"].version' "$ROOT/package-lock.json")
[ -n "$pw" ] && [ "$pw" = "$pl" ] ||
  fail "(0) scripts/gate/linux.Dockerfile playwright@${pw:-?} differs from package-lock @playwright/test $pl"
ok "(0) Dockerfile playwright@$pw = package-lock"

mkdir -p "$T/bin" "$T/locks"
cat > "$T/bin/ssh" << EOF
#!/usr/bin/env bash
# fake ssh: skip options, pick BASE by the host of <user@host>, run the remote command string locally
while [ \$# -gt 0 ]; do case \$1 in -o) shift 2 ;; -*) shift ;; *) break ;; esac; done
hn=\${1#*@}
shift
export GATE_REMOTE_BASE="\$SCHED_T/h/\$hn/$OWN" GATE_REMOTE_PEER_GLOB="\$SCHED_T/h/\$hn/*-gate/slots/*"
case "\$*" in *" __agent run "*) echo FAKE_RUN; exit 0 ;; esac
[ ! -d "\$SCHED_T/h/\$hn/hang" ] || exec sleep 30
exec bash -c "\$*"
EOF
printf '#!/bin/sh\nexit 0\n' > "$T/bin/docker"
printf '#!/bin/sh\nexit 0\n' > "$T/bin/rsync"
command -v flock > /dev/null || printf '#!/bin/sh\nexit 0\n' > "$T/bin/flock"
chmod +x "$T"/bin/*
export PATH="$T/bin:$PATH" SCHED_T=$T GATE_REMOTE_CARDLOCKS=$T/locks GATE_REMOTE_HUB=
unset GATE_REMOTE_BASE GATE_REMOTE_PEER_GLOB GATE_REMOTE_SLOTS GATE_REMOTE_MAXLOAD GATE_REMOTE_WAIT GATE_REMOTE_PRE
unset GATE_REMOTE_FALLBACK

sleep 3600 &
HOLD=$!
sleep 0 &
DEAD=$!
wait "$DEAD"

host() { # <name> <loadavg> [rota]: rebuild an empty fake executor
  rm -rf "$T/h/$1"
  mkdir -p "$T/h/$1/$OWN/slots" "$T/h/$1/gocdn-gate/slots"
  echo "$2 1.0 1.0 1/100 1" > "$T/h/$1/$OWN/loadavg.override"
  echo "${3:-0}" > "$T/h/$1/$OWN/rota.override"
}
slot() { # <name> <base> <n> <card> [pid]: put a slot file (holder alive by default)
  echo "selftest-$2-$3 pid ${5:-$HOLD} $4" > "$T/h/$1/$2/slots/$3"
}
agent() { # <name> <subcommand> [args…]: run the remote side on a fake executor; last stdout line to $T/last
  GATE_REMOTE_BASE="$T/h/$1/$OWN" GATE_REMOTE_PEER_GLOB="$T/h/$1/*-gate/slots/*" \
    bash "$R" __agent "${@:2}" > "$T/agent.out" 2> "$T/agent.err"
  tail -n 1 "$T/agent.out" > "$T/last"
}
want() { # <prefix> <case>: $T/last starts with prefix
  case $(cat "$T/last") in
    "$1"*) ;;
    *) fail "$2: want '$1…', got '$(cat "$T/last")'; stderr: $(tr '\n' ' ' < "$T/agent.err" | cut -c1-300)" ;;
  esac
}

# ---------- (1) machine-wide slots ----------
host m 1.0
slot m gocdn-gate 0 T-1
slot m gocdn-gate 1 T-2
slot m gocdn-gate 2 T-3 "$DEAD"
agent m probe M-1 10 3
want "PROBE 1 1.0" "(1) probe: 3 slots, gocdn 2 live 1 dead"
ok "(1) probe free = machine slots - machine-wide used (dead peer holders ignored)"
agent m acquire id-a M-1 10 3
want "OK $T/h/m/$OWN/ws/s" "(1) gocdn holds 2/3, one left"
ok "(1) gocdn holds 2 of 3: we get the third"
agent m acquire id-b M-2 10 3
want "BUSY machine slots full (3/3)" "(1) machine full"
grep -qF "gocdn-gate:T-1" "$T/last" || fail "(1) machine-full reason does not name the peer holder: $(cat "$T/last")"
ok "(1) ours 1 + gocdn 2 = 3: next acquire BUSY naming holders"
agent m release id-a
agent m acquire id-c M-2 10 3
want "OK " "(1) after release"
ok "(1) acquire works again after release"

# ---------- (2) warm exemption only when alone ----------
warm() { # rebuild w: load 50 > limit 10, card M-1 just finished in s0
  host w 50.0
  mkdir -p "$T/h/w/$OWN/slots.last"
  echo M-1 > "$T/h/w/$OWN/slots.last/0"
  echo "$T/h/w/$OWN/ws/s0 M-1" > "$T/h/w/$OWN/last"
}
warm
agent w acquire id-w M-1 10 4
want "OK $T/h/w/$OWN/ws/s0" "(2) alone: warm exemption"
ok "(2) nobody else on the machine: our own warmth is not overload"
warm
slot w gocdn-gate 0 T-9
agent w acquire id-w M-1 10 4
want "BUSY loadavg 50.0 > 10" "(2) gocdn running"
agent w probe M-1 10 4
want "PROBE 0 50.0" "(2) probe while gocdn runs"
ok "(2) peer project running: no exemption, busy by loadavg (probe free 0 too)"
warm
slot w $OWN 1 M-7
agent w acquire id-w M-1 10 4
want "BUSY loadavg 50.0 > 10" "(2) another card running"
warm
slot w $OWN 1 M-1
agent w acquire id-w M-1 10 4
want "OK " "(2) only this card's other slot running"
ok "(2) another card of ours running: no exemption; only this card running: exempt"

# ---------- (3)(4) local pick (fake ssh to three hosts; loadavg = factor x local cores N) ----------
GR="ha=dev@ha,hb=dev@hb,hc=dev@hc"
N=$(nproc 2> /dev/null || getconf _NPROCESSORS_ONLN 2> /dev/null || echo 1)
la() { awk -v f="$1" -v n="$N" 'BEGIN { printf "%.2f", f * n }'; }
pick() { # <case> <card> <want host> [VAR=value…]: one remote.sh run, want REMOTE_HOST=<host>, rc 0, FAKE_RUN streamed
  local rc
  mkdir -p "$T/st/pin"
  (cd "$ROOT" && env GATE_REMOTE=$GR GATE_REMOTE_STATE="$T/st" GATE_CARD="$2" GATE_REMOTE_SLOTS=4 "${@:4}" \
    bash "$R" bash -c 'echo local') > "$T/pick.out" 2> "$T/pick.err"
  rc=$?
  [ $rc = 0 ] && grep -qF "REMOTE_HOST=$3 " "$T/pick.err" ||
    fail "$1: want $3 rc 0, got rc=$rc; stderr: $(tr '\n' ' ' < "$T/pick.err" | cut -c1-400)"
  grep -qx FAKE_RUN "$T/pick.out" || fail "$1: remote output not streamed"
}
fresh3() { rm -rf "$T/st" && mkdir -p "$T/st/pin"; host ha "$(la "$1")"; host hb "$(la "$2")"; host hc "$(la "$3")"; }

fresh3 0.5 0.05 0.2
pick "(3) first pick low load" M-11 hb
[ "$(cat "$T/st/pin/M-11")" = hb ] || fail "(3) first successful host not pinned"
grep -qF "picked hb(by score): ha=0.500" "$T/pick.err" || fail "(3) no pick line: $(tr '\n' ' ' < "$T/pick.err" | cut -c1-300)"
ok "(3) first pick: lowest score (hb), pinned, pick line printed"

fresh3 0.3 0.0 0.1
slot hb gocdn-gate 0 T-1
slot hb gocdn-gate 1 T-2
slot hc gocdn-gate 0 T-3
pick "(3) score includes slot use" M-12 ha
ok "(3) score = load + slot use (ha 0.30 < hc 0.35 < hb 0.50)"

fresh3 0.1 0.1 0.1
echo ha > "$T/st/pin/X-1"
echo ha > "$T/st/pin/X-2"
echo hb > "$T/st/pin/X-3"
pick "(3) tie by config order" M-13 ha
ok "(3) ties go by config order, other cards' pins do not count"

fresh3 0.2 0.0 0.1
echo ha > "$T/st/pin/M-15"
pick "(4) pin within margin" M-15 ha
grep -qF "preferred ha within" "$T/pick.err" || fail "(4) wrong pick reason: $(grep picked "$T/pick.err")"
fresh3 0.6 0.3 0.1
echo ha > "$T/st/pin/M-15"
pick "(4) pin far behind" M-15 hc
[ "$(cat "$T/st/pin/M-15")" = ha ] || fail "(4) the move changed the pin: $(cat "$T/st/pin/M-15")"
pick "(4) larger margin keeps the pin" M-15 ha GATE_REMOTE_PIN_MARGIN=0.6
ok "(4) pin within 0.25 kept; 0.5 behind → best host, pin kept; GATE_REMOTE_PIN_MARGIN adjusts"

fresh3 2.0 0.3 0.1
echo ha > "$T/st/pin/M-15"
pick "(4) pin overloaded" M-15 hc
fresh3 0.0 0.3 0.2
echo ha > "$T/st/pin/M-15"
for i in 0 1 2 3; do slot ha gocdn-gate "$i" "T-$i"; done
pick "(4) pin machine full" M-15 hc
[ "$(cat "$T/st/pin/M-15")" = ha ] || fail "(4) the move changed the pin: $(cat "$T/st/pin/M-15")"
grep -qF "slots 4/4 busy" "$T/pick.err" || fail "(4) pick line does not mark the full machine: $(grep picked "$T/pick.err")"
ok "(4) pin overloaded / machine full: moved, pin kept"

fresh3 0.6 0.0 0.0
echo ha > "$T/st/pin/M-15"
echo "$T/h/ha/$OWN/ws/s0 M-15" > "$T/h/ha/$OWN/last"
pick "(4) warm" M-15 ha
ok "(4) pin load left by this card's last run (warm) counts 0: pin kept"

fresh3 0.1 0.3 0.4
host ha "$(la 0.1)" 1
pick "(4) hdd penalty" M-17 hb
grep -qF "ha=0.600(la $(la 0.1)/${N}c slots 0/4 hdd)" "$T/pick.err" ||
  fail "(4) pick line lacks the hdd penalty: $(grep picked "$T/pick.err")"
pick "(4) hdd penalty adjustable" M-18 ha GATE_REMOTE_HDD_PENALTY=0
ok "(4) hdd adds 0.5 (ha 0.1+0.5 > hb 0.3); GATE_REMOTE_HDD_PENALTY=0 turns it off"

fresh3 0.0 0.0 0.5
host ha "$(la 0.0)" 1
echo ha > "$T/st/pin/M-19"
pick "(4) hdd pin not preferred" M-19 hb GATE_REMOTE_HDD_PENALTY=0.1
grep -qF "preferred ha is hdd" "$T/pick.err" || fail "(4) wrong pick reason: $(grep picked "$T/pick.err")"
[ "$(cat "$T/st/pin/M-19")" = hb ] || fail "(4) hdd pin not moved to the SSD host: $(cat "$T/st/pin/M-19")"
fresh3 0.0 2.0 2.0
host ha "$(la 0.0)" 1
pick "(4) only hdd left" M-20 ha
[ ! -f "$T/st/pin/M-20" ] || fail "(4) an hdd host got pinned"
ok "(4) hdd pin: SSD host by score, pin moved; first run on hdd is not pinned"

fresh3 0.1 0.0 0.0
mkdir -p "$T/h/hb/hang"
t0=$SECONDS
pick "(4) hung probe" M-16 hc GATE_REMOTE_PROBE_TIMEOUT=1
[ $((SECONDS - t0)) -lt 8 ] || fail "(4) hung host held up the pick $((SECONDS - t0))s"
[ -f "$T/st/down.hb" ] || fail "(4) hung host not marked down"
ok "(4) hung probe killed in time, marked down, next best picked"

# ---------- (5) --idle: probe only, list hosts with a free slot (best first), overloaded left out, no slot held ----------
fresh3 2.0 0.05 0.2
(cd "$ROOT" && env GATE_REMOTE=$GR GATE_REMOTE_STATE="$T/st" GATE_CARD=M-17 GATE_REMOTE_SLOTS=4 bash "$R" --idle) \
  > "$T/idle.out" 2> "$T/idle.err" || fail "(5) --idle rc!=0: $(tr '\n' ' ' < "$T/idle.err")"
[ "$(tr '\n' ' ' < "$T/idle.out")" = "hb=dev@hb hc=dev@hc " ] ||
  fail "(5) --idle wants hb hc (ha overloaded), got: $(tr '\n' ' ' < "$T/idle.out")"
grep -qF -- "--idle 2/3 idle" "$T/idle.err" || fail "(5) --idle summary line missing: $(tr '\n' ' ' < "$T/idle.err")"
[ -z "$(ls "$T/h/hb/$OWN/slots")" ] || fail "(5) --idle held a slot"
ok "(5) --idle lists idle hosts (best first, overloaded left out), holds no slot"

# ---------- (6) seeding and the npm ci skip ----------
printf '#!/bin/sh\necho "$@" >> "$SCHED_T/rsync.log"\n' > "$T/bin/rsync"
seedhost() { # <busy 1|0> <with .gate-lock 1|0>: s0 is the host's last slot, our card prefers s1
  host sd 1.0
  mkdir -p "$T/h/sd/$OWN/ws/s0/node_modules" "$T/h/sd/$OWN/slots.last"
  [ "$2" = 0 ] || echo x > "$T/h/sd/$OWN/ws/s0/node_modules/.gate-lock"
  echo "$T/h/sd/$OWN/ws/s0 M-1" > "$T/h/sd/$OWN/last"
  echo M-1 > "$T/h/sd/$OWN/slots.last/1"
  touch "$T/h/sd/$OWN/ws/s0.used"
  [ "$1" = 0 ] || slot sd "$OWN" 0 M-9
  rm -f "$T/rsync.log"
  agent sd acquire id-sd M-1 10 2
  want "OK $T/h/sd/$OWN/ws/s1" "(6) acquire seeded slot"
}
seedhost 1 1
[ ! -e "$T/rsync.log" ] || fail "(6) seeded from a busy slot: $(cat "$T/rsync.log")"
seedhost 0 0
[ ! -e "$T/rsync.log" ] || fail "(6) seeded from a slot without .gate-lock: $(cat "$T/rsync.log")"
seedhost 0 1
grep -qF "$T/h/sd/$OWN/ws/s0/ $T/h/sd/$OWN/ws/s1/" "$T/rsync.log" 2> /dev/null || fail "(6) idle slot with .gate-lock not seeded"
ok "(6) seed only from an idle slot that finished its install"

ctr() { # <lock packages json> <hidden lock packages json> <dirs to create>: run IN_CTR, print npm ci count
  local d=$T/ctr dir
  rm -rf "$d" && mkdir -p "$d/node_modules" "$d/bin"
  printf '{"packages":%s}' "$1" > "$d/package-lock.json"
  printf '{"packages":%s}' "$2" > "$d/node_modules/.package-lock.json"
  for dir in $3; do mkdir -p "$d/node_modules/$dir"; done
  sha256sum "$d/package-lock.json" | cut -c1-64 > "$d/node_modules/.gate-lock"
  printf '#!/bin/sh\necho ci >> "%s/npm.log"\n' "$d" > "$d/bin/npm"
  chmod +x "$d/bin/npm"
  sed -n "/^IN_CTR='/,/^exec \"\$@\"'/p" "$R" | sed "1s/^IN_CTR='//;\$s/'\$//" > "$d/ctr.sh"
  (cd "$d" && PATH="$d/bin:$PATH" GATE_REMOTE_ROOT=$d GATE_REMOTE_WD=$d GATE_REMOTE_INFRA=$d/infra \
    bash ctr.sh true > /dev/null 2>&1) || fail "(6) IN_CTR failed"
  { cat "$d/npm.log" 2> /dev/null || true; } | wc -l
}
L='{"":{},"node_modules/a":{},"node_modules/b":{},"node_modules/c":{"optional":true}}'
H='{"node_modules/a":{},"node_modules/b":{}}'
[ "$(ctr "$L" "$H" "a b")" = 0 ] || fail "(6) complete node_modules with matching .gate-lock ran npm ci"
[ "$(ctr "$L" '{"node_modules/a":{}}' "a")" = 1 ] || fail "(6) package missing in the hidden lock: npm ci not run"
[ "$(ctr "$L" "$H" "a")" = 1 ] || fail "(6) package dir missing on disk: npm ci not run"
ok "(6) npm ci skipped only when node_modules is complete vs the lock"

[ "$step" = "$total" ] || fail "steps $step/$total do not match"
echo "REMOTE_SCHED_OK"
