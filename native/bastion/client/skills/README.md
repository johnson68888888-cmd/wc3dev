# Reusable visual casts for Bastion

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
| aegis | Golden dome and broken panes | Raised hand in `tip`. `points` gives up to three impacts, none by default |
| bloom | Vines, flower and healing | `grip` and up to three receiver sockets in `points`, defaulting to the caster |
| sunshot | Piercing arrow | Nock and handle held at release. `points[0]` overrides the endpoint at chest height |
| chains | Snare and pull | Wrist and chest, held after release. The default hook follows `Motion.pulled` |

Use the hero renderer's `world.visual.rites` inside its existing frame. Call `equip(key)` during loading to
prepare only the new hero's layers. First use also works. A visual event can use `skill/quake` etc. in
`rites.draw` to keep names separate from wild skills. The caller owns combat rules, actor motion, visibility and sound.
For a standalone bank, add a `res://skills/library.gd` node and call `prepare(world)` once. Submit all visible
casts in one pair per frame. Send an empty pair to clear the last frame.
```gdscript
bank.begin()
bank.cast("chains", origin, target, radius, elapsed, event_id, Color.WHITE, -1., wrist, chest)
bank.finish()
```
Only the first six arguments are required. Use fixed ground positions, elapsed simulation seconds and a stable ID.
Optional arguments are `color`, `impact`, `grip`, `tip`, `points` (PackedVector3Array). White preserves the palette.
A positive impact time retimes anticipation. `t = Book.age(row, elapsed, impact) - row.hit` drives `motion.gd`.
`Book.ROWS` reads `casts.json`. Hit and life count from start. Launch and after are offsets from hit. Run stage.mjs
after changes. `volley` spans the silver strikes. `cut` holds trim-in and length in 60 Hz frames.

Open 技能仓库 in the lab or run 尸潮孤城-技能仓库.exe. C changes stage, A cycles, H hides panels, M mutes,
F reduces shake and flash. Drag to seek. Comma and period step at 60 Hz.
Use `-- qa <absolute-directory> lab skills` for contact and playback tests. Append `bench` or `bench battle matched`
for frame times, `swarm` for two distances or `swarm moving turn=0` through `turn=2` for live combat.
For capture append `movie fps=60`, optionally `quiet` or `resume`. Mux with the staged sound using
`node native/bastion/tools/skill-reel.mjs shots/takes shots/skills.mp4 full 2160` with a new filename.
Choose `full`, `cut` or a key. Default output height is 1080.
