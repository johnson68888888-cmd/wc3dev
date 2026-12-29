# Reusable visual casts and [persistent auras](auras/README.md)

| Key | Cast | Extra inputs in world metres |
|---|---|---|
| pillar | Violet plasma and cooling basalt | Ground target |
| tide | Thrown trident and lifting vortex | Hold the throwing hand in `grip` from release onwards |
| rain | Falling blades | Ground target |
| storm | Lightning draw cut | Sword hand and blade point |
| current | Sweeping water cuts | Sample `Book.dancer` at each strike |
| dash / ink | Blue scales or gold ink | `Book.sprint` and `Book.leap` drive the runner |
| quake | Leap, slam and outward fracture | Right and left fists. The wave reaches the rim at `after[0]` |
| gravity | Spiral and collapse | Right and left palms. `Motion.orbit` samples each victim |
| aegis | Golden dome and broken panes | Raised hand in `tip`. Up to three impacts in `points`, none by default |
| bloom | Vines, flower and healing | `grip` and up to three receiver sockets in `points`, defaulting to the caster |
| sunshot | Piercing arrow | Nock and handle held at release. `points[0]` overrides the endpoint at chest height |
| chains | Snare and pull | Wrist and chest, held after release. The default hook follows `Motion.pulled` |
| tempest | Chained lightning | Casting palm and ordered enemy chests. The last beat hits the ground |
| glacier | Advancing frost and shattering ice | Both hands and trapped chests. `Score.frozen` gives contact time |
| firestorm | Moving fire tornado | Both hands. Track its centre with `Score.path(p,q,Score.swept(t))` |
| gate | Bone gate and three spectres | Both hands. Optional destinations for the walking spectres in `points` |
| briar | Thorn cage | Both hands and chests inside the radius. Roots grip the ground below each target |
| rift | Three cuts and shattering glass | Hilt and blade tip. Enemy chests mark the final burst |
| seraph | Feathered wings and healing | Palm and upper back. `Score.climb(t)` gives lift. Supply wounded chests |
| bloodmoon | Lunar drain | Receiving palm and enemy chests. `draw` gives starts, `after` arrivals |

Use `world.visual.rites` inside the renderer's existing frame. Preload selected layers with `equip(key)` or
let the first use prepare them. The caller owns targeting, actor motion, visibility, audio and combat outcomes.
```gdscript
world.visual.rites.cast("tempest", origin, target, radius, elapsed, id, Color.WHITE, -1., palm, Vector3.INF, chests)
```
Only the first six arguments are required. Keep ground positions and ID fixed and pass elapsed simulation seconds.
Optional `color`, `impact`, `grip`, `tip` and `points` also work as fields of a `skill/<key>` event in `rites.draw`.
White preserves the palette. Pass up to three chests or destinations in a `PackedVector3Array`. The eight casts
from tempest onwards default to a single chest above target where applicable. The gate always emits three spirits.
A positive impact time retimes anticipation. Use `t = Book.age(row, elapsed, impact) - row.hit` with `motion.gd`
and `sequence.gd` (Score). Read `Book.ROWS` from `casts.json`. Hit and life count from start, launch and after from hit.
For a separate bank, add a `res://skills/library.gd` node and await `prepare(world)`. Submit all visible casts in
one `begin()` / `finish()` pair per frame. An empty pair clears it. Run stage.mjs after changes.
Open 技能仓库 in the lab or run 尸潮孤城-技能仓库.exe. C switches stage, A cycles, H hides controls, M mutes,
F reduces shake and flash. Drag to seek. Comma and period step at 60 Hz. Run `-- qa <dir> lab skills` to test.
