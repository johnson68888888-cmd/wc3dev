# Character casts, blade paths and clocks

## Material and timing

| Cast | Material | Energy | Ground | Aftermath |
|---|---|---|---|---|
| phoenix | Vermilion flight feathers and a gold crest | Heat from the palms lifts the bird. Air tears fire from the quills | The dive spreads hot ash out from p | Cooling feathers and char |
| rewind | Enamel, brass, crystal and recorded bodies | The blow stops the clock dead. Its hands pull back first, then drag the body home | Colour drains around the wound. The returning body touches the recorded terrain | The dial splits and its wheels scatter. The last alarm fades at p |
| mirage | Blades and refracted bodies | Three crossing lunges leave the real blade in line for the thrust | Each foot plants before the cut | The copies shear away. The victim recoils from the last contact |
| rift | A split in the view with brittle glass edges | Each blade pass opens one seam. The seams break together | The lowest shards meet the terrain | Fragments lose their light as they fall |

`world.visual.rites.cast(key, p, q, radius, elapsed, id)` is enough for each effect. Supply a stable ID and world
positions, elapsed simulation seconds and a positive radius. Equip the key once when spawning to prepare its layers.
The lab supplies actors, camera, sound and reactions for the preview. In play the game owns those systems.
`equip` is optional. The first `cast` can prepare its layers. Run `stage.mjs` after editing assets or scripts.
Keep visibility, damage, rally, healing and resurrection with the caller. The bank only draws the effects.

| Key | Optional world coordinates and timing |
|---|---|
| rift | Supply the grip, tip and chest positions. The trail uses the latest eight blade samples. The third cut precedes the shatter at `row.after[2]`. |
| mirage | Three pincer attacks. Pass hilt, blade point, up to three chests, then an echo tag. The finishing stroke goes through the first chest. Use `Mirage.lunge(p,q,t)` for the rehearsal's body path. |
| glaive | Pass the launch hand and the expected catch hand. Update the latter after the catch. The hub cuts the ordered chest points at 0 and the next two beats and returns at the third. |
| riposte | Pass your current hilt and blade tip. The opponent's sword tracks its wrist until the bind breaks on the first beat. The rising counter lands on the second. |
| brand | Pass casting hands and up to three chests. Three barbs per chest accumulate at 0 and the next two beats. The iris bursts on the third. Supply the three hand positions at release in `launches`. |
| miasma | Hold both palms at release. The splash lands at q. `Breath.splash_time(q,chest,radius)` returns seconds after landing or infinity outside the pool. |
| salvo | Three ordered ground destinations in `points`. Pass the right, left and right releases in `launches`. The throw times are `row.draw` and each charge bounces once. |
| banner | Supply hands for the lift and up to three allied chests. The staff plants just ahead of p. Each soldier responds at its own beat. |
| rewind | From p to q and back. Supply intermediate positions in travel order, excluding p and q. Use `Rewind.trace(bank,p,q,points,Rewind.elapsed(t))` for the body. The path follows the ground and includes the jump. |
| phoenix | Ignition, flight, dive and return are centred on p. q defines the axis. Pass the two palms. Dissolve the actor on ignition and bring it back on the last beat. |

Read `row` from `Book.ROWS[key]`. Use `t = Book.age(row, elapsed, impact) - row.hit`. Launch, draw and after
are relative to the first hit. A positive impact retimes the anticipation. A negative value keeps the original.
Both `points` and `launches` are PackedVector3Array values. For live hand animation, keep the hand moving up to
release and supply its recorded position afterwards. The receiving chests and ground marks stay in world space.

For `riposte`, `points[0]` is the chest hit and `points[1]` is the opponent's moving weapon hand.
Optionally supply the fixed contact at first impact in `points[2]` and the break in `points[3]`. Calculate each
with `Duel.meet(hilt, tip, t)` using the corresponding pose at `t = 0` and `t = row.after[0]`.
Use `Duel.LAND` seconds after the return stroke for the landing. The lab animates the opponent separately.

For `mirage`, `riposte` and `rift`, the last argument of `cast` is an optional blade path. The event
field is `blade_path`. Pass 16 world-space (hilt, tip) pairs as one `PackedVector3Array`, newest pair first.
Sample 1/96 second before the current pose, then 2/96, through 16/96. Use the clip clock even after a seek.
With no recorded path the trail sweeps around the current grip. The ordinary six-argument calls still work.

Use `mirage.blade` for the approach duration, hold duration and exit time, relative to the last hit.
Keep the hilt and point still through contact. Move the bearer through the first target on exit.
For `rewind`, supply `t` to `Rewind.elapsed` to sample the running clip. Use `Rewind.shard_time(t)` for
the chips, `Rewind.recoil(t)` and `Rewind.scar(t)` for the body and `Rewind.motion(t)` for the camera. Body, camera
and chips stand still from `row.arrest` to `row.after[0]`. The hands take up the pull at `row.notch`. The return
gathers speed up to `row.after[1]`, and the dial breaks `row.crack` seconds later. Only the ground near the wound
loses its colour, so fights around the cast stay readable.

Register a body with its separate equipment just once for mirror and rewind effects. Use local axes and pose
numbers from that actor's VAT. Contact is a fraction strictly between 0 and 1 in the inclusive attack range.
`turn` corrects run facing in radians. For attacks the local leading edge already defines facing. The blade uses
vertex 4500 at frame 28. Supply your own leading edge and contact fraction for a different model.
Include the height of the edge above the local origin. Each reflection plants on the terrain, then pitches
up to 25 degrees to reach its own contact height. For tall targets, pass a reachable socket on the lower body.

```gdscript
var bank = world.visual.rites
bank.bind_echo("sword", ["blademaster", "blade-sword"], Vector2(20,39), Vector2(0,19),
    0., Vector3(1.203125,1.056641,1.84668), 8./19.)
bank.equip("mirage")
# In the existing render submission, once per frame
bank.cast("mirage", p, q, radius, elapsed, id, Color.WHITE, -1., hilt, tip, chests, "sword",
    PackedVector3Array(), blade_path)
```

A `skill/<key>` event accepts the same optional fields. See `lab/skill_cast.gd` for the complete rehearsal
and `lab/blade_checks.gd` for comparisons with earlier sword poses. `inlay.gd` adds the four optional
surface reactions to a local actor material. Use `install(world, material)` once, then `paint(mesh, kind, t, amount)`.
Kinds 1–4 are the mark, acid, ignition and reversed wound. Use `clear(mesh)` when releasing the actor.
