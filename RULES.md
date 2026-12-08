# wc3dev cloud audit: performance first, quality second

For the scheduled cloud session that runs the audit. Priority: this file > `REPORT-STANDARD.md` > `docs/AUDIT.md` §1
on main (its "audit opens PRs and squash-merges" flow is retired: the cloud is read-only now; §2 dev checklist and
§3 measuring table still apply).

Scheduled prompt (paste as is):

```
wc3dev 云端审计:git fetch origin claude/audit-cloud,读该分支 RULES.md,按【Steps】跑一轮;报告按同分支 REPORT-STANDARD.md 写。只推 claude/audit-cloud 分支。回我中文,≤10 行。
```

## 1. Limits
- **Read-only on product code.** Never push `main` or any branch but `claude/audit-cloud`; no PRs, no issues. The
  pipeline (cards on linux4: gate, merge, e2e) is the only way into main. Findings go to this branch; the Mac
  scheduler turns them into cards.
- Write only inside the branch worktree: `reports/`, `patches/`, `ledger.md`. Rule files (`RULES.md`,
  `REPORT-STANDARD.md`) are the Mac's; propose changes in `reports/<date>-rules.md`.
- No credentials in reports, commits, argv or output (cite sha256 first 8 / length). No intranet IPs or host names in
  reports. Don't connect to any LAN host; everything runs in this container.
- No full test runs beyond what a step lists: no full e2e, no `@perf` (no GPU here). Targeted `npx vitest run <file>`,
  `npm run bench`, `npm run check` once per round at most.

## 2. Run mode
- Persistent cloud session with the repo at `/home/user/wc3dev` (origin `johnson68888888-cmd/wc3dev`). Missing →
  add the repo to the session and clone there. Report worktree: `/home/user/wc3dev-audit` on `claude/audit-cloud`:
  `git worktree add /home/user/wc3dev-audit origin/claude/audit-cloud -B claude/audit-cloud` when absent.
- Every round starts cold: don't assume last round's `node_modules`, `dist/`, `/tmp` or worktrees exist.
  `npm ci --no-audit --no-fund` in a scratch `git worktree` of the audited commit, never in the report worktree.
- Lock (one round at a time):
  `mkdir /tmp/wc3dev-audit.lock 2>/dev/null || { find /tmp/wc3dev-audit.lock -maxdepth 0 -mmin +180 | grep -q . && rmdir /tmp/wc3dev-audit.lock && mkdir /tmp/wc3dev-audit.lock || echo LOCKED; }`
  LOCKED → reply one line, stop. Remove the lock after the push or on early exit.
- State lives only in the branch: pointer and rotation in `ledger.md`, findings in `ledger.md` + `reports/`. A
  backlog of missed triggers is not replayed: one round per trigger.
- Recommended trigger: every 6 hours.

## 3. Read first (round 1, or when changed since the pointer)
1. `CLAUDE.md`, `docs/rules/performance.md` (budgets, hot-path rules, measuring), `docs/rules/architecture.md`,
   `docs/rules/testing.md`, `docs/AUDIT.md` §2–§3.
2. `docs/STATUS.md` (current numbers), `games/bastion3d/DESIGN.md` scale target, `docs/HANDOFF.md` §3 system map.
3. `ledger.md` open rows and `reports/` excluded lists: don't re-report closed or excluded items without new evidence.
Read by `grep -n '^## \|<keyword>'` first, then only the hit sections.

## 4. Scope (priority order)
**Performance (primary).** Scale: bastion3d 3000 zombies, sim 20 Hz, 60 fps desktop / 30 fps phone; budgets in
`docs/rules/performance.md`.
1. Per-step sim (`simStep` and every `*Step`/`*Update` under it): allocation (objects, arrays, closures, strings,
   `for…of`, `map/filter/…`, spread, destructured returns, boxed doubles across non-inlined calls, `SR.x()` per
   entity), O(n²) instead of spatial hash / grid / flow field, recomputation instead of dirty flags, imported-binding
   and `as const` property loads in tight loops.
2. Per-frame view (`renderFrame` and every `*View`/`*Render`/`*Draw`): the same allocation rules; per-frame
   instance refills via `setInstance`/`showInstances`/`uploadFirst`; whole-buffer uploads where `uploadItem` fits.
3. Render structure: draw calls (each standalone `Mesh` = 1 + 1 shadow), material clones per instance, constants in
   node graphs that should be uniforms, lights added/removed/hidden at runtime, > 16 sampled textures, late pipeline
   compiles (`warmUp` coverage), missing LOD/culling.
4. Load: bundle size of `dist/<game>.html`, top-level work before first frame, shader count.
5. Per-event / per-command code may allocate; flag it only when the event is per entity per step (deaths in a
   3000-zombie wave, hits).

**Quality (secondary).**
1. Architecture: sim importing three/DOM; state changed outside commands; view deciding gameplay; game checks
   (`key === 'tower'`) inside `packages/`; deep imports past `src/index.ts`; `window.xxx` value passing.
2. Correctness: replay/save determinism hazards (`Math.random`, `Date.now`, Map/Set iteration order feeding state,
   float accumulation feeding the state hash), restart leaks (listeners, timers, GPU resources not disposed), unhandled
   promises, swallowed errors, unbounded arrays/maps, off-by-one at wave/level edges.
3. Rule violations Biome/knip/tests don't catch: numbers outside `data/*.ts`, tests hardcoding table numbers, a
   second copy of the same logic (give the extraction), one concept with two names, commented-out or dead code
   used only by tests, `any`-like escapes (`as unknown as`), non-branded ids, comments that contradict the code.
4. Test gaps: a gameplay rule without a Vitest test; a hot-path branch without one; `*-logic.ts` extraction missing
   for present/place/minimap/picking/float-text decisions.
5. Doc drift: package README signatures vs exports, DESIGN.md numbers vs data, STATUS.md numbers vs latest bench.

Security issues seen in passing: one line in the report, no finding id.

## 5. Zones (rotation; product lines 12-08, no tests/bench/e2e)

| Zone | Paths | Lines |
|---|---|---|
| Z1 | `games/bastion3d/src/[a-f]*.ts` | 4.0k |
| Z2 | `games/bastion3d/src/[g-p]*.ts` | 4.0k |
| Z3 | `games/bastion3d/src/[q-t]*.ts` | 4.0k |
| Z4 | `games/bastion3d/src/[u-z]*.ts` | 3.3k |
| Z5 | `packages/render` | 3.0k |
| Z6 | `packages/figure` `packages/brute` | 3.3k |
| Z7 | `packages/{core,rts,input,kit,procgeo,devtools}` | 4.4k |
| Z8 | `games/bastion3d/src/hud` + `dist/bastion3d.html` size and load | 2.9k |
| Z9 | `games/bastion3d/src/data` + `DESIGN.md` consistency | 3.1k |
| Z10 | `packages/sfx` `games/boss` `games/_template` `scripts/*.ts` (not `scripts/gate`) | 3.3k |

Line count: `git ls-files -- <paths> | grep -E '\.tsx?$' | grep -vE '\.(test|bench|spec)\.tsx?$|/e2e/' | xargs cat | wc -l`.
Each round check for new top-level packages/games (`ls -d packages/*/ games/*/`); put them in the nearest zone and
note it in the ledger.

## 6. Measuring (container, no GPU; label every number "cloud, software GL")
| What | Command | Use |
|---|---|---|
| Step time / alloc | `npm run bench` | ms per step vs budget × `machineScale()`, B/step vs 12 KB |
| Alloc source per step | `npm run alloc:sim -- games/bastion3d/src/siege-fixture.ts army siegeStep` ×3 | B/step per function; median of 3 |
| Alloc source per frame | `npm run alloc -- bastion3d [--setup '<js>'] [--warm]` (`PW_CHROMIUM` if needed) | JS rows only, upper bound |
| Draw calls / triangles | `npm run build`, then `BUDGET_LOG=1 npx playwright test -g budgets --trace off` | counts are exact without GPU |
| Bundle size | `npm run build`; `wc -c dist/*.html`; `gzip -9c dist/bastion3d.html \| wc -c` | trend vs ledger |
| A/B | same commands in two `git worktree`s (old/new), same container | relative change only |

- Frame time, GPU pass time and fps are not judged here. A finding that needs them says "needs real GPU" and gives
  the command (`npm run gpu-perf`, `PERF=1 npx playwright test -g 'performance checks pass'`) for the Mac to run.
- Alloc numbers vary per run (inlining/JIT): median of ≥ 3 runs, never one.
- No benchmark for a hot path → write `zz.bench.ts` in the scratch worktree; don't commit it; ship it as
  `patches/<date>/A<n>.patch`.

## 7. Ledger (`ledger.md`)
- **Pointer**: `audited main@<40 hex>` (last line starting with it) and next rotation zone.
- **Rotation**: zone · last audited commit · mode (full / diff / unchanged) · date.
- **Pending diff zones**: zone · base commit · files (over the round limit, carried to the next round).
- **Findings**: `A<n>` (increasing, never reused) · P1/P2/P3 · one line · `file:line` · gain formula · status
  (open / carded W-xxx / done @sha / reopen / wontfix / excluded).
- **Baselines**: latest bench, alloc:sim, draw calls, bundle size with commit; update when re-measured.
- Closed rows move to `ledger-archive.md` (grep by id when needed).

## 8. Steps
1. **Lock, sync, replies.** Take the lock. `git fetch -q origin main claude/audit-cloud`; `H=$(git rev-parse
   origin/main)`. Read `replies/*.by-mac.md` newer than the last round: apply card ids / wontfix to ledger rows.
2. **Diff check.** `P` = ledger pointer. Product lines per first-parent commit:
   ```sh
   EXCL='^(docs/|\.claude/|\.github/|cards/|scripts/gate/)|\.md$|\.(test|bench|spec)\.tsx?$|/e2e/|package-lock\.json$'
   git log --first-parent --reverse --format=%H "$P..$H" | while read -r m; do
     n=$(git diff --numstat "$m^1" "$m" | RE="$EXCL" awk '$3 !~ ENVIRON["RE"] {a+=$1} END{print a+0}')
     [ "$n" -gt 0 ] && printf '%s %6d %s\n' "$(git rev-parse --short=10 "$m")" "$n" "$(git log -1 --format=%s "$m")"
   done
   ```
   Nothing listed, no new reply, no pending diff zone, and the rotation zone audited at a commit where its paths are
   unchanged → reply "no change, still at main@<10 hex>", release the lock, stop.
3. **Recheck carded rows.** For each `carded W-xxx`: `git log --first-parent --grep='W-xxx' "$P..$H"`; merged → read
   the diff, re-run the anchor and the measurement; fixed → `done @<sha>` with the measured gain; incomplete →
   `reopen` with what is missing (`file:line`, fix).
4. **Select.** New merges first (first-parent order, stop at a merge boundary at ≈ 8000 product lines; one merge
   over 8000 → only it). Then, if < 2000 lines were read, the next rotation zone, whole zone (never half; unfinished
   → stays the pointer, note file and line).
5. **Audit, with evidence.**
   a. Coverage table: file · lines · range read (or "unchanged since <date>"). Unread = round not done.
   b. Hot-path map (rotation zone): each exported function · callers `file:line` · frequency (per entity per step /
      per step / per frame / per entity per frame / per event / per command / load).
   c. Performance per §4, line by line on hot paths; measure per §6.
   d. Quality per §4.
   e. Refute: re-read context and callers; grep ledger + archive for the same item; try to disprove (inlined by V8?
      only at load? already pooled? covered by a test?). Disproved → "Excluded" with the evidence line.
   f. Second pass over hot-path files that produced findings or exclusions; others note "one pass".
6. **Write.** `reports/<YYYYMMDD>.md` (append a section if it exists). Section header, two fixed lines:
   `# wc3dev cloud audit round <N>` and `audited main@<40 hex>`. Content: selection table, coverage, hot-path map,
   measurements (command + key output lines), rechecks, findings (REPORT-STANDARD fields), excluded, test gaps,
   decisions needed (options + recommendation; the Mac scheduler decides), self-check. Update `ledger.md` (pointer,
   rotation, rows, baselines).
7. **Push** (only the branch):
   ```sh
   cd /home/user/wc3dev-audit && git add -A
   git diff --cached --name-only | grep -vE '^(reports/|patches/|ledger(-archive)?\.md$)' && { echo "STOP: staged outside reports"; exit 1; }
   git commit -qm "audit: round <N> (main@<10 hex>)"
   for i in 1 2 3 4; do git pull -q --rebase origin claude/audit-cloud && git push -q origin HEAD:claude/audit-cloud && break; sleep $((i*5)); done
   rmdir /tmp/wc3dev-audit.lock
   ```
   Remove scratch worktrees (`git worktree remove --force`).
8. **Reply** (Chinese, ≤ 10 lines): commits audited (from → to, 10 hex), product lines read (new merges / zone),
   measurements vs baseline, new findings P1→P3 one line each (`A<n>` · gain · `file:line`), rechecks
   (done/reopen), open count, decisions needed, what could not run and why.
