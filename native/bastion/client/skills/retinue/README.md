# Arts and summons

All twenty keys accept the [standard cast arguments](../README.md). Use the full cast for a single scripted
action. Each summon also supports independent movement, combat, injury, death and cleanup. The caller chooses
the hero, assigns its stats and owns the combat consequences. The campaign has no automatic grants.

## Full casts

Preload with `world.visual.rites.equip(key)` when the hero appears. Each frame, submit during the existing
`begin()` and `finish()` interval. The first six arguments are sufficient. Pass persistent world positions in
metres, elapsed simulation seconds and a stable event ID. The equivalent hero event name is `skill/<key>`.

```gdscript
var bank = world.visual.rites
bank.cast("ark", origin, landing, radius, elapsed, event_id)
bank.cast("flashstep", origin, target, radius, elapsed, event_id + 1,
    Color.WHITE, -1., hand, blade_tip, enemy_chests)
```

Read `Book.ROWS[key]` from [casts.json](../casts.json). Anticipation ends at `hit`. Use
`Book.age(row, elapsed, impact) - row.hit` for the local clock. The additional beats in `after` are offsets
from the first contact. Some are transitions or releases. Resolve actual hits in the simulation.
Use `points` for optional world-space sockets in order. Fixed destinations stay fixed during travel.
The [lab director](../../lab/retinue/director.gd) is an example of synchronizing actors to those times.

| Key | Skill | What to synchronize |
|---|---|---|
| stillness | 时停·刹那斩 | Blade grip and tip, victim chests. Freeze the actor through the first release |
| avatar | 金刚法相 | Punching hand and the ground under the fist |
| torrent | 苍龙吐息 | First chest and the dragon's animated mouth |
| grapple | 霸王擒杀 | Gripping hand and the landing location of the lifted enemy |
| flashstep | 雷光连闪 | Blade segment and three chests. Strike in the order 1, 2, 3, 2 |
| rampart | 玄武重垒 | Four incoming impacts against five shell plates |
| singularity | 黑洞湮灭 | Casting palm, collapse centre and release |
| incarnate | 白虎真身 | Hide the caster during the tiger rush |
| ordnance | 天工神炮 | First chest. Use the gun muzzle at launch and the delayed blast |
| exchange | 斗转星移 | Exchange both actors at their respective gates |
| bastion | 镇岳神犀 | Chests caught by the horn and the direction of knockback |
| hunt | 阴阳双豹 | One chest between the two flanking paths |
| kitsune | 九尾妖狐 | Ordered chests receiving successive wisps |
| coil | 盘天巨蟒 | First victim in the coil, then two ankle contacts along the tail sweep |
| cavalry | 玄甲铁骑 | Three lane contacts for the outward and return passes |
| howdah | 天工战象 | Three consecutive endpoints for the mounted bow |
| swift | 机关玄燕 | Six interception coordinates, two per bird |
| sovereign | 万骸君王 | Blade contact on the ground, then chests supplying captured souls |
| beacon | 衔灯仙鹤 | Friendly chests receiving pulses from the swinging lantern |
| ark | 云海巨鲲 | Passengers ride `sky.gd`'s `deck(bank, origin, landing, t, slot)` for slots 0–2 |

## Independent companions

Use [companions](../../../src/companions/mod.rs) in the simulation. A group belongs to one living owner.
Start with `Kind::profile()` or customize the member count (1–8), lifetime, inherited health and power percentages,
speed, range, perception, windup and recovery. Timing uses 20 ticks per second. The initial order is automatic.

```rust
use bastion_core::companions::{Group, Kind, Order, Owner, P};

fn call_riders(owner: Owner) -> Result<Group, &'static str> {
    let kind = Kind::Cavalry;
    let mut band = Group::summon(kind, owner, kind.profile())?;
    band.command(Order::Guard(P(8., 4.)));
    Ok(band)
}
```

- `Follow` holds formation. `Guard(P)` watches 62% of the usual perception radius around a point.
  `Mark(id)` accepts only the specified eligible contact. `Auto` seeks around the owner.
- Call `group.advance(owner, contacts, &mut hits)` once per simulation tick. Pass a local slice of `Contact`
  with unique IDs and current health. Clear the shared `Vec<Impact>` once per tick before advancing groups.
  Ordinary attacks select enemies. Swallows intercept missiles. Cranes and carriers choose wounded friends.
- Resolve each `Impact` once. Its `origin`, `contact` and `destination` separate the attacker's position,
  the victim's previous position and the intended displacement. Apply armour, terrain and skill-specific rules
  in the owner. Use `group.claim(slot)` for confirmed sovereign kills and `group.damage(slot, amount)` for hits
  on a member. For a carrier, keep the passenger at the member until delivery or release.
- Retain a group through retirement until `group.finished()`. Owner death, expiry and individual death all
  allow the exit animation to complete. The [exercise](../../../src/companions/exercise.rs) is an isolated
  example with local health, movement and confirmed hits.

Serialize consecutive `group.figures()` samples in stable slot order. Use the same sample twice while paused.
Pass both samples intact. Travel, turn, bank and gait keep a moving member continuous across ticks. The renderer
uses half a tick of smoothing before a foot plants. An interrupted gesture can carry a short `release` with a
relative aim and no target. Only `Impact` can damage or heal. Supply the interpolated simulation time for
`clock` and the contact age in seconds. The returned socket is in world space. A hidden member returns
`Vector3.INF`. Keep each member's event ID distinct.

```gdscript
var socket = bank.follower(key, previous[slot], current[slot], alpha, member_id, slot, clock)
bank.contact(confirmed_impact, seconds_since_contact, member_id)
```

For an existing unit controller, `bank.companion(key, root, action, phase, id)` accepts an upright
`Transform3D` with local +Z forward. Use `Arrive`, `Idle`, `Walk`, `Attack`, `Hit` or `Die` and a phase in [0,1].
For the serpent, `Attack` holds one victim and sweeps two more, while `Seize` tightens on a single victim.
The group controller uses `Seize` automatically and still reports its strike at phase 0.54.
Optional arguments are visibility, variant, aim, glow, elapsed time, colour and motion. For a custom crossfade,
pass `Vector4(idle_phase, idle_weight, walk_phase, walk_weight)` last. Normalise each phase to [0,1]. Weights
are nonnegative and sum to at most one. The active clip receives the remaining weight. Equipment, surface
particles and socket positions use the same quantised palette samples. See [follower.gd](follower.gd) for
stride, aim and flight height.

## Rehearsal and assets

Run `-- lab skills summons`. Press 1 for the entire cast, 2 for follow, 3 for guard, 4 to mark or 5 for auto.
Click 甲, 乙 or 丙 to select a mark. While paused, compare the same instant across the ten-second histories.
Press R to replay. Each history uses the live controller and mixes a seekable effects track from confirmed actions.
Use `-- qa <dir> lab skills new listen 1080p` for contacts, steering, playback, sound, equipment and cleanup.
Append `no-stills` to check all poses and views without saving test images.
For the moving horde, use `-- qa <dir> lab skills swarm moving orders turn=0 1080p` and repeat with turns 1 and 2.
The `orders` run measures 0, 15 and 30 members using consecutive samples and impacts from the rehearsal.
The `pets` run uses the direct pose API. Neither adds combatants to the battle.

The stage build uses the checked-in [source meshes and materials](../../../../../art/rites) and requires no
online account. [Packing tools](../../../tools/companions) bake palettes, sockets, distance meshes and sound.
Packing checks the seams of the two looping clips and foot contact during the stance phase of each gait.
The optional authoring scripts `reduce.mjs` and `author.mjs` use `ORIGINALS` pointing to the local source
archive for an artist replacing a model. Run `node native/bastion/tools/stage.mjs` for ordinary builds.

`reduce.mjs` thins an original along its texture seams, then `author.mjs` adds the skeleton and the clips. Trunk
keyframes are in `carriage.mjs`, `titans.mjs`, `saddle.mjs` and `wings.mjs`. `limbs.mjs` then solves each leg from
where the trunk has gone to its place on the ground. Edit the keyframes for a new pose and leave the legs alone.
The row at the contact phase of an attack also fixes the height of the horn, bite, fist or blade. After changing it,
run the lab checks, which measure that point against the target.
