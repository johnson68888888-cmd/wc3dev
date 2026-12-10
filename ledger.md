# wc3dev cloud audit ledger

## Pointer
audited main@0000000000000000000000000000000000000000
audited main@6c07636870db4418ab7d1e4cc852fca6bffe067c
audited main@174c7fc4f634a4ad330f24ae020b2513637b51ee
audited main@a0258d6f356ee1041c0bf2d6f499d1fb10f5d53e
audited main@ce67973ee5745fb182f76d300fafeadbfbf03130
audited main@fcd30d68c77f6f159f78e0df935240b996f8b70d
audited main@3fd083e5228a40b280047fd0e10ff5f7842e7ece
audited main@6e15b663535749e7dfaf744c7cda7b1a45624203
audited main@91923b105d7fe899a520f114656a399e2c84fa64
audited main@3be4962243326020b57c4b5bf6c2fb6438414cea
Round 9 done (2 merges, A15 fixed; rotation Z4, no findings). Next round: new merges, then rotation zone Z5.

## Rotation
| Zone | Last audited | Mode | Date |
|---|---|---|---|
| Z1 | main@6c07636870 | full | 2026-12-08 |
| Z2 | main@174c7fc4f6 | full (hot path whole, rest pattern scan) | 2026-12-08 |
| Z3 | main@91923b105d | full (pattern scan + flagged functions) | 2026-12-10 |
| Z4 | main@3be4962243 | full (pattern scan + flagged functions) | 2026-12-10 |
| Z5 | - | - | - |
| Z6 | - | - | - |
| Z7 | - | - | - |
| Z8 | - | - | - |
| Z9 | - | - | - |
| Z10 | - | - | - |

## Pending diff zones
- main@174c7fc4f6..main@6e15b66353: `hud/`, `data/`, `style/`, `scripts/` diffs not read line by line (rounds 3–7).

## Baselines
| Metric | Value | Commit | Source |
|---|---|---|---|
| siege step (3000 zombies) | 0.85 ms median (budget 4.92 ms, scale 1.23) | main@3be4962243 | `npm run bench`, cloud |
| flow rebuild | 1.77 ms median | main@3be4962243 | `npm run bench`, cloud |
| army step alloc (60 soldiers + geared hero, fixture since W-070) | 8.0 KB median of 7.9 / 8.0 / 8.0 (Node 22, with shooting) | main@3be4962243 |
| siege step alloc | 1.1 KB median of 1.1 / 1.1 / 1.1 (Node 22) | main@3be4962243 |
| army step time | 1.61 ms median (budget 4.87 ms) | main@3be4962243 | `alloc:sim … army siegeStep` ×3 |
| draw calls: fresh camp / +10 house sites / +10 tower sites | 94 / 103 / 107 | main@6c07636870 | temp spec, `BUDGET_LOG=1`, 640 × 400 |
| per-step alloc budget | 12 KB | docs/AUDIT.md §3 | - |
| per-frame alloc (400 zombies + 30 soldiers + 40 buildings) | ≈ 390 KB (software GL, upper bound) | docs/AUDIT.md §4 | A1 |

## Findings
| Id | P | One line | Where | Gain | Status |
|---|---|---|---|---|---|
| A1 | P3 | per-frame alloc ≈ 390 KB, mostly three uniform binding / attribute updates (scale with draw calls), then `zDraw`/`uDraw` double boxing | games/bastion3d view | unknown on GPU | open: needs real GPU re-measure (carried from docs/AUDIT.md §4) |
| A2 | P2 | death-fall side ratios (0.8, −0.4, −0.3, 0.85, 1.2) are literals, copied into death-fall.test.ts | games/bastion3d/src/death-fall.ts:31 | rule only (load-time, 0 runtime) | done @ 196edb1bfe |
| A3 | P3 | `nearAltar` / `nearShop` duplicate the "finished building of kind K within reach" rule | games/bastion3d/src/artifact.ts:14, hero.ts:142 | rule only (per command) | done @ 196edb1bfe |
| A4 | P3 | inventory-slot guard repeated in 9 command validators | games/bastion3d/src/commands.ts:154 | rule only (per command) | done @ 196edb1bfe |
| A5 | P3 | docs/AUDIT.md §1 + intro, CONTRIBUTING.md:25, HANDOFF.md:11 still describe the retired audit PR / squash-merge flow | docs/AUDIT.md:3 | docs only | fixed: 8f84c4e (W-037) |
| A6 | P2 | far pine LOD material (`leanFoliageMat`) drops snow frost and duplicates the leaf colour graph | games/bastion3d/src/trees.ts:73 | visual seam at 80 m in snow (unverified) + rule | done @ 196edb1bfe |
| A7 | P2 | army step alloc 12.1–13.3 KB > 12 KB on Node 22: `Math.hypot` in `solMoved` + `uGuard` cold branches; patch in patches/A7-army-step-alloc.patch | games/bastion3d/src/soldier-grid.ts:47, unit-orders.ts:51 | −3.3 to −3.5 KB/step (measured) | done @ 7223e9f84c |
| A8 | P2 | vision LOS writes ray doubles into module `let`s: 3.1–3.3 KB/step; patch in patches/A8-vision-ray-scratch.patch | games/bastion3d/src/vision.ts:90 | siege −3.1 KB, army −4.0 KB/step (measured) | done @ d655623 (W-280) |
| A9 | P3 | `walkerStep` `Math.hypot` per soldier per frame | games/bastion3d/src/footsteps.ts:41 | ≈ 90–135 KB/s (estimate) | done @ 7223e9f84c |
| A10 | P2 | `walkIntoFire` calls `crossed(G.time, dt, TICK)` per zombie per step: 7.3 KB/step; patch in patches/A10-burn-walk-tick.patch | games/bastion3d/src/zombie-burn.ts:108 | siege −7.1 KB/step (measured) | done @ 7223e9f84c |
| A11 | P3 | for…of SOL / BLD in per-tick sim systems (`fireFightStep`, `popUsed`, +5 same pattern); patch in patches/A11-sol-indexed-loops.patch | games/bastion3d/src/fire-fight.ts:41, units.ts:157 | ≈ 0.95 KB/step army (measured) | done @ 7223e9f84c |
| A12 | P2 | garrisoned soldiers scan all zombies per slot per frame to aim; use zGather (3.38 → 0.85 ms / 40 slots measured) | games/bastion3d/src/garrison-view.ts:59 (`pickTarget` since cc94ad3bf2) | −2.5 ms per frame at 40 slots, 2498 zombies (cloud) | done @ 91923b105d |
| A13 | P3 | garrison-view animation numbers are code literals, not a data table | games/bastion3d/src/garrison-view.ts:26 | rule | done @ 91923b105d |
| A14 | P3 | loot nameplates `for (const [id, l] of active)` per frame (Map entry arrays); use `active.forEach` | games/bastion3d/src/loot-labels.ts:116 | ≈ 58 KB/s at 30 labels (estimate) | done @ 91923b105d |
| A15 | P3 | "files ≤ 300 lines" stated as Biome-enforced, not checked; 7 files over 300 | docs/rules/ai-writing.md:9 | rule | done @ 3be4962243 |

## Decided
- 2026-12-09: no Node install in the cloud; CI (Node latest) is the reference for bench pass/fail, Node 22 numbers here are noted as such in reports.
- 2026-12-09: the "scratch doubles in a Float64Array, not module `let`s" rule stays a report suggestion (round 4 Decisions 2); the dev decides whether it enters docs/rules.

## Replies
The Mac writes `replies/<YYYYMMDD>.by-mac.md`, one line per item: `A<n> → W-xxx` / `A<n> wontfix: <why>` /
`A<n> question: <text>`.
