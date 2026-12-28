# Bastion on Godot

Develop in `native/bastion`. Use `games/bastion3d` for comparison and severe fixes only.
[Build and test commands](../../native/bastion/README.md) apply to the Windows client and the standalone verifier.

## Clock and ownership

- Keep `bastion_core` engine-free. Only the Godot main thread touches engine objects. The bridge converts and routes.
- One worker owns the match at 20 Hz, packs reusable frames, builds summaries and saves. Poll without waiting.
  Render the latest transforms. Deliver typed events and command receipts once in order, even across skipped frames.
- Pick and preview against the last immutable frame. Store camera, selection and groups locally beside the save.
  Validate in the simulation. Report worker failure and replace a match only after its launch succeeds.
- Use a seat for every owner. Keep its resources, technology, population, sight, hero, inventory and AI independent.
  Configure controller, race, team, color, AI level, spawn, subsidies and free waves in mode data.
  Allow eight combat seats plus wave and guard sources. Teams define hostility, alliances and shared sight.
  Controller and race are independent. A lost command center eliminates its owner. A team loses with its last base.
- Resolve objectives and bases per mode. Stagger AI work by seat. Route human, automatic, AI and replay orders through
  `orders/timeline`. Validate authority. Use unit IDs and order by step, sequence and seat. Log accepted human orders
  for the next input boundary, including pause and speed. Recompute AI orders during playback.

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
  Change reference hashes only in a separate behavior commit with the reason. Verify recordings in two fresh processes.

## Test map

Use it before and after every change to a model, move, skill or reach. Judge motion in frame sequences beside the web.

- Left list: page, group, unit. Bottom bar: one move at a time (1-9), or a fight (D) with any foe, 1v1 up to 10v40,
  starting gap, endless life and hero casts. V shows reach, R replays, Space pauses, H hides the panels.
- The gold ring is the rule's reach, the line gives the gap and what is missing. The right panel compares rule reach
  and interval with the measured ones and lists each blow.
- Pictures at 4K without a window: `lab page=human set=0 who=3 acts moves=4 at=0.3,1` for a move,
  `lab duels pairs=<page>-<group>-<item>:<foe>:<friends>:<foes>:<gap> at=1,4` for fights, `lab clicks` for click times.
- No picture flames. Build fire from small moving tongues, embers and smoke. An effect shows what its skill is named
  after. Body, contact frame, blow and effect share one clock.

## Verification

Run `npm run check`, the release Rust tests, Clippy and packaged QA. Profile systems before changing layout.
At 5×, below 95 completed steps per 100 due falls back to 3×. Exclude pause and count effective game time.
Compare three uncapped 1080p runs per scene, full armies and effects. Report P95 main work, frame interval difference
and simulation including AI and packing. Keep GPU timing separate. Check save, load, pause, speed and ten map swaps.
Budget 1 ms main, 1.5 ms interval difference and 6/10 ms per step for mass/simultaneous calamities. Finish nine waves.
