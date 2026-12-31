# Bastion on Godot

Develop in `native/bastion`. Use `games/bastion3d` for comparison and severe fixes only.
[Build and test commands](../../native/bastion/README.md) apply to the Windows client and the standalone verifier.

## Clock and ownership

- Keep `bastion_core` engine-free. Only the Godot main thread touches engine objects. The bridge converts and routes.
- One worker owns the match at 20 Hz, packs reusable frames, builds summaries and saves. Poll without waiting.
  Render the latest transforms. Deliver typed events and command receipts once in order, even across skipped frames.
- Send the interface only what changed on its panel (`worker/news.rs`, laid over the last one by `tactics/news.gd`).
  Consecutive panels share their unchanged rows: the client reads them and never writes into one.
- Pick and preview against the last immutable frame. Store camera, selection and groups locally beside the save.
  Validate in the simulation. Report worker failure and replace a match only after its launch succeeds.
- Use a seat for every owner. Keep its resources, technology, population, sight, hero, inventory and AI independent.
  Configure controller, race, team, color, AI level, spawn, subsidies and free waves in mode data.
  Allow eight combat seats plus up to two wave directors and a wild guard. Teams define hostility and shared sight.
  Controller and race are independent. A lost command center eliminates its owner. A team loses with its last base.
- Resolve objectives and bases per mode. Stagger AI work by seat. Route human, automatic, AI and replay orders through
  `orders/timeline`. Validate authority. Use unit IDs and order by step, sequence and seat. Log accepted human orders
  for the next input boundary, including pause and speed. Recompute AI orders during playback.
- Keep one commander for AI and the opt-in deputy. Its five modules propose orders to one budget. Vary skill by
  decisions, never by stat bonuses. Use visible intel and public map sites. Honor manual orders for 30 game seconds.
- Give each wave source its own clock, strength, front and team. Split targets among living hostile cities.
  Its final wave wakes its own groups. Ordinary zombie camps join the first final assault and retain their rewards.
  Keep domain creatures and hall garrisons local. Endless Hell has no final assault.
  Check every start for buildable land, forest and a route to each other start. Save the assembled seats in the replay.

## Rules and data

- Use typed identities, stable source-qualified keys and one row per unit. Add behavior in its owning module.
  Build from native data. Only media and terrain baking may use shared tools.
- Load core first, then listed data packs in order. Validate fields, ranges, references and existing effects.
  Reject invalid core data. Skip a bad pack as a whole. Report the file and line. Require local data and PNG assets.
  Never execute pack code. Match source order, versions, hashes and preset before opening a save or recording.
- Keep seven adjustable values in `Options`, eleven preset-only values and separate endless, cycle and tree settings.
  Expose waves, preparation, income, enemy HP, drops, horde control and allies only once supported.
  Keep command-center sight at 32 m. Use circular noise. Keep weather, snow slowdown, rain and wells against fire,
  and wind-driven fire. Omit building wetness, projectile drift and retired content listed in `src/data/parity.rs`.
- Use `math` for simulation math and independent spawn, combat, loot, wild and map draws. Keep cosmetic draws separate.
  Never derive rule decisions from wall time, frame rate, scheduling, machine settings or hash table traversal.
- Hash rule values every 100 steps and at resolution. Keep the five reference traces fixed during refactors.
  Document the rule change before revising affected checkpoints in a separate commit.
  Replay in two fresh processes. Resume a mid-game save and compare every remaining boundary.

## Test map

Use it before and after every change to a model, move, skill or reach. Judge motion in frame sequences beside the web.

For a new character, check the [skill library](../../native/bastion/client/skills/README.md) first. Call
`world.visual.rites.cast` between the renderer's existing frame boundaries. `skill/<key>` hero events can pass
the same optional sockets. Use `skills/sequence.gd` for the contact times and paths of multi-target casts.
See [actor inputs](../../native/bastion/client/skills/ACTS.md) for mirrored bodies, paths and successive releases.
Keep damage, healing, displacement and target selection in the simulation. Run `qa <dir> lab skills` to check
the sockets, contacts, rewind, hero registration and cleanup.
For [arts and summons](../../native/bastion/client/skills/retinue/README.md), choose a single cast or a
persistent companion group. Test orders, strikes, equipment and cleanup with `qa <dir> lab skills new`.
For a [persistent aura](../../native/bastion/client/skills/auras/README.md), keep a source per bearer and
submit its position and elapsed game time with `rites.aura`. Preserve the last marks as the effect cools.
Use `qa <dir> lab skills auras` for the hold control, moving trail, rewinds and retirement.
For [wing attachments](../../native/bastion/client/skills/flight/README.md), pass the upper back and ground
transforms to `world.visual.rites.wing` in that same frame. Test the mounts with `qa <dir> lab skills wings`.

- Left list: page, group, unit. Bottom bar: one move at a time (1-9), or a fight (D) with any foe, 1v1 up to 10v40,
  starting gap, endless life and hero casts. V shows reach, R replays, Space pauses, H hides the panels.
- The gold ring is the rule's reach, the line gives the gap and what is missing. The right panel compares rule reach
  and interval with the measured ones and lists each blow.
- Pictures at 4K without a window: `lab page=human set=0 who=3 acts moves=4 at=0.3,1` for a move,
  `lab duels pairs=<page>-<group>-<item>:<foe>:<friends>:<foes>:<gap> at=1,4` for fights, `lab clicks` for click times.
- No picture flames. Build fire from small moving tongues, embers and smoke. An effect shows what its skill is named
  after. Body, contact frame, blow and effect share one clock.

## Verification

From the repo root, `npm run check:native` scans Rust, GDScript, both shader formats and MJS. Start with a purpose
comment. Keep files within 300 lines, Rust and GDScript functions within 50 and lines within 120 characters. No disabled
code, new Rust lint allowances, engine types in core, clocks or hash traversal in simulation, or copies across files
of nine consecutive code lines after removing comments and spacing. Imports and shader headers break a match.
Run `node scripts/native/check.ts --update` after cuts or `--list` for locations. New, larger or stale entries fail.
Linux `native.yml` also runs rustfmt, workspace Clippy on all targets with warnings denied, and all tests: the unit
tests with the `quick` profile, whole battles and the bridge with `release`.
It skips tests that passed with exactly the same files (`.github/actions/native`). A test may read `native/bastion`
without the scenes, scripts and tools of the client. Extend the checkout list when one needs more.

Run `npm run check:native`, the Rust tests (`--profile quick`), Clippy and packaged QA. Profile systems before changing
layout. At 5×, below 95 completed steps per 100 due falls back to 3×. Exclude pause and count effective game time.
Compare three uncapped 1080p runs per scene, full armies and effects. Report P95 main work, frame interval difference
and simulation including AI and packing. Keep GPU timing separate. Check save, load, pause, speed and ten map swaps.
Budget 1 ms main, 1.5 ms interval difference, 6 ms per mass step and 10 ms with simultaneous calamities or eight
cities. Limit peak AI work to 2 ms. Run the headless league with a 90-minute game limit. Finish nine waves.
Never walk a list or ask a map once per body in a step or a packet. Ask `Roster::of` (kinds/roster.rs) for the row of
a kind and `place` (deeds/mod.rs) for the row of an id.
While weapons fire and bodies march, `Nearby` keeps a survey of them (space/near/quads.rs). Whoever moves another body
in the march reports it with `near.moved`. A death counts there from its `Hit` event. Every marching test checks both.

GitHub compares battle speed with the last good commit (`native-speed.yml`). It cannot see frame time or pictures.
