#!/usr/bin/env bash
# Remote gate: run a heavy command (npm run check / bench / build / e2e) on an executor host; this host only coordinates.
# Ported from gomon tools/gate/remote.sh (itself from gocdn), minus Go and project-specific steps.
#
#   bash scripts/gate/remote.sh <cmd> [args…]   runs <cmd> in the same checkout-relative directory
#   bash scripts/gate/remote.sh --idle          probe only: print idle hosts <name>=<ssh>, best first, one per line
#
# GATE_REMOTE unset or empty: exec the command locally, nothing else.
# GATE_REMOTE=<host[,host…]>, each <name>=<ssh> (linux5=dev@host) or a bare <ssh>/alias (name = ssh string):
#  1 Pick: probe all hosts in parallel, read-only (`__agent probe`; ssh connect limit GATE_REMOTE_PROBE_TIMEOUT s,
#    whole round 2x, default 5): 1-min loadavg, cores, machine-wide slot use, rotational disk.
#    Score = loadavg/cores + used/slots + GATE_REMOTE_HDD_PENALTY (default 0.5) on rotational disks; lower is better.
#    Warm (this card finished on that host within 5 min and nobody else runs there): loadavg counts as 0.
#    Preferred host (hot checkout): card-shaped names (capital letter first, with a dash; card = GATE_CARD, default
#    the checkout dir name) use the pin table pin/<card> (used within GATE_REMOTE_PIN_DAYS, default 3); others use the
#    last host that ran them. It goes first when idle and within GATE_REMOTE_PIN_MARGIN (default 0.25) of the best
#    score; never when it is rotational and the best is not. A card's first successful SSD host is pinned; a move away
#    keeps the pin unless the pin was rotational. Unreachable hosts are marked down.<name> and skipped for 10 min.
#    All busy: wait up to GATE_REMOTE_WAIT s (default 0). Local state: GATE_REMOTE_STATE
#    (default ~/.cache/wc3dev-gate-remote). stderr gets `gate-remote: picked <host>(<why>): <scores>`.
#  2 Slot: $BASE/slots/<n> on the executor (BASE = GATE_REMOTE_BASE, default /var/tmp/wc3dev-gate).
#    GATE_REMOTE_SLOTS per machine (default auto = cores/4, min 1), counted machine-wide with other projects:
#    used = ours + live holders matched by GATE_REMOTE_PEER_GLOB (gocdn/gomon bases). Busy (try next host): machine
#    slots full; another card holds a resource lock (/var/tmp/cards-locks); loadavg > GATE_REMOTE_MAXLOAD
#    (default auto = cores*0.75) unless warm.
#  3 Sync: tracked + untracked-not-ignored files (uncommitted edits included) rsync --checksum --delete to
#    $BASE/ws/s<slot>/ (unchanged files keep mtimes); ignored files and node_modules are neither sent nor deleted.
#  4 Toolchain: image wc3dev-gate:<hash of scripts/gate/linux.Dockerfile> built on the executor (old hashes removed).
#    Node in the image must equal local `node --version`, else error with the fix, and fall back.
#  5 Run: in the image as the executor login uid, host network, checkout/HOME/TMPDIR mounted at the same absolute
#    paths; HOME = $BASE/home (npm cache). In the container: `git add -A` into an index-only repo (scripts call
#    git ls-files), `npm ci` when package-lock.json changed since the last install in that slot or node_modules is
#    incomplete vs the lock (a package missing in node_modules/.package-lock.json or on disk), then the command.
#    Before the run stderr gets `gate-remote: REMOTE_HOST=<name> …`; output then streams and the exit code is the command's.
#    Env passed: LC_ALL (UTF-8 locales become C.UTF-8) and names listed in GATE_REMOTE_ENV (space separated).
#    LAN package hub: GATE_REMOTE_HUB=<host[:port]>, default taken from the local npm registry when it has the hub
#    form http://<hub>/https/registry.npmjs.org/; image builds, npm and Playwright downloads go through it.
#    GATE_REMOTE_PRE='<cmd>': run in the checkout root before the command (remote only, serialised per executor).
#    Executors with /dev/dri/renderD128: the container gets --device /dev/dri and --group-add <its gid> (the host's
#    groups stay as they are) plus PERF=1 (Playwright uses the real-GPU preset and runs @perf tests) and
#    PERF_ADAPTER=GATE_REMOTE_GPU_ADAPTER (default "intel gen-12lp", the executors' iGPU; e2e fails on any other
#    adapter, empty = any non-fallback one). GATE_REMOTE_ENV=PERF with PERF= empty turns it off for one call.
#    GATE_REMOTE_TIMEOUT (default 7200 s) or a dropped ssh: a watchdog removes the container.
#  6 Fallback: unreachable / all busy / executor lacks tools / image build failed / sync failed / ssh dropped mid-run
#    (rc 255 that is not the command's own) → stderr `REMOTE_FALLBACK <why>` and run locally.
#    GATE_REMOTE_FALLBACK=fail: no local run; stderr `REMOTE_NOFALLBACK <why>`, rc 75 (caller decides).
#  Cleanup (ours only; docker prune belongs to the executor owner): at most hourly on acquire, the npm cache over
#    GATE_REMOTE_CACHE_MB (default 20480) is trimmed by atime to 80%; slot dirs beyond the slot count or unused for
#    GATE_REMOTE_WS_DAYS (default 3) are removed; containers run --rm (labelled leftovers removed on acquire).
#  The executor appends one line per run to $BASE/runs.log (time, card, source IP, rc, seconds, command); this host
#  appends one line per call to <state>/remote.log.
# The remote side is this same file: acquire/release/gc go over `ssh <host> bash -s -- __agent …` on stdin; the run
# step uses the synced copy. Local side stays bash 3.2 compatible; only definitions until the last line calls main.
{ # whole file in braces: safe against in-place edits while running
set -uo pipefail

BASE=${GATE_REMOTE_BASE:-/var/tmp/wc3dev-gate}
PEER_GLOB=${GATE_REMOTE_PEER_GLOB:-/var/tmp/*-gate/slots/*}
CARDLOCKS=${GATE_REMOTE_CARDLOCKS:-/var/tmp/cards-locks}
LEASE=600 # seconds from acquire to run (the sync window)
IMGREPO=wc3dev-gate
LABEL=wc3dev.gate-remote
DOCKERFILE=scripts/gate/linux.Dockerfile

# ---------- remote side ----------
# Slot file $BASE/slots/<n>: one line `<id> pid <remote pid> <card>` or `<id> lease <expiry unix s> <card>`.
s_id='' s_card=''
slot_live() { # <slot file>: rc=0 when its holder is alive; sets s_id/s_card
  local kind val
  s_id='' s_card=''
  [ -f "$1" ] || return 1
  read -r s_id kind val s_card < "$1" || return 1
  case $kind in
    pid) kill -0 "$val" 2> /dev/null || { case $val in '' | *[!0-9]*) false ;; *) [ -d "/proc/$val" ] ;; esac; } ;;
    lease) [ "$(date +%s)" -lt "$val" ] ;;
    *) return 1 ;;
  esac
}
slot_of() { # <id>: print the live slot file held by id, rc=1 if none
  local f
  for f in "$BASE"/slots/*; do
    slot_live "$f" && [ "$s_id" = "$1" ] && { echo "$f"; return 0; }
  done
  return 1
}
agent_lock() { exec 9>> "$BASE/mutex" && flock 9; }
agent_unlock() { exec 9>&-; }
infra() { # executor problem (not the command's result): rc=255, the local side falls back
  echo "gate-remote: $*" >&2
  exit 255
}
ncpu() { nproc 2> /dev/null || getconf _NPROCESSORS_ONLN 2> /dev/null || echo 1; }
slots_of() { # <n|auto>: slot count (auto = cores/4, min 1)
  local s=${1:-auto}
  case $s in '' | auto | *[!0-9]*) s=$(($(ncpu) / 4)) ;; esac
  [ "$s" -ge 1 ] || s=1
  echo "$s"
}
maxload_of() { # <limit|auto>: loadavg limit (auto = cores*0.75)
  case $1 in '' | auto | *[!0-9.]*) awk -v c="$(ncpu)" 'BEGIN { printf "%.1f", c * 0.75 }' ;; *) echo "$1" ;; esac
}
other_cardlock() { # <card>: rc=0 and print the owner when another card holds a resource lock here
  local f o
  for f in "$CARDLOCKS"/*/owner; do
    [ -f "$f" ] || continue
    o=$(cat "$f" 2> /dev/null)
    case $o in
      *":$1") ;;
      *) echo "${o:-?}"; return 0 ;;
    esac
  done
  return 1
}
load1() { # print the 1-min loadavg; $BASE/loadavg.override wins (selftests only)
  local la f=/proc/loadavg
  [ ! -f "$BASE/loadavg.override" ] || f=$BASE/loadavg.override
  read -r la _ < "$f" 2> /dev/null && [ -n "$la" ] && echo "$la"
}
overloaded() { # <limit>: rc=0 and print loadavg when above the limit; unreadable is not overloaded
  local la
  la=$(load1) || return 1
  awk -v l="$la" -v m="$1" 'BEGIN { exit !(l + 0 > m + 0) }' && echo "$la"
}
m_used=0 m_other=0 m_who=''
machine_slots() { # <card>: m_used = live slots machine-wide (ours + PEER_GLOB), m_other = 1 if anyone else runs
  local f p='' peer=0 own
  m_used=0 m_other=0 m_who=''
  own=$(cd "$BASE/slots" 2> /dev/null && pwd -P)
  # shellcheck disable=SC2086 # PEER_GLOB holds globs and must expand; -- separates ours from peers
  for f in "$BASE"/slots/* -- $PEER_GLOB; do
    [ "$f" != -- ] || { peer=1 && continue; }
    if [ $peer = 1 ]; then
      [ "$(cd "${f%/*}" 2> /dev/null && pwd -P)" != "$own" ] || continue # a peer glob matching our own base
      p=${f%/slots/*} && p=${p##*/}:
    fi
    slot_live "$f" || continue
    m_used=$((m_used + 1))
    m_who="$m_who $p${s_card:-?}"
    [ $peer = 0 ] && [ "$s_card" = "$1" ] || m_other=1
  done
  m_who=${m_who# }
}

agent_release() { # <id>: free our slot and stop its container
  local id=$1 f
  agent_lock || return 1
  if f=$(slot_of "$id"); then
    rm -f "$f"
    docker ps -aq --filter "label=$LABEL=$id" 2> /dev/null | xargs -r docker rm -f > /dev/null 2>&1
  fi
  agent_unlock
}

cap_atime() { # <dir> <cap MB>: over the cap, delete oldest-atime files down to 80%; print what is left
  local d=$1 cap=$2 used
  [ -d "$d" ] || { echo 0; return 0; }
  used=$(du -sk "$d" 2> /dev/null | cut -f1)
  [ "${used:-0}" -gt $((cap * 1024)) ] || { echo 0; return 0; }
  find "$d" -type f -printf '%A@ %k %p\n' 2> /dev/null | sort -n |
    awk -v used="$used" -v target=$((cap * 1024 * 8 / 10)) '
      used <= target { exit }
      { p = $0; sub(/^[^ ]+ [^ ]+ /, "", p); print p; used -= $2 }' |
    tr '\n' '\0' | xargs -0 -r rm -f
  find "$d" -mindepth 1 -type d -empty -delete 2> /dev/null
  echo "$(find "$d" -type f 2> /dev/null | wc -l) left"
}

agent_gc() { # <slots|auto> [force]: our cache and slot-dir limits (header "Cleanup"); hourly unless force
  local slots st=$BASE/gc.stamp days=${GATE_REMOTE_WS_DAYS:-3} cap=${GATE_REMOTE_CACHE_MB:-20480} d n now x out=''
  slots=$(slots_of "${1:-auto}")
  case $days in '' | *[!0-9]*) days=3 ;; esac
  case $cap in '' | *[!0-9]*) cap=20480 ;; esac
  mkdir -p "$BASE" || return 0
  if [ "${2:-}" != force ] && [ -n "$(find "$st" -mmin -60 2> /dev/null)" ]; then
    echo "GC skip"
    return 0
  fi
  touch "$st"
  # under agent_lock: acquire takes it too, so no new slot appears on a dir being deleted
  agent_lock || { echo "GC skip (no lock)"; return 0; }
  now=$(date +%s)
  for d in "$BASE"/ws/s*; do
    [ -d "$d" ] || continue
    n=${d##*/s}
    case $n in '' | *[!0-9]*) continue ;; esac
    ! slot_live "$BASE/slots/$n" || continue
    x=$(stat -c %X "$d.used" 2> /dev/null || echo 0)
    if [ "$n" -ge "$slots" ] || [ $((now - x)) -gt $((days * 86400)) ]; then
      chmod -R u+w "$d" 2> /dev/null
      rm -rf "$d" "$d.used" && out="$out ws/s$n"
    fi
  done
  d=$BASE/home/.npm/_cacache
  x=$(cap_atime "$d" "$cap")
  [ "$x" = 0 ] || out="$out ${d#"$BASE"/}($x)"
  find "$BASE/tmp" -mindepth 1 -maxdepth 1 -mmin +1440 -exec rm -rf {} + 2> /dev/null
  find "$BASE/rc" -type f -mmin +1440 -delete 2> /dev/null
  find "$BASE" -maxdepth 1 -name runs.log -size +1M -exec sh -c 'tail -n 2000 "$1" > "$1.t" && mv "$1.t" "$1"' _ {} \; 2> /dev/null
  agent_unlock
  echo "GC done${out:- nothing}"
}

rotational() { # print 1 when $BASE sits on a rotational disk, else 0; $BASE/rota.override wins (selftests only)
  local d=$BASE src r=''
  if [ -f "$BASE/rota.override" ]; then
    read -r r < "$BASE/rota.override"
  else
    while [ ! -e "$d" ] && [ "$d" != / ]; do d=$(dirname "$d"); done
    src=$(df -P "$d" 2> /dev/null | awk 'NR == 2 { print $1 }')
    case $src in /dev/*) r=$(lsblk -no ROTA "$src" 2> /dev/null | head -n 1 | tr -d ' ') ;; esac
  fi
  [ "$r" = 1 ] && echo 1 || echo 0
}

# <card> <maxload|auto> [slots|auto]: read-only; last line PROBE <free> <load1> <cores> <slots> <used> <warm> <rota>.
# free = slots - machine-wide used; 0 when another card holds a lock here or overloaded and not warm.
agent_probe() {
  local card=$1 maxload slots free la=999999 warm=0
  slots=$(slots_of "${3:-auto}")
  maxload=$(maxload_of "${2:-auto}")
  machine_slots "$card"
  free=$((slots - m_used))
  [ "$free" -ge 0 ] || free=0
  la=$(load1) || la=999999
  [ "$m_other" = 0 ] && [ "$(sed -n 's/.* //p' "$BASE/last" 2> /dev/null)" = "$card" ] &&
    [ -n "$(find "$BASE/last" -mmin -5 2> /dev/null)" ] && warm=1
  if other_cardlock "$card" > /dev/null; then
    free=0
  elif [ $warm = 0 ] && overloaded "$maxload" > /dev/null; then
    free=0
  fi
  echo "PROBE $free $la $(ncpu) $slots $m_used $warm $(rotational)"
}

# <id> <card> <maxload|auto> [slots|auto]: last line OK <checkout dir> | BUSY <who> | FAIL <why and fix>
agent_acquire() {
  local id=$1 card=$2 maxload slots i free='' aff='' rec='' recf='' who='' dir seed='' o la miss=''
  slots=$(slots_of "${4:-auto}")
  maxload=$(maxload_of "${3:-auto}")
  for o in flock rsync docker; do command -v "$o" > /dev/null || miss="$miss $o"; done
  if [ -n "$miss" ]; then
    echo "FAIL executor lacks${miss} (exec hosts stay pristine: ask the host owner, do not install from a card)"
    return 0
  fi
  mkdir -p "$BASE/slots" "$BASE/ws" "$BASE/tmp" || { echo "FAIL cannot create $BASE"; return 0; }
  echo "$slots" > "$BASE/slots.n" 2> /dev/null
  if o=$(other_cardlock "$card"); then
    echo "BUSY card lock $o"
    return 0
  fi
  agent_lock || { echo "FAIL remote flock failed"; return 0; }
  machine_slots "$card"
  if [ "$m_used" -ge "$slots" ]; then
    agent_unlock
    echo "BUSY machine slots full ($m_used/$slots): $m_who"
    return 0
  fi
  [ -f "$BASE/last" ] && read -r rec _ < "$BASE/last"
  rec=${rec##*/s}
  case $rec in *[!0-9]*) rec='' ;; esac
  for ((i = 0; i < slots; i++)); do
    if slot_live "$BASE/slots/$i"; then
      who="$who $s_card"
      continue
    fi
    [ -n "$free" ] || free=$i
    [ -n "$aff" ] || [ "$(cat "$BASE/slots.last/$i" 2> /dev/null)" != "$card" ] || aff=$i
    [ "$i" != "$rec" ] || recf=$i
  done
  # free slot preference: this card's last slot > the host's most recent slot > the first free one
  free=${aff:-${recf:-$free}}
  if [ -z "$free" ]; then
    agent_unlock
    echo "BUSY slots full ($slots): ${who# }"
    return 0
  fi
  dir=$BASE/ws/s$free
  # warm exemption only when this card just ran in this slot and nobody else is running here
  if ! { [ "$m_other" = 0 ] && [ "$(cat "$BASE/last" 2> /dev/null)" = "$dir $card" ] &&
    [ -n "$(find "$BASE/last" -mmin -5 2> /dev/null)" ]; }; then
    if la=$(overloaded "$maxload"); then
      agent_unlock
      echo "BUSY loadavg $la > $maxload"
      return 0
    fi
  fi
  echo "$id pid $$ $card" > "$BASE/slots/$free"
  mkdir -p "$BASE/slots.last" && echo "$card" > "$BASE/slots.last/$free"
  agent_unlock
  if ! docker info > /dev/null 2>&1; then
    agent_release "$id"
    echo "FAIL executor docker unavailable for $(id -un) (ask the host owner)"
    return 0
  fi
  # labelled containers not owned by a live slot = left by a killed holder
  agent_lock && {
    local live=' ' c l f
    for f in "$BASE"/slots/*; do slot_live "$f" && live="$live$s_id "; done
    docker ps -a --filter "label=$LABEL" --format "{{.ID}} {{.Label \"$LABEL\"}}" 2> /dev/null |
      while read -r c l; do case $live in *" $l "*) ;; *) docker rm -f "$c" > /dev/null 2>&1 ;; esac; done
  }
  agent_unlock
  agent_gc "$slots" > /dev/null 2>&1
  # a new slot dir is seeded from the host's most recent one (node_modules included), rsync then sends only diffs
  [ -f "$BASE/last" ] && read -r seed _ < "$BASE/last"
  # Only from an idle slot that finished its install (.gate-lock), copied under the mutex so nobody takes it meanwhile;
  # a half-copied tree is dropped (the IN_CTR completeness check backs this up).
  case $seed in
    "$BASE"/ws/s[0-9]*)
      if [ ! -d "$dir" ] && [ -f "$seed/node_modules/.gate-lock" ]; then
        agent_lock
        if ! slot_live "$BASE/slots/${seed##*/s}"; then
          rsync -a "$seed/" "$dir/" > /dev/null 2>&1 || rm -rf "$dir"
        fi
        agent_unlock
      fi
      ;;
  esac
  if ! { mkdir -p "$dir" && touch "$dir.used"; }; then
    agent_release "$id"
    echo "FAIL cannot create $dir"
    return 0
  fi
  agent_lock && echo "$id lease $(($(date +%s) + LEASE)) $card" > "$BASE/slots/$free"
  agent_unlock
  echo "OK $dir"
}

# In the container: check tool versions (GATE_REMOTE_WANT="node=<v>"), refresh the git index (scripts call
# git ls-files), npm ci when package-lock.json changed, run GATE_REMOTE_PRE, then exec the command.
# Environment problems create $GATE_REMOTE_INFRA before rc 255 so the host tells them from the command's own 255.
# shellcheck disable=SC2016 # expanded by bash -c inside the container
IN_CTR='bad() { echo "gate-remote: $*" >&2; : > "$GATE_REMOTE_INFRA"; exit 255; }
for kv in ${GATE_REMOTE_WANT:-}; do
  t=${kv%%=*} w=${kv#*=} h=
  case $t in node) h=$(node --version 2>&1 | tail -n 1) ;; esac
  [ "$h" = "$w" ] ||
    bad "executor $t \"${h}\" differs from local ${w} (fix: set $t ${w} and its sha256 in '"$DOCKERFILE"'; it rebuilds)"
done
cd "$GATE_REMOTE_ROOT" || bad "no checkout $GATE_REMOTE_ROOT"
{ [ -d .git ] || git init -q; } && git add -A > /dev/null 2>&1 < /dev/null || bad "git index snapshot failed"
if [ -f package-lock.json ]; then
  sum=$(sha256sum package-lock.json | cut -c1-64)
  if [ "$(cat node_modules/.gate-lock 2> /dev/null)" != "$sum" ] || ! node -e "
    const l = require(\"./package-lock.json\").packages, h = require(\"./node_modules/.package-lock.json\").packages;
    const gone = (k) => !(k in h) || (k.startsWith(\"node_modules/\") && !require(\"fs\").existsSync(k));
    process.exit(Object.entries(l).some(([k, v]) => k && !v.optional && !v.os && !v.cpu && gone(k)) ? 1 : 0)" 2> /dev/null; then
    npm ci --prefer-offline --no-audit --no-fund < /dev/null >&2 || bad "npm ci failed"
    echo "$sum" > node_modules/.gate-lock
  fi
fi
if [ -n "${GATE_REMOTE_PRE:-}" ]; then
  flock "$HOME/.gate-pre.lock" bash -c "$GATE_REMOTE_PRE" < /dev/null >&2 || bad "pre command failed: $GATE_REMOTE_PRE"
fi
cd "$GATE_REMOTE_WD" || bad "no dir $GATE_REMOTE_WD"
unset GATE_REMOTE_WANT GATE_REMOTE_PRE GATE_REMOTE_ROOT GATE_REMOTE_INFRA GATE_REMOTE_WD sum
exec "$@"'

ctr_locale() { # <LC_ALL=v|LANG=v>: map to a locale the image has (C/POSIX/C.UTF-8 only)
  local k=${1%%=*} v=${1#*=}
  case $v in
    C | POSIX | C.UTF-8 | C.utf8) ;;
    *.UTF-8 | *.utf8 | *.UTF8 | *.utf-8) v=C.UTF-8 ;;
    *) v=C ;;
  esac
  echo "$k=$v"
}

toolchain_image() { # <Dockerfile> <image>: build when missing (serialised per host), drop old hashes; rc=1 on failure
  local df=$1 img=$2
  (
    flock 8
    docker image inspect "$img" > /dev/null 2>&1 && exit 0
    echo "gate-remote: first build of $img on $(hostname) (minutes, once)" >&2
    DOCKER_BUILDKIT=1 docker build --pull=false ${hubbuild[@]+"${hubbuild[@]}"} -t "$img" - < "$df" > "$BASE/build.log" 2>&1 ||
      exit 1
    docker images --format '{{.Repository}}:{{.Tag}}' "$IMGREPO" | grep -vxF "$img" | xargs -r docker rmi > /dev/null 2>&1
    exit 0
  ) 8>> "$BASE/build.lock"
}

ctr_users() { # <image> <uid:gid> <home>: print a passwd/group pair path prefix mapping uid to home (cached per image)
  local img=$1 u=$2 home=$3 pw
  pw=$BASE/passwd/${img#*:}.${u//:/-}
  if [ ! -s "$pw.passwd" ] || [ ! -s "$pw.group" ]; then
    mkdir -p "$BASE/passwd" || return 1
    find "$BASE/passwd" -type f ! -name "${pw##*/}.*" -delete 2> /dev/null
    { docker run --rm --entrypoint cat "$img" /etc/passwd < /dev/null |
      awk -F: -v OFS=: -v u="${u%:*}" -v g="${u#*:}" -v h="$home" \
        '$3 == u { $6 = h; f = 1 } { print } END { if (!f) print "gate:x:" u ":" g "::" h ":/bin/bash" }' > "$pw.passwd.$$" &&
      docker run --rm --entrypoint cat "$img" /etc/group < /dev/null |
      awk -F: -v g="${u#*:}" '$3 == g { f = 1 } { print } END { if (!f) print "gate:x:" g ":" }' > "$pw.group.$$" &&
      mv -f "$pw.passwd.$$" "$pw.passwd" && mv -f "$pw.group.$$" "$pw.group"; } ||
      { rm -f "$pw.passwd.$$" "$pw.group.$$"; return 1; }
  fi
  echo "$pw"
}

hub_setup() { # <host[:port]>: when reachable, fill hubenv (container -e) and hubbuild (docker build args)
  local hub=$1 dl
  [ -n "$hub" ] || return 0
  case $hub in *:*) ;; *) hub=$hub:3142 ;; esac
  timeout 2 bash -c ": > /dev/tcp/${hub%%:*}/${hub##*:}" 2> /dev/null || return 0
  dl=http://$hub/https/
  hubenv=(-e "PKGCACHE_DL=$dl" -e "npm_config_registry=${dl}registry.npmjs.org/"
    -e "PLAYWRIGHT_DOWNLOAD_HOST=${dl}cdn.playwright.dev")
  hubbuild=(--build-arg "PKGCACHE_DL=$dl" --build-arg "http_proxy=http://$hub" --build-arg "no_proxy=${hub%%:*}")
}

agent_run() { # <id> <checkout dir> <rel dir> [VAR=value…] -- <cmd…>: run in the gate image, rc as is; infra problems rc=255
  local id=$1 dir=$2 rel=$3 envs=() df img home tmp rc slot card t0 u pp dp wd pw wdt=7200 cmd hub='' hubenv=() hubbuild=()
  local gpu=() gpuad=''
  shift 3
  while [ $# -gt 0 ] && [ "$1" != -- ]; do
    case $1 in
      GATE_REMOTE_TIMEOUT=*)
        case ${1#*=} in
          [1-9] | [1-9][0-9] | [1-9][0-9][0-9] | [1-9][0-9][0-9][0-9] | [1-9][0-9][0-9][0-9][0-9] | [1-9][0-9][0-9][0-9][0-9][0-9]) wdt=${1#*=} ;;
          *) echo "gate-remote: GATE_REMOTE_TIMEOUT is not a positive integer (<= 6 digits), watchdog uses 7200 s" >&2 ;;
        esac
        ;;
      LC_ALL=* | LANG=*) envs+=(-e "$(ctr_locale "$1")") ;;
      GATE_REMOTE_HUB=*) hub=$(printf %s "${1#*=}" | tr -cd 'A-Za-z0-9.:-') ;;
      GATE_REMOTE_GPU_ADAPTER=*) gpuad=${1#*=} ;;
      *) envs+=(-e "$1") ;;
    esac
    shift
  done
  shift
  agent_lock || infra "remote flock failed"
  if ! slot=$(slot_of "$id"); then
    agent_unlock
    infra "slot no longer ours (sync took longer than the $LEASE s lease?)"
  fi
  slot_live "$slot"
  card=$s_card
  echo "$id pid $$ $card" > "$slot"
  agent_unlock
  # shellcheck disable=SC2064 # expand now
  trap "agent_release $(printf %q "$id")" EXIT
  trap 'exit 129' HUP
  trap 'exit 143' TERM
  t0=$(date +%s)
  # executors reach only the LAN: the hub is the single way out, used only when it answers
  hub_setup "$hub"
  df=$dir/$DOCKERFILE
  [ -f "$df" ] || infra "checkout has no $DOCKERFILE"
  img=$IMGREPO:$(sha256sum "$df" | cut -c1-12)
  toolchain_image "$df" "$img" ||
    infra "building $img failed (executor $BASE/build.log): $(tail -n 2 "$BASE/build.log" | tr '\n' ' ')"
  home=$BASE/home tmp=$BASE/tmp/${dir##*/}
  rm -rf "$tmp" "$tmp.passwd" "$tmp.group"
  # a root login runs the container as 1000 and hands it the dirs; a normal user (in the docker group) uses its own uid
  if [ "$(id -u)" = 0 ]; then
    u=1000:1000
    { mkdir -p "$home" "$tmp" && chown 1000:1000 "$home" "$tmp" && chown -R 1000:1000 "$dir"; } || infra "preparing dirs failed"
  else
    u=$(id -u):$(id -g)
    mkdir -p "$home" "$tmp" || infra "preparing dirs failed"
  fi
  pw=$(ctr_users "$img" "$u" "$home") || infra "building the container user table failed"
  # the iGPU goes to the container only (host groups untouched): e2e there runs the real-GPU preset and @perf tests
  if [ -c /dev/dri/renderD128 ]; then
    gpu=(--device /dev/dri --group-add "$(stat -c %g /dev/dri/renderD128)" -e PERF=1 -e "PERF_ADAPTER=$gpuad")
  fi
  { cp -f "$pw.passwd" "$tmp.passwd" && cp -f "$pw.group" "$tmp.group"; } || infra "copying the container user table failed"
  docker run --rm --init --network host --label "$LABEL=$id" -u "$u" \
    -v "$dir:$dir" -v "$home:$home" -v "$tmp:$tmp" -v "$tmp.passwd:/etc/passwd:ro" -v "$tmp.group:/etc/group:ro" \
    -e GATE_REMOTE_INFRA="$tmp/.gate-infra" -e HOME="$home" -e TMPDIR="$tmp" -e GATE_REMOTE_ROOT="$dir" \
    -e GATE_REMOTE_WD="$dir/$rel" -e npm_config_update_notifier=false ${hubenv[@]+"${hubenv[@]}"} ${gpu[@]+"${gpu[@]}"} ${envs[@]+"${envs[@]}"} -w "$dir" "$img" \
    bash -c "$IN_CTR" gate-remote "$@" < /dev/null &
  dp=$!
  # watchdog: ssh gone (parent died) or GATE_REMOTE_TIMEOUT reached → remove the container, nothing keeps running
  pp=$PPID
  (
    end=$(($(date +%s) + wdt))
    while kill -0 "$dp" 2> /dev/null; do
      if ! kill -0 "$pp" 2> /dev/null || [ "$(date +%s)" -ge "$end" ]; then
        docker ps -aq --filter "label=$LABEL=$id" 2> /dev/null | xargs -r docker rm -f > /dev/null 2>&1
        kill "$dp" 2> /dev/null
        break
      fi
      sleep 5
    done
  ) > /dev/null 2>&1 < /dev/null &
  wd=$!
  wait "$dp"
  rc=$?
  kill "$wd" 2> /dev/null
  [ $rc -ne 125 ] || infra "docker run did not start"
  [ ! -e "$tmp/.gate-infra" ] || { rm -rf "$tmp" "$tmp.passwd" "$tmp.group"; exit 255; }
  cmd=$(printf '%s ' "$@" | tr '\t\n' '  ' | cut -c1-80)
  printf '%s\t%s\t%s\trc=%s\t%ss\t%s\n' "$(date '+%Y-%m-%dT%H:%M:%S%z')" "$card" "${SSH_CLIENT:+${SSH_CLIENT%% *}}" "$rc" \
    "$(($(date +%s) - t0))" "$cmd" >> "$BASE/runs.log" 2> /dev/null
  if [ $rc -eq 255 ]; then
    # the command's own 255 looks like a dropped ssh locally → record it, the local side asks again (__agent rc)
    mkdir -p "$BASE/rc" && echo 255 > "$BASE/rc/$id"
  fi
  rm -rf "$tmp" "$tmp.passwd" "$tmp.group"
  echo "$dir $card" > "$BASE/last"
  exit $rc
}

# ---------- local side ----------
SSH=(-o BatchMode=yes -o "ConnectTimeout=${GATE_REMOTE_CONNECT_TIMEOUT:-10}" -o ServerAliveInterval=15 -o ServerAliveCountMax=4)
SELF='' BUF='' HOST='' HNAME='' HELD=0 ID='' STATE='' RENV='' nfree=0
T_ACQ=0 T_SYNC=0 T_RUN=0

san() { printf %s "$1" | tr -c 'A-Za-z0-9._-' '_'; }
logline() { # <remote|local|none> <host or reason> <rc> <cmd…>
  local mode=$1 host=$2 rc=$3
  shift 3
  printf '%s\t%s\t%s\trc=%s\tacq=%ss sync=%ss run=%ss\t%s\n' "$(date '+%Y-%m-%dT%H:%M:%S%z')" "$mode" "$host" "$rc" \
    "$T_ACQ" "$T_SYNC" "$T_RUN" "$*" >> "$STATE/remote.log" 2> /dev/null
}
cleanup() {
  if [ "$HELD" = 1 ]; then
    HELD=0
    ssh "${SSH[@]}" -o ConnectTimeout=5 "$HOST" "${RENV}bash -s -- __agent release $ID" < "$SELF" > /dev/null 2>&1
  fi
  [ -z "$BUF" ] || rm -rf "$BUF"
  BUF=
}
fallback() { # <why> <cmd…>: print REMOTE_FALLBACK and run locally; GATE_REMOTE_FALLBACK=fail: no run, rc 75
  local why
  why=$(printf %s "$1" | tr '\t\n' '  ')
  shift
  cleanup
  trap - EXIT
  if [ "${GATE_REMOTE_FALLBACK:-local}" = fail ]; then
    echo "REMOTE_NOFALLBACK $why" >&2
    logline none "nofallback: $(printf %s "$why" | cut -c1-200)" 75 "$@"
    exit 75
  fi
  echo "REMOTE_FALLBACK $why" >&2
  logline local "fallback: $(printf %s "$why" | cut -c1-200)" - "$@"
  exec "$@"
}
card_id() { # card-shaped (capital first, with a dash): pinned per card
  [ ${#1} -le 40 ] && printf %s "$1" | LC_ALL=C grep -qx '[A-Z][A-Za-z0-9]*-[A-Za-z0-9-]\{1,24\}'
}
fresh() { [ -n "$(find "$1" -mmin "-$2" 2> /dev/null)" ]; } # <file> <minutes>: exists and changed within N minutes

host_ok() { # <index>: rc=0 when the ssh string is valid and the host was not down within 10 min; else add to reasons
  local h=${names[$1]}
  case ${sshs[$1]} in
    '' | -* | *[!A-Za-z0-9._@:-]*) reasons="$reasons$h is not a valid ssh string; " && return 1 ;;
  esac
  if fresh "$STATE/down.$(san "$h")" 10; then
    reasons="$reasons$h unreachable within 10 min, skipped; "
    return 1
  fi
}
try_host() { # <index>: rc=0 when a slot is held (sets HOST/HNAME/HELD/hi/dir); busy/failed go to reasons, busy
  local h=${names[$1]} e=${sshs[$1]} out rc last
  host_ok "$1" || return 1
  out=$(ssh "${SSH[@]}" "$e" "${RENV}bash -s -- __agent acquire $ID $card $maxload $slots" < "$SELF" 2> "$BUF/acq.err")
  rc=$?
  last=$(printf '%s\n' "$out" | tail -n 1)
  case $last in
    "OK "*/ws/s[0-9]*)
      HOST=$e HNAME=$h HELD=1 hi=$1
      dir=${last#OK }
      return 0
      ;;
    BUSY*) busy=1 && reasons="$reasons$h busy (${last#BUSY }); " ;;
    FAIL*) reasons="$reasons$h ${last#FAIL }; " ;;
    *)
      reasons="$reasons$h unreachable (ssh rc=$rc $(head -n 1 "$BUF/acq.err" | cut -c1-80)); "
      : > "$STATE/down.$(san "$h")"
      ;;
  esac
  return 1
}
# Probe all hosts in parallel (read-only, time-boxed). order = hosts with a free slot by score then config order, followed
# by busy ones (for waiting); unreachable ones are marked down and left out; nfree = count of hosts with a free slot.
# Score = loadavg/cores (0 when warm) + used/slots + hddp on rotational disks; lower is better. The preferred host ($k)
# goes first when free and within margin of the best (hot checkout); otherwise scores decide and the pin stays.
rank_hosts() {
  local i h last free la nc sl used warm rota sc lines='' pids=() p alive end best='' brota='' ks=''
  order=() scan='' rotas=() nfree=0
  for ((i = 0; i < n; i++)); do
    rm -f "$BUF/probe.$i"
    host_ok "$i" || continue
    ssh "${SSH[@]}" -o "ConnectTimeout=$ptime" "${sshs[$i]}" "${RENV}bash -s -- __agent probe $card $maxload $slots" \
      < "$SELF" > "$BUF/probe.$i" 2> /dev/null &
    pids+=($!)
  done
  # 2*ptime s for the whole round: a host that connects and then hangs does not hold up the pick
  end=$((SECONDS + 2 * ptime))
  while [ ${#pids[@]} -gt 0 ]; do
    alive=''
    for p in "${pids[@]}"; do kill -0 "$p" 2> /dev/null && alive="$alive $p"; done
    [ -n "$alive" ] || break
    if [ $SECONDS -ge $end ]; then
      # shellcheck disable=SC2086 # pid list, must split
      kill $alive 2> /dev/null
      break
    fi
    sleep 0.2
  done
  wait
  for ((i = 0; i < n; i++)); do
    [ -f "$BUF/probe.$i" ] || continue
    h=${names[$i]}
    last=$(tail -n 1 "$BUF/probe.$i")
    case $last in
      "PROBE "*) read -r _ free la nc sl used warm rota <<< "$last" ;;
      *)
        reasons="$reasons$h unreachable (no probe answer within ${ptime}s x2); "
        : > "$STATE/down.$(san "$h")"
        continue
        ;;
    esac
    sc=$(awk -v l="${la:-999999}" -v c="${nc:-1}" -v u="${used:-0}" -v t="${sl:-1}" -v w="${warm:-0}" -v r="${rota:-0}" \
      -v hp="$hddp" \
      'BEGIN { if (c + 0 < 1) c = 1; if (t + 0 < 1) t = 1; printf "%.3f", (w == 1 ? 0 : l / c) + u / t + (r == 1 ? hp : 0) }')
    [ "${free:-0}" -gt 0 ] 2> /dev/null && p=1 || p=0
    lines="$lines$p $sc $i
"
    rotas[i]=${rota:-0}
    [ "$i" != "${k:-}" ] || ks="$p $sc"
    scan="$scan $h=$sc(la $la/${nc}c slots $used/$sl$([ "$warm" != 1 ] || echo ' warm')$([ "$rota" != 1 ] || echo ' hdd')$([ "$p" = 1 ] || echo ' busy'))"
  done
  while read -r p sc i; do
    [ -n "$i" ] || continue
    [ -n "$best" ] || [ "$p" != 1 ] || { best=$sc brota=${rotas[$i]}; }
    [ "$p" != 1 ] || nfree=$((nfree + 1))
    order+=("$i")
  done <<< "$(printf %s "$lines" | LC_ALL=C sort -k1,1nr -k2,2n -k3,3n)"
  scan=${scan# }
  # a rotational preferred host loses to an SSD best: warm caches do not make up for a disk several times slower
  if [ -n "$ks" ] && [ "${rotas[$k]}" = 1 ] && [ "$brota" = 0 ]; then
    pick_why="preferred ${names[$k]} is hdd, by score"
  elif [ -n "$ks" ] && [ "${ks%% *}" = 1 ] && awk -v a="${ks#* }" -v b="$best" -v m="$margin" 'BEGIN { exit !(a - b <= m + 0.0005) }'; then
    lines=$k
    for i in "${order[@]}"; do [ "$i" = "$k" ] || lines="$lines $i"; done
    read -r -a order <<< "$lines"
    pick_why="preferred ${names[$k]} within $margin of best"
  elif [ -n "$ks" ]; then
    pick_why="preferred ${names[$k]} busy or over best by >$margin, by score (pin kept)"
  else
    pick_why='by score'
  fi
}

host_cfg() { # <checkout root>: set the caller's card maxload slots names sshs n margin hddp ptime
  local e v
  card=$(san "${GATE_CARD:-$(basename "$1")}")
  maxload=$(san "${GATE_REMOTE_MAXLOAD:-auto}")
  slots=$(san "${GATE_REMOTE_SLOTS:-auto}")
  names=() sshs=()
  IFS=, read -r -a v <<< "${GATE_REMOTE:-}"
  for e in ${v[@]+"${v[@]}"}; do
    e=$(printf %s "$e" | tr -d ' ')
    [ -n "$e" ] || continue
    case $e in
      *=*) names+=("${e%%=*}") && sshs+=("${e#*=}") ;;
      *) names+=("$e") && sshs+=("$e") ;;
    esac
  done
  n=${#names[@]}
  margin=$(san "${GATE_REMOTE_PIN_MARGIN:-0.25}")
  case $margin in '' | *[!0-9.]* | .*) margin=0.25 ;; esac
  hddp=$(san "${GATE_REMOTE_HDD_PENALTY:-0.5}")
  case $hddp in '' | *[!0-9.]* | .*) hddp=0.5 ;; esac
  ptime=$(san "${GATE_REMOTE_PROBE_TIMEOUT:-5}")
  case $ptime in '' | *[!0-9]* | 0) ptime=5 ;; esac
}

local_init() { # set SELF root STATE
  SELF=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)/remote.sh
  root=$(cd "$(dirname "$SELF")/../.." && pwd -P)
  STATE=${GATE_REMOTE_STATE:-$HOME/.cache/wc3dev-gate-remote}
  mkdir -p "$STATE/pin" 2> /dev/null
}

# --idle: probe without holding; print hosts with a free slot (best first), one <name>=<ssh> per line
local_idle() {
  local root card maxload slots names=() sshs=() n i margin hddp ptime k='' order=() rotas=() scan='' pick_why='' reasons=''
  local_init
  host_cfg "$root"
  [ "$n" -gt 0 ] || return 0
  BUF=$(mktemp -d) || return 1
  trap cleanup EXIT
  rank_hosts
  echo "gate-remote: --idle $nfree/$n idle: $scan${reasons:+; $reasons}" >&2
  for ((i = 0; i < nfree; i++)); do echo "${names[${order[$i]}]}=${sshs[${order[$i]}]}"; done
}

hub_default() { # the LAN hub from the local npm registry of the form http://<hub>/https/registry.npmjs.org/
  local r
  r=$(npm config get registry 2> /dev/null) || return 0
  case $r in http://*/https/registry.npmjs.org/) r=${r#http://} && echo "${r%%/*}" ;; esac
}

local_main() {
  local root rel card maxload slots names=() sshs=() n i out dir last rc reasons busy deadline v val envs=() nov want='' t0
  local pinf pinned='' pdays k hi='' pref order=() rotas=() margin hddp ptime scan='' pick_why='' hub
  local_init
  rel=$(pwd -P)
  case $rel/ in
    "$root"/*) rel=${rel#"$root"} && rel=${rel#/} ;;
    *) fallback "current dir is not inside the checkout $root" "$@" ;;
  esac
  [ -f "$root/$DOCKERFILE" ] || fallback "checkout has no $DOCKERFILE (decided locally, no executor contacted)" "$@"
  BUF=$(mktemp -d) || fallback "cannot create a local temp dir" "$@"
  trap cleanup EXIT
  trap 'exit 130' INT HUP
  trap 'exit 143' TERM
  host_cfg "$root"
  ID=$(san "$(hostname -s 2> /dev/null || echo host)")-$$-$(date +%s)
  [ -z "${GATE_REMOTE_BASE:-}" ] || RENV="GATE_REMOTE_BASE=$(printf %q "$GATE_REMOTE_BASE") "
  [ -z "${GATE_REMOTE_PEER_GLOB:-}" ] || RENV="${RENV}GATE_REMOTE_PEER_GLOB=$(printf %q "$GATE_REMOTE_PEER_GLOB") "
  for v in LC_ALL ${GATE_REMOTE_ENV:-}; do
    case $v in GATE_REMOTE_* | HOME | TMPDIR | PATH) continue ;; esac
    val=$(printenv "$v") && envs+=("$v=$val")
  done
  [ -z "${GATE_REMOTE_TIMEOUT:-}" ] || envs+=("GATE_REMOTE_TIMEOUT=$GATE_REMOTE_TIMEOUT")
  nov=$(node --version 2> /dev/null) && [ -n "$nov" ] && want="node=$nov"
  envs+=("GATE_REMOTE_WANT=$want")
  [ -z "${GATE_REMOTE_PRE:-}" ] || envs+=("GATE_REMOTE_PRE=$GATE_REMOTE_PRE")
  hub=${GATE_REMOTE_HUB-$(hub_default)}
  [ -z "$hub" ] || envs+=("GATE_REMOTE_HUB=$hub")
  envs+=("GATE_REMOTE_GPU_ADAPTER=${GATE_REMOTE_GPU_ADAPTER-intel gen-12lp}")

  [ "$n" -gt 0 ] || fallback "GATE_REMOTE lists no host" "$@"
  # preferred host: card-shaped names use the pin table (used within pdays), others the last host that ran them
  pdays=$(san "${GATE_REMOTE_PIN_DAYS:-3}")
  case $pdays in '' | *[!0-9]* | 0) pdays=3 ;; esac
  pinf=$STATE/pin/$card
  if card_id "$card"; then
    [ -z "$(find "$pinf" -mtime "-$pdays" 2> /dev/null)" ] || pinned=$(sed -n 1p "$pinf")
    pref=$pinned
  else
    pref=$(sed -n 1p "$STATE/aff.$card" 2> /dev/null)
  fi
  k=''
  for ((i = 0; i < n; i++)); do [ -z "$pref" ] || [ "${names[$i]}" != "$pref" ] || k=$i; done
  [ -n "$k" ] || pref=''
  deadline=$(($(date +%s) + ${GATE_REMOTE_WAIT:-0}))
  t0=$(date +%s)
  while :; do
    reasons='' busy=0
    rank_hosts
    for i in ${order[@]+"${order[@]}"}; do try_host "$i" && break 2; done
    if [ $busy = 0 ] || [ "$(date +%s)" -ge "$deadline" ]; then
      fallback "${reasons:-GATE_REMOTE lists no host}" "$@"
    fi
    sleep 5
  done
  T_ACQ=$(($(date +%s) - t0))
  echo "gate-remote: picked $HNAME($pick_why): $scan" >&2
  [ -z "$reasons" ] || echo "gate-remote: moved to $HNAME, skipped: $reasons" >&2

  t0=$(date +%s)
  # shellcheck disable=SC2046 # list of variable names, must split
  (cd "$root" && unset $(git rev-parse --local-env-vars 2> /dev/null) &&
    git ls-files -o -i --exclude-standard --directory -z) > "$BUF/ignored.z" || fallback "listing git-ignored files failed" "$@"
  tr '\0' '\n' < "$BUF/ignored.z" | sed -e 's/[][*?\\]/\\&/g' -e 's#^#/#' > "$BUF/ignored"
  rsync -rlpz --checksum --delete --exclude=/.git --exclude=node_modules/ --exclude-from="$BUF/ignored" \
    -e "ssh ${SSH[*]}" "$root/" "$HOST:$dir/" > "$BUF/rsync.log" 2>&1 ||
    fallback "sync to $HNAME failed (rsync rc=$? $(tail -n 1 "$BUF/rsync.log" | cut -c1-120))" "$@"
  T_SYNC=$(($(date +%s) - t0))

  echo "gate-remote: REMOTE_HOST=$HNAME acq=${T_ACQ}s sync=${T_SYNC}s: $*" >&2
  t0=$(date +%s)
  # output streams; stderr is also kept to tell an executor problem (rc 255) from the command's own result
  {
    ssh "${SSH[@]}" "$HOST" "${RENV}bash $dir/scripts/gate/remote.sh __agent run $(printf '%q ' "$ID" "$dir" "$rel" ${envs[@]+"${envs[@]}"} -- "$@")" \
      2>&1 1>&3 < /dev/null | tee "$BUF/err" >&2
    rc=${PIPESTATUS[0]}
  } 3>&1
  T_RUN=$(($(date +%s) - t0))
  if [ "$rc" -eq 255 ] && [ "$(ssh "${SSH[@]}" "$HOST" "${RENV}bash -s -- __agent rc $ID" < "$SELF" 2> /dev/null)" != 255 ]; then
    last=$(grep '^gate-remote: ' "$BUF/err" | tail -n 1)
    [ -n "$last" ] || last=$(tail -n 1 "$BUF/err")
    fallback "did not run on $HNAME (rc=255): $(printf %s "$last" | cut -c1-300)" "$@"
  fi
  HELD=0 # the remote run released its slot on exit
  printf '%s\n' "$HNAME" > "$STATE/aff.$card" 2> /dev/null
  if card_id "$card"; then
    # first successful SSD host gets pinned; a pin on a rotational host moves to the SSD host that ran this time
    if { [ -z "$pinned" ] && [ "${rotas[$hi]:-0}" != 1 ]; } ||
      { [ -n "$pinned" ] && [ "${rotas[$k]:-0}" = 1 ] && [ "${rotas[$hi]:-0}" != 1 ]; }; then
      printf '%s\n' "$HNAME" > "$pinf"
    elif [ -n "$pinned" ]; then touch "$pinf"; fi 2> /dev/null
  fi
  logline remote "$HNAME [$scan]" "$rc" "$@"
  exit "$rc"
}

main() {
  if [ "${1:-}" = __agent ]; then
    case ${2:-} in
      acquire) agent_acquire "${@:3}" ;;
      probe) agent_probe "${@:3}" ;;
      release) agent_release "${@:3}" ;;
      run) agent_run "${@:3}" ;;
      gc) agent_gc "${@:3}" ;;
      rc) # <id>: print and delete the command's own exit code recorded by agent_run; nothing when none
        case ${3:-} in '' | */* | .*) exit 2 ;; esac
        cat "$BASE/rc/$3" 2> /dev/null && rm -f "$BASE/rc/$3"
        exit 0
        ;;
      *) echo "gate-remote: unknown remote subcommand ${2:-}" >&2; exit 2 ;;
    esac
    exit
  fi
  if [ $# -eq 0 ]; then
    echo "usage: $0 <cmd> [args…] (GATE_REMOTE=<name=ssh[,…]> runs it on an executor, see the file header)" >&2
    exit 2
  fi
  [ "$1" != --idle ] || { local_idle; exit; }
  [ -n "${GATE_REMOTE:-}" ] || exec "$@"
  local_main "$@"
}
main "$@"
}; exit $?
