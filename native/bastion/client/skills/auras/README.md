# Persistent auras

Open 持续光环 in the [skill library](../README.md) or start with `-- lab skills auras`. Each 9.45-second
rehearsal shows arrival, three running strides, a stop and decay. G holds the bearer in place with a fixed
camera and a four-pulse ambience loop without footsteps. G again replays the route. A cycles the group.
Arrows or 1–8 switch aura and preserve the viewing angle and any paused time. Drag to orbit or pan and
scroll to zoom. C switches camera, F softens flashes, M mutes sound and H hides controls. Times are game seconds.

| Key | Display | What stays behind |
|---|---|---|
| sunward | 圣盾辉光 | Sunlight broken up by the soil |
| verdure | 春华复苏 | Buds, petals and leaves |
| hoarfrost | 霜晶寒域 | Low frost lace along the outside edge |
| cinder | 熔火烙印 | Glowing coals on the outer edge |
| dynamo | 雷霆共鸣 | Charged earth beneath three moving poles |
| tailwind | 逐风飞羽 | Dust stirred up by feather wakes |
| sanguine | 鲜血虹吸 | Pool beneath the returning blood |
| haunting | 幽魂夜巡 | Dark mist under three roaming spirits |

Frost condenses from cold air flowing away from the bearer. Slender flakes skim outwards and rime melts
where it first touched the soil. For cinder the same outward flow fans hot coals. Flames bend along the
perimeter and the coals cool in place. Both leave clear ground at the bearer's feet.

Create one source per activation and bearer. A source belongs to its bank. Use the renderer's existing
`begin()` and `finish()` frame boundaries. The simulation owns the effect's radius, visibility and consequences.

```gdscript
# At activation, keep the returned source.
var aura = world.visual.rites.source("verdure", bearer_id)
# On every visible frame, including the cooling tail.
world.visual.rites.aura(aura, feet, radius, elapsed, Color.WHITE, stopped_at)
```

Start elapsed at zero. Pass the current world position in metres. The last two arguments are optional.
White keeps the authored palette. Use -1 for an active effect, then the elapsed time at deactivation.
Keep submitting until `stopped_at + Source.COOL` (1.6 s). Hold the final position when a bearer vanishes.
The source records five fixed ground samples and interpolates across missed frames. For random access,
pass a third argument to `source`, a callable returning the world position at any elapsed time. The source
caches the terrain height per mark. Call its `restart()` when changing the underlying route.
Ice mist, disturbed dust and ghost vapour use the same fixed marks as their ground materials.
Each blood stream runs from a recorded pool to the moving bearer. Its droplets share that path. Turning
or stopping leaves earlier pools at their recorded positions. The library changes no combat stats.
A bank supports 48 visible sources across the shared layers, four pooled lights and lower detail beyond 39 m.
Submit a source once per frame.
Read the example times, default radii and palettes in `../auras.json`. Run `stage.mjs` after edits.
Use `qa <dir> lab skills auras` for deterministic checks or add `swarm` for the mass battle.
