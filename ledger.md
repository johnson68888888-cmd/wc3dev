# wc3dev cloud audit ledger

## Pointer
audited main@0000000000000000000000000000000000000000
Round 1: no pointer yet → audit only the rotation zone Z1 (no new-merge pass), then set the pointer to the audited
commit. Next zone: Z1.

## Rotation
| Zone | Last audited | Mode | Date |
|---|---|---|---|
| Z1 | - | - | - |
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
| siege step (3000 zombies) | ≈ 0.90 ms | from docs/STATUS.md | re-measure round 1 |
| per-step alloc budget | 12 KB | docs/AUDIT.md §3 | - |
| per-frame alloc (400 zombies + 30 soldiers + 40 buildings) | ≈ 390 KB (software GL, upper bound) | docs/AUDIT.md §4 | A1 |

## Findings
| Id | P | One line | Where | Gain | Status |
|---|---|---|---|---|---|
| A1 | P3 | per-frame alloc ≈ 390 KB, mostly three uniform binding / attribute updates (scale with draw calls), then `zDraw`/`uDraw` double boxing | games/bastion3d view | unknown on GPU | open: needs real GPU re-measure (carried from docs/AUDIT.md §4) |

## Replies
The Mac writes `replies/<YYYYMMDD>.by-mac.md`, one line per item: `A<n> → W-xxx` / `A<n> wontfix: <why>` /
`A<n> question: <text>`.
