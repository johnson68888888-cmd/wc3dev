# Reusable visual casts and [persistent auras](auras/README.md)
See [ten arts and ten summons](retinue/README.md) for their keys, sockets and independent orders.
Use [wing attachments](flight/README.md) for a persistent back socket and separate motion states.

| Key | Cast | Extra inputs in world metres |
|---|---|---|
| pillar | Violet plasma and cooling basalt | Ground target |
| tide | Thrown trident and lifting vortex | Hold the throwing hand in `grip` from release onwards |
| rain | Falling blades | Ground target |
| storm | Lightning draw cut | Sword hand and blade point |
| current | Sweeping water cuts | Sample `Book.dancer` at each strike |
| dash / ink | Butterflies or gold ink | `Book.sprint` and `Book.leap` drive the runner. `echo` adds its past poses |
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
| rift | Three cuts and shattering glass | [Blade path](ACTS.md), grip and tip. Chests mark the final burst |
| seraph | Feathered wings and healing | Palm and upper back. `Score.climb(t)` gives lift. Supply wounded chests |
| bloodmoon | Lunar drain | Receiving palm and enemy chests. `draw` gives starts, `after` arrivals |
| mirage / glaive / riposte | Copies, returning disc and parry | [Blade and hand positions](ACTS.md) |
| brand / miasma / salvo | Soul darts, acid and explosives | [Releases and contacts](ACTS.md) |
| banner / rewind / phoenix | Rally, time reversal and rebirth | [Receivers and recorded motion](ACTS.md) |

Call `world.visual.rites` inside a render frame. `equip(key)` can preload the effect at spawn.
```gdscript
world.visual.rites.cast("tempest", origin, target, radius, elapsed, id, Color.WHITE, -1., palm, Vector3.INF, chests)
```
Six arguments suffice. Use fixed world positions in metres, elapsed simulation seconds and a stable event ID.
Events named `skill/<key>` also accept `color`, `impact`, `grip`, `tip`, `points`, `echo`, `launches` and `blade_path`.
White keeps the palette. Use a `PackedVector3Array` for `points`. Most casts take up to three receivers, rewind
takes intermediate positions, and [riposte](ACTS.md) takes two live sockets and two fixed sword contacts.
A positive impact time retimes anticipation. Use `t = Book.age(row, elapsed, impact) - row.hit` with `motion.gd`
and `sequence.gd` (Score). Read `Book.ROWS` from `casts.json`. Hit and life count from start, launch and after from hit.
For a `skills/library.gd` node await `prepare(world)`. Use one `begin()` / `finish()` per frame, even if empty.
For dash and ink, use the horizontal path from origin to target, terrain height plus `radius * Book.leap(t)`
and a 0.54 s running cycle starting at t = 0. Register the body and its held parts with
[`bind_echo`](ACTS.md) and pass its tag as `echo`. Up to three poses follow the runner, one at distance.
Unbound runners leave footsteps, trails and spray without borrowing another character's body.
```gdscript
bank.bind_echo("runner", ["blademaster", "blade-sword"], Vector2(20,39), Vector2(0,19))
# Each frame, pass the same endpoints and event ID. Advance elapsed with the actor.
bank.cast("dash", p, q, 1., elapsed, id, Color.WHITE, -1., Vector3.INF, Vector3.INF,
    PackedVector3Array(), "runner")
```
Inside 39 m, a visible cast keeps its full detail if a 3 cm fragment projects to at least two pixels.
For smaller fragments the first visible cast keeps its detail too. Further casts use the distant
meshes and secondary particle counts. Keep submission order stable. A rewind starts with the same allowance.
Open 技能仓库 in the lab or run 尸潮孤城-技能仓库.exe. C switches stage, A cycles, H hides controls, M mutes,
F reduces shake and flash. Drag to seek. Comma and period step at 60 Hz. Run `-- qa <dir> lab skills` to test.
