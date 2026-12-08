# wc3dev cloud report standard (hard rules)

User rule (carried over from gomon/gocdn): no vague reports; whoever takes the card must locate, judge and fix at
once from the report alone. Applies to every file the cloud writes on this branch.

## 1. Fields of every finding

| # | Field | How | Not acceptable |
|---|---|---|---|
| 1 | Commit | `main@<10 hex>` (section header has 40) | "latest main" |
| 2 | Location | `games/bastion3d/src/zombie-step.ts:120–141` + function `moveZombie` | "zombie code" |
| 3 | Anchor | one source line that `git grep -nF '<anchor>'` matches exactly once | line number only |
| 4 | Original code | quoted as is, enough to follow | paraphrase |
| 5 | Trigger & frequency | per entity per step / per step / per frame / per entity per frame / per event / per command / load; callers `file:line` up to `simStep` or `renderFrame` | "hot path" |
| 6 | Fix | TS ready to paste; every site; data-table rows if numbers move | "avoid allocation" |
| 7 | Files | impl, callers, tests, `data/*.ts`, `DESIGN.md`, package `README.md`, `docs/STATUS.md` if a number changes | impl only |
| 8 | Equivalence | sim: same state hash for the same seed + commands (name the replay test); view: same picture (name the screenshot/state assertion); intended differences listed with reason | "no behaviour change" |
| 9 | Test | file + test name + input → expected assertion (expected values read from data tables) | "add a test" |
| 10 | Acceptance | `npx vitest run <file>` green; `npm run check` last line `check ok:`; perf: `npm run bench` / `alloc:sim` metric and the budget row it maps to | "run the tests" |
| 11 | Measured | command, key output lines, before → after, "cloud, software GL"; not run → "unverified" + how to verify | "should improve" |
| 12 | Deps & card | order vs other findings; overlap with open W cards (`git log`/ledger); "for Mac to card" | "decide later" |
| 13 | Verdict | P1 / P2 / P3; near-zero gain or cost > gain → "recommend not doing" + why | padding items |

Performance findings add **Gain** = count × unit cost, unit cost measured here when possible:
e.g. 3000 zombies × 20 steps/s × 48 B = 2.9 MB/s garbage; 1 extra draw call × 2 (shadow) per building × 60 buildings;
"x % of the 4 ms step budget".

Priority guide: P1 = over a budget in `docs/rules/performance.md` or a determinism/save break; P2 = measurable cost
on a per-step/per-frame path or a rule violation that spreads by copy; P3 = local cleanup.

## 2. Banned
- "see …", "same as above" instead of content; copy the needed part.
- "check when doing the card", "TBD": look it up now.
- Words without an object: optimise, improve, refactor, might be an issue.
- Unverified claims (mark "unverified" + method). Padding to look productive; dropping items to look short.
- Re-reporting ledger `wontfix`/`excluded` items without new evidence (write "correction" instead).
- Frame-time / fps / GPU-pass conclusions from this container.

## 3. Self-check before publishing
1. Re-run every anchor (exactly one hit) on the audited commit.
2. Still true on latest `origin/main` (`git diff <commit> origin/main -- <file>`); fixed since → don't publish,
   mark in rechecks.
3. Try to refute each: V8 inlines it (show alloc:sim row)? runs only at load? caller unreachable? already pooled?
   Refuted → "Excluded" + evidence line.
4. Frequency and scope re-checked from the callers; not inflated, not shrunk.
5. A wrong old report → "Correction" section in the new report; never edit old text.
6. Self-check block at the end: counts P1/P2/P3, fields complete (✓ per finding), anchors re-run, what was measured
   and what not (why), worktrees removed, corrections made.

## 4. Template

````markdown
## A<n> · P2 · <who/what does X, cost Y>
- Location: main@<10 hex> `<file>:<lines>` `<function>`; anchor `<unique line>`
- Code:
  ```ts
  <original>
  ```
- Trigger & frequency: <per …>; callers `<file:line>` → `<file:line>` (simStep/renderFrame)
- Gain: <count> × <unit cost> = <result> (<x % of budget>); measured: `<command>` → `<key line>` (cloud, software GL)
- Fix:
  ```ts
  <new code>
  ```
- Files: <impl> / <callers> / <tests> / <data> / <docs>
- Equivalence: <state hash / picture>; intended differences: <none / list>
- Test: `<file>` `<test name>`: <input> → <assertion>
- Acceptance: `npx vitest run <file>`; `npm run check` → `check ok:`; `<bench metric>` ≤ <value>
- Deps/card: <order>; <for Mac to card / overlaps W-xxx>
````
