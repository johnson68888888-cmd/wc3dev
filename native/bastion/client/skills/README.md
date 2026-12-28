# Reusable visual casts for Bastion

| Key | Material | Source | Contact | Remains |
|---|---|---|---|---|
| pillar | Violet plasma, gold flame | A column | Broken ground and a second burst | Cinders and cooling basalt |
| tide | Water, spray | Thrown liquid trident | A vortex lifts a foaming crown | Falling droplets and wet ground |
| rain | Luminous blades | A converging blue volley | A suspended gold blade plunges | Hot cracks, falling chips |
| storm | Ionized air | A lateral draw cut | Branches connect storm and earth | Dust and a fading scorch |
| current | Water sheets | Successive sweeping cuts | Curling edges shed droplets | Separate dark wet arcs |
| dash / ink | Wing scales or ink | Motion between two points | Footfalls scatter flecks | A suspended wake |

Open 技能仓库 in the model lab or run 尸潮孤城-技能仓库.exe. The showcase grants no abilities.
C switches between stage and battlefield. A cycles all takes, H hides the interface, M mutes the take.
F reduces camera shake and flash. Drag the timeline to pause and seek. Comma and period step at 60 Hz.

Attach one `res://skills/library.gd` node to the prepared battlefield and call `prepare(world)` once.
Use a single begin/finish pair per visible set, including the first empty frame after the final effect.
```gdscript
bank.begin()
bank.cast("tide", origin, target, radius, seconds_since_start, event_id, Color.WHITE)
bank.finish()
```

Use fixed world positions in metres, elapsed simulation seconds and a stable event seed.
White preserves the palette. Optional arguments after the colour are `impact`, `grip` and `tip`.
Pass a positive first-hit time to retime anticipation. The remaining durations stay in simulation seconds.
For tide, sample the throwing hand until release and hold that position for the flight. For storm, pass
the hand and point of the drawn blade. The caster, target selection, visibility, sound and damage belong to the caller.
`casts.json` drives lab, pose baking and sound. Hit and life count from start. Subsequent hits use offsets.
`volley` spans the first to last silver strike. `cut` holds the trim-in and retained length in 60 Hz frames.
`Book.ROWS` exposes those values. `Book.age` maps external time. `Book.dancer`, `sprint` and `leap` sample motion.
Run stage.mjs after changing timing. For GPU checks, pass `-- qa <absolute-directory> lab skills` to Godot.
Append `movie fps=60` to capture, `quiet` for reduced flashes or `resume` to skip identical complete takes.
For frame times use `bench` or `bench battle matched`. Use `swarm` for the same crowd at two distances.
Run `swarm moving turn=0`, then turns 1 and 2 for live tests. To mux a movie with its staged sounds, run
```powershell
node native/bastion/tools/skill-reel.mjs shots/takes shots/skills.mp4 full 2160
```
Use `cut` for the short edit or a key for one take. The default size is 1080p. Each output needs a new filename.
