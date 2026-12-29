# Wings for the skill library

| Key | Material | Energy | Ground | Remains |
|---|---|---|---|---|
| empyrean | Three pairs of layered ivory pinions with gilded ribs | Light rises through the scapulae in three beats | Sun shafts descend from the upper vanes | Loose feathers settle |
| fallen | Crow feathers with scorched bronze shafts | Violet fire eats into the barbs | Black quills fall through wisps of smoke | The last embers cool at the landing |
| abyss | Basalt ridges over taut red membrane | Heat travels out along the fingers | The downstroke drives dust and cinders out | Carbon cools in place |
| arsenal | Two arched spars seat 26 swords in separate clasps | Blue light runs from guard to tip | A single assembled blade strikes the soil | Golden filings fall, the blades return |
| nebula | Spiral star fields seen through curved translucent vanes | The trailing edges feed a bright core | Reflected starlight contracts below the wearer | Star trails shrink into the core |
| shroud | A central eye and two smaller eyes set in each hooked wing | The feet draw a shadow up to the shoulders | The two lobes close around the target | The eyes close, ink sinks back into the soil |

Open 技能仓库 → 幻翼, run 尸潮孤城-幻翼.exe or start the client with `-- lab skills wings`.
Choose the wearer and span while paused to compare the same instant. Toggle weapons separately.
1–6 play summon, rest, run, hover, burst or fade. 完整演示 restores the full sequence.
C changes camera, A cycles the current shelf, H hides controls. Comma and period step by 1/60 s.
The rehearsal walker and camera belong to the lab. The renderer never assigns a power, target or damage.

Submit once per visible wearer between the existing frame boundaries in the world renderer.
Pass a world-space upper back transform (+Z forward), seconds, span, action, stable ID, optional
ground transform and tint. Hold the ground transform and facing fixed during a burst. The demo uses
the same blended chest track as the wearer and reads times and descriptions from `beats.json`.

```gdscript
const Flight=preload("res://skills/flight/score.gd")
world.visual.rites.wing("fallen",socket,seconds,1.,Flight.HOVER,unit_id,anchor,Color.WHITE)
```

Omit arguments after seconds to play a complete sequence. REST, RUN and HOVER can run indefinitely.
Below a projected radius of 192 pixels, lighter meshes retain the silhouette and the same contact points.
The near view uses low-detail shadow meshes for ivory, raven feathers and steel. The individual metal
clasps retract with the two three-plate supports as the swords gather. One light from the shared pool
follows the back, the contracting star field or the departing attack. The seal and assembled sword share
a ground point `Score.SWORD * span` metres in front of the caller's anchor.
Preload just the chosen wing with `equip(key)`. A separate bank uses the same setup as [casts](../README.md).
Run `node native/bastion/tools/stage.mjs` after edits to the scores, source geometry or audio mix.
`-- qa <dir> lab skills wings 1080p` checks all four mounts, five spans, chapters, playback, contacts and cleanup.
Add `bench` for two complete passes over every frame. Use `swarm` for 0, 1 and 6 wings at two distances,
or `swarm moving turn=0` through `turn=2` for live combat. Add `burst` to measure impact instead of rest.
`live.csv` records the load and starting tick, then the frame interval and the number of completed steps.
Use `steps` to split packet and idle frames. Compare `casts` separately to isolate the cost of the wings.
