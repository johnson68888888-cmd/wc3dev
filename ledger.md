# wc3dev cloud audit ledger

## Pointer
audited main@0000000000000000000000000000000000000000
audited main@6c07636870db4418ab7d1e4cc852fca6bffe067c
audited main@174c7fc4f634a4ad330f24ae020b2513637b51ee
audited main@a0258d6f356ee1041c0bf2d6f499d1fb10f5d53e
Round 3 done (new merges W-042 … W-109, 8028 lines, pattern scan + benches). Next round: pending diff zone below, then new merges, then rotation zone Z3.

## Rotation
| Zone | Last audited | Mode | Date |
|---|---|---|---|
| Z1 | main@6c07636870 | full | 2026-12-08 |
| Z2 | main@174c7fc4f6 | full (hot path whole, rest pattern scan) | 2026-12-08 |
| Z3 | - | - | - |
| Z4 | - | - | - |
| Z5 | - | - | - |
| Z6 | - | - | - |
| Z7 | - | - | - |
| Z8 | - | - | - |
| Z9 | - | - | - |
| Z10 | - | - | - |

## Pending diff zones
- main@a0258d6f35..main@9169f4ff5c: 66 merges, 4846 product lines (W-110 … W-171), not read; includes a failing `models.bench.ts`.
- main@174c7fc4f6..main@a0258d6f35: `hud/`, `data/`, `style/`, `scripts/` diffs not read line by line (round 3).

## Baselines
| Metric | Value | Commit | Source |
|---|---|---|---|
| siege step (3000 zombies) | 1.01 ms median (budget 4.98 ms, scale 1.25) | main@174c7fc4f6 | `npm run bench`, cloud |
| flow rebuild | 2.02 ms median (step + flow budget 4.60 ms) | main@174c7fc4f6 | `npm run bench`, cloud |
| army step alloc (60 soldiers + geared hero, fixture since W-070) | 12.7 KB median of 12.8 / 12.7 / 12.1 (Node 22, over budget; CI green) | main@a0258d6f35 | `alloc:sim … army siegeStep` ×3 |
| draw calls: fresh camp / +10 house sites / +10 tower sites | 94 / 103 / 107 | main@6c07636870 | temp spec, `BUDGET_LOG=1`, 640 × 400 |
| per-step alloc budget | 12 KB | docs/AUDIT.md §3 | - |
| per-frame alloc (400 zombies + 30 soldiers + 40 buildings) | ≈ 390 KB (software GL, upper bound) | docs/AUDIT.md §4 | A1 |

## Findings
| Id | P | One line | Where | Gain | Status |
|---|---|---|---|---|---|
| A1 | P3 | per-frame alloc ≈ 390 KB, mostly three uniform binding / attribute updates (scale with draw calls), then `zDraw`/`uDraw` double boxing | games/bastion3d view | unknown on GPU | open: needs real GPU re-measure (carried from docs/AUDIT.md §4) |
| A2 | P2 | death-fall side ratios (0.8, −0.4, −0.3, 0.85, 1.2) are literals, copied into death-fall.test.ts | games/bastion3d/src/death-fall.ts:31 | rule only (load-time, 0 runtime) | open |
| A3 | P3 | `nearAltar` / `nearShop` duplicate the "finished building of kind K within reach" rule | games/bastion3d/src/artifact.ts:14, hero.ts:142 | rule only (per command) | open |
| A4 | P3 | inventory-slot guard repeated in 9 command validators | games/bastion3d/src/commands.ts:154 | rule only (per command) | open |
| A5 | P3 | docs/AUDIT.md §1 + intro, CONTRIBUTING.md:25, HANDOFF.md:11 still describe the retired audit PR / squash-merge flow | docs/AUDIT.md:3 | docs only | fixed: 8f84c4e (W-037) |
| A6 | P2 | far pine LOD material (`leanFoliageMat`) drops snow frost and duplicates the leaf colour graph | games/bastion3d/src/trees.ts:73 | visual seam at 80 m in snow (unverified) + rule | open |
| A7 | P2 | army step alloc 12.1–13.3 KB > 12 KB on Node 22: `Math.hypot` in `solMoved` + `uGuard` cold branches; patch in patches/A7-army-step-alloc.patch | games/bastion3d/src/soldier-grid.ts:47, unit-orders.ts:51 | −3.3 to −3.5 KB/step (measured) | open |

## Replies
The Mac writes `replies/<YYYYMMDD>.by-mac.md`, one line per item: `A<n> → W-xxx` / `A<n> wontfix: <why>` /
`A<n> question: <text>`.
