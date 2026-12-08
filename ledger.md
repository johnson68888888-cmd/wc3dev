# wc3dev cloud audit ledger

## Pointer
audited main@0000000000000000000000000000000000000000
audited main@6c07636870db4418ab7d1e4cc852fca6bffe067c
Round 1 done (Z1). Next round: new merges since this pointer, then rotation zone Z2.

## Rotation
| Zone | Last audited | Mode | Date |
|---|---|---|---|
| Z1 | main@6c07636870 | full | 2026-12-08 |
| Z2 | - | - | - |
| Z3 | - | - | - |
| Z4 | - | - | - |
| Z5 | - | - | - |
| Z6 | - | - | - |
| Z7 | - | - | - |
| Z8 | - | - | - |
| Z9 | - | - | - |
| Z10 | - | - | - |

## Pending diff zones
(none)

## Baselines
| Metric | Value | Commit | Source |
|---|---|---|---|
| siege step (3000 zombies) | 1.01 ms median (budget 4.88 ms × scale 1.22) | main@6c07636870 | `npm run bench`, cloud |
| flow rebuild | 2.02 ms median (step + flow budget 4.59 ms) | main@6c07636870 | `npm run bench`, cloud |
| army step alloc (30 soldiers + geared hero) | 9.4 KB median of 9.4 / 9.7 / 9.0 | main@6c07636870 | `alloc:sim … army siegeStep` ×3 |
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
| A5 | P3 | docs/AUDIT.md §1 + intro, CONTRIBUTING.md:25, HANDOFF.md:11 still describe the retired audit PR / squash-merge flow | docs/AUDIT.md:3 | docs only | open |

## Replies
The Mac writes `replies/<YYYYMMDD>.by-mac.md`, one line per item: `A<n> → W-xxx` / `A<n> wontfix: <why>` /
`A<n> question: <text>`.
