# Status

Read at the start of every session; update before finishing. Current state only — history is in `git log`.

## Now

The migration to this structure is done (no `lib/` or JS sources left); work now is optimisation and new content.

- **Stack**: npm workspaces, Vite 8 single-file builds (`dist/<game>.html`), TypeScript 7 (native tsc), Biome 2,
  Vitest 5, Playwright, knip, CI (PRs: check + bench, ≈ 1 min; `e2e.yml`: 4 e2e jobs on main after merges, daily
  and on demand, a failure opens an `e2e-failure` issue, so run the e2e specs a change touches locally before
  merging); main builds `dist/` and deploys it to GitHub Pages (`pages.yml`); `dist/` is not committed.
  three 0.187 WebGPURenderer + TSL only, no GLSL (`docs/notes/three.md`). Without a WebGPU adapter pages show
  「需要最新版浏览器」; `#webgl` runs the WebGL 2 backend.
- **`npm run check`** (`scripts/check.ts`) runs every step in parallel and prints one line when all pass.
- **Size / shape rules** (Biome): functions ≤ 50 lines, files ≤ 300 lines (tests too), cognitive complexity ≤ 15,
  no import cycles, no parameter reassignment, no floating promises, sorted imports. The other CLAUDE.md rules are
  text scans in `scripts/docs.test.ts` (docs match the code) and `scripts/rules.test.ts` (code rules); each file's
  header lists what it checks.
- **Packages**: `core` (loop, commands, events, SoA and packed stores with save / load, spatial hash, min-heap and
  bucket queue, rng, state hash, IndexedDB save slots), `input` (Pointer Events + action map, key labels for help),
  `procgeo` (incl. `branchGeos` bare trees, `heightField` + `hillsH` terrain, `bakeStatic` / `bakeRigid`,
  `smoothNormals`), `kit`, `figure` (11-part hierarchical bodies with elbows / knees, procedural armor / weapons,
  interleaved GPU-posed `Crowd`), `brute` (boss model /
  rig), `sfx`, `rts` (`/sim`: flow field, A*, nearest open cell, `line4` / `eachDiscCell`; `/view`: ghost), `render`
  (renderer start-up, night stage, graded post, `autoQuality`, `runFrames`, `warmUp`, `release`, `InstanceCells`,
  `ModelInstances`, `setInstance` / `showInstances`, `Flames`, particles + `burst`, debris, flash lights, shock rings
  (`HOT_RING` / `DUST_RING` looks), cracks + `crackGlow`, `groundPicker`, GPU texture baking `bakeTexture` /
  `bakeLayers` / `bakeMaterial` (repeat bakes without a recompile) + tileable TSL noise), `devtools` (perf HUD,
  error overlay, Vite plugin, frame cost). No `ui` package yet
  (CLAUDE.md §3): the games' Preact HUDs share no component; extract one when a second game needs it.
- **bastion3d**: sim is strict TS without DOM / three (`tsconfig.sim.json`, checked); every change goes through
  `command()` (recorded log), sim emits events that `present.ts` turns into fx / sound / UI (one effect recipe per
  event: `data/event-fx.ts`); numbers in `data/*.ts` (UI texts format them: `hud/describe.ts`); seeded rng streams,
  fixed 20 Hz step, `stateHash()`, replay from seed + commands; save / load (structured clone, IndexedDB, autosave on
  hide); views interpolate between steps (`loop.alpha`). Each game has a map spec (seed, size, water, relief;
  `data/map.ts`): `useMap` regrows the grid (`grid.ts` live bindings `N` / `HALF` / `gBlock`…) with `genMap`
  (`map-gen.ts`: sea / lakes, cliff levels, ramps, forest, then `wide-paths.ts` fells trees so every spawn side and
  larger clearing joins the camp by a passage 3 cells wide; waves spawn and the flow field steers only on it, so fat
  zombies and the boss never wedge between trees; walking zombies shove sleepers in their way aside),
  flow field and zombie hash; everything stands on `groundY`
  (`heights.ts`), picking marches the relief; `world.ts` rebuilds terrain, water, splat bake, forest, grass, ground maps
  and minimap (`afterWorld` waits for it). HUD and menus are Preact (`src/hud/`), colours are CSS palette variables
  (`style/base.css`). `#nodraw` runs the game without rendering. Controls are WC3-style (`data/bindings.ts`): digits
  recall control groups (Shift+digit adds, Ctrl+digit stores, twice jumps the camera), selecting the town
  hall opens its build page (B toggles it; Back shows the hall's own card), then 1–9 build; a drag while placing
  builds a wall line or a row of other buildings (`PLACE_VIEW.rowMax`); sites show the model rising inside a green
  shell (`site-view.ts`); double click selects one kind (soldiers or
  buildings) on screen; several buildings can be selected (box takes them when it holds no soldiers): train / upgrade /
  rally go to every selected building of the first one's kind, repair / demolish to all. WC3-style HUD in forged iron
  (riveted bronze-rimmed panels, ember glow): framed top bar (resources, hanging wave plaque) and one full-width bottom
  console: minimap | selection panel (portrait, health, stats or unit grid) | 4 × 3 icon command card
  (`hud/card-pages.ts`: orders, building actions, idle, build page). WC3 orders (`@wc3dev/rts/sim` orders.ts): M move, A
  attack, S stop, H hold, P patrol, from keys or the card; M / A / P aim, then a left click gives the order; right click
  moves or attacks the zombie under it. The camera pans with the arrow keys only. Biome (temperate / snow) and weather
  (clear / rain / snow / fog) are view-only parts of the map spec (`weather-view.ts`). The start menu is a lobby
  (`hud/lobby.tsx`): seed, size, water, relief, biome, weather, a preview laid out in `preview-worker.ts`. Hero: the
  altar (`BDEF.altar`, `trains` drives the card; the `shop` building sells items) summons one 守夜人
  (`train.ts`: one alive or queued, cheaper revival); `hero.ts` derives its def from level and items (`heroDef`),
  levels from kills nearby, and runs the
  6-slot inventory (buy / sell near a shop, use, move; `data/items.ts`); `G.hero` is saved. Skills (`hero-skills.ts`,
  `data/skills.ts`): a point per level, four skills of 3 levels (pierce line, flare patch with slow, aura, instinct
  adding crit odds), the ultimate (dawn: damage, stun via zombie `stun` / `slow` columns, heal) learnt by level, talent
  pairs at 3 / 5 / 7 / 9; cooldowns only, no mana; `learn` / `talent` / `cast` commands, `heroCast` / `heroLearn` /
  `talentPick` / `flareBurn` events; the card shows cast buttons and a learn page (`hud/hero-card.ts`). WC3 combat stats
  (`combat-stats.ts`; optional `UnitDef` / `ZombieType` fields, `ARMOR_K`): armor (soldiers: `uDamage`; zombies:
  `zDamage`, hero skills ignore it), crit odds × `critMul` (projectile `crit` column, `zombieCrit` event), evasion of
  zombie blows and of single-target shots (`zDodges`; `evaded` event); seeded rolls (hero / units / zombies streams).
  Floating combat text (`float-text.ts`: pooled DOM labels, white hits, big red crits, 闪避), switched in the top bar's
  设置 popover. Settings (`hud/settings.tsx`, `prefs.ts` in localStorage, view only): graphics preset (auto or a pinned
  quality step, render `pinStep`), health bars (hurt / always / hero), loot beam filter by grade (`lootBeamShown`,
  `data/quality.ts`; `loot-view.ts` draws the beams), volume per sfx bus (master / fx / ambient / music), key
  rebinding (`keymap.ts`: slots in `data/settings.ts`, swaps, fixed keys, input `rebind` / `captureKey`), pointer lock
  (setting 鼠标锁定, on by default: input `lock` option, drawn `#vcursor`, HUD events forwarded; menus and popovers
  unlock). Soundtrack
  (`music-view.ts`, view only): calm music and birds by day, dark music and crickets at night (`G.night`),
  battle music while the boss is up, silence after the end. The hero has its own
  figure, material and gaits (`hero-model.ts`, `hero-gear.ts`, `hero-mat.ts`, `hero-pose.ts`): surface classes in
  `aSkin` (cloth, skin, eye, metal, leather, glow; `hero-look.ts`), a cape on figure rig part 11; idle / walk / shot
  reuse the soldier rig (hero style: two-handed carry while walking), the view-only cast modes (`HERO_ANIM`; two-handed
  tables in `data/hero-pose.ts`, fk-solved, tested in `pose.test.ts`) are timed by `hero-view.ts`, which holds a
  cast's effects until the shot leaves the pose and drives the rune glow. No imported models: every model is
  procedural (figure / kit / procgeo) and shaded in TSL. Neutral camps
  (`camps.ts`, `data/camps.ts`): placed per map (tier by distance), guards are sleeping zombies with `Z.camp` set and
  more hp / power (`zEmpower`, `zPow`); a leash (`guard.ts`) sends them home to sleep healed; clearing one pays gold
  and hero xp (`rewards.ts`; guards and leaders drop gear). Night (`night.ts`, `data/night.ts`):
  `G.night` from dusk before a wave to dawn after it (never after the final wave): zombies faster and harder hitting,
  soldier / tower target range × `NIGHT.sight` (`sight()`), elites (`Z.rank`, `ZRANK`: elite, champion, camp leader)
  and champions queued into night waves; `night-view.ts` eases an overcast-sun day look to dim moonlight and red
  fog, the wave plaque shows 白天 / 夜晚. Ranked zombies draw their own figures (`zombie-elite-models.ts`,
  `zombie-brute-models.ts`; `ZVAR_RANK` in `crowd-models.ts`) with the same materials, so no new pipelines. Zombie
  gaits (`zombie-pose.ts`, `data/zombie-pose.ts`): limping shamble, runner sprint, claw swipe with an elbow snap,
  a flinch when hit, idle sway, a death fall shared with soldiers (`death-fall.ts`: knees buckle, then backward or
  face down; `death-fall.test.ts`);
  feet stay planted (`gait.test.ts`). `__zshow(lock, ranked)` is a close-up of the zombie figures. The final wave
  wakes every sleeping zombie (`finalAssault` in `waves.ts`); camp guards drop their leash once `G.finalSpawned`.
  Next: more heroes.
- **bastion3d gear** (phase 1 of the gear design): kills roll drops on the `loot` rng stream (`loot.ts`; sources,
  odds and pity in `data/loot.ts`: zombie type, camp guard, `Z.rank` elite / champion / leader), item level from the
  night, five qualities (`data/quality.ts`), a base and random affixes (`data/affixes.ts`, `gear.ts`); items lie in
  `G.loot.drops` (saved, hashed), the hero picks them up walking by (`pickup.ts`: one weapon, a full pack leaves them,
  after 60 s they fly to it; `dropItem` puts gear down), sells them at a shop; `loot-view.ts` draws a gem and a
  quality-coloured light pillar per item. Orange items roll a legend (`data/legend.ts`, `legend.ts`) on its fixed
  base: chain lightning on hero hits, split pierce, ember ground after flare (`G.hero.embers`), corpse bursts (queued,
  set off at the end of the step: `zEach` is not re-entrant), dawn plate (shorter cooldown, `G.hero.ward`), cloak (aura
  shots heal); one of a name at a time. Sets (`data/sets.ts`, `sets.ts`): chiefs and bosses may drop set pieces
  (purple, green-gold light); bonuses count distinct pieces (hunter: crit, homing arrow on crits; wall guard: building
  damage cut, soldier armor near the hero by a wall via `G.hero.guard`, set at step end in `set-step.ts`).
  Forge (`forge.ts`, `data/forge.ts`; near a shop, buttons on the hero's learn page then a slot click): salvage
  into materials (`G.mats`), upgrades +1..+5 on the main affix (`Gear.up`, may fail from +4), reroll of a non-main
  affix. Gear presentation lives in `present-gear.ts` (`fx-play.ts` plays recipes). Legacy (`legacy.ts` record in
  its own IndexedDB store, rules in `legacy-gear.ts`): shards per game, a 3-slot vault of heirlooms (stored at item
  level 3, growing a level per night back to their own), one brought in by the recorded `legacy` start command.
  Legacy talents (`TREE`, bought with shards in the menu; `G.tree` from the start command, `tree.ts`): start gold /
  wood, hero hp / damage %, extra rangers; a pure-game switch skips the command. Purple / orange / set drops get a
  banner and a screen flash (`lootAnnounce`, `LOOT_CEREMONY`).
  Trials (`data/trials.ts`, `G.trial` from the start command, picked in the menu): a win at the top trial unlocks
  the next; zombie hp, shards, drop levels grow; rule changes stack every other level (`TRIAL_RULES`, `ruleOn`).
  Codex (`codex.ts`, menu panel): entries lit by carried gear, a full page pays shards once.
  Not yet: unlocks (heroes, loot pools, blueprints).
  Soul stones (`stones.ts`, `data/stones.ts`): orange gear and some purple have a socket
  (`Gear.sock`), stones come from chiefs / bosses and fused shards into `G.stones`; the learn page's 镶嵌 turns a
  socket through the stock; one bonus per kind (`socketedBonus` in `heroDef`).
  Cursed gear (`curse-roll.ts`, `curses.ts`): 8% of purple / orange drops, affixes × 1.6, thirst (`healable`) or
  bleed (`curseStep`); no sale / drop / salvage; Shift+click at a shop purifies (`purify` command).
  Growth gear (`data/growth.ts`): the blood blade from chiefs / mid bosses counts hero kills (`Gear.grow`, fed in
  `heroKill`), +1 attack per 100 up to 15, then awakens (lifesteal on hero shots, `heroSteal`); two carried at most.
  The soul box (`SOULBOX`, `devour.ts`, `Gear.ate` / `lock`) shares those drops; at the altar it devours gear
  (`devour` command), one affix each, and awakens at the last.
  Quest gear (`data/quests.ts`, `quests.ts`): some purple drops carry a sealed condition (`Gear.quest`, progress
  `qn`; hooks at nightfall / dawn, dawn's stuns, hero boss kills); met, the item awakens (`woke`, affixes × 1.3).
  Hero artifact (`artifact.ts`, `data/artifact.ts`): 晨星之弓 crafted at the altar (`craft` command, hero level 6,
  essence + gold, `Gear.art`); pierce becomes chain lightning (`arc` in `legend.ts`), dawn stuns longer.
- **boss**: TS modules on the shared packages (`brute`, `sfx`, `render`), Preact controls.
- **_template**: small coin game on the target stack (rules, replay, save / load and random-command invariant
  tests, sim bench with time and allocation budgets, autosave on hide + 「继续上一局」); `npm run new-game <name>`
  copies it, adds its CODEMAP section, CLAUDE.md entry and a CI e2e group, so `npm run check` passes at once.

## Rendering facts (bastion3d unless noted)

- Adaptive quality: median frame time of 30 frames steps down pixel ratio and `DETAIL` levels (shadow map, forest
  LOD distance, grass) at budget × 1.2 (two steps above × 2), probes back up after 4 windows; the next visit starts
  at the level saved in localStorage. `#perf` shows the perf HUD.
- Forest: `InstanceCells`, 40 m cells culled per pass, coarse far LOD, shadows from coarse proxies on their own grid
  (`SHADOW_LAYER`; sizes in `FOREST_CELLS`), flat cards far away; one pine variant casts every pine's shadow.
- Hero skill effects (`skill-fx.ts`, looks in `data/skill-fx.ts`): pooled `FxInstances` (packages/render) with
  additive TSL materials: pierce bolt and trail, fire rain meteors (spawned per frame from the sim's flare zones),
  burning ground and its flames, dawn light pillar and sun disc; one draw call per pool while live, 5 pipelines.
- Ground layers: two array texture pairs by size (`groundLayer`), so the ground shader samples 12 textures (≤ 16).
- Buildings: `ModelInstances` (one InstancedMesh per model × material); triplanar surfaces are layers of one array
  texture (`SURF_MAT`, `mergeLayers`); one merged shadow proxy per model.
- Hit feedback: a hit zombie glows `ZOMBIE_VIEW.flash` (emissive from `aBlend.x`, zombies only) for `flashT` s;
  ruins puff smoke and embers (`smoke` / `embers` recipe parts, × building width).
- Soldier & zombie crowds: 11-part hierarchical GPU skeletal FK (`crowd-pose.ts`, `soldier-pose.ts`, `data/pose.ts`)
  with real elbow / knee bending, biomechanical walk (swing-leg knee flex, heel strike, counter-swinging arms, hip
  sway / bob), breathing idle, two-handed crossbow / rifle aim + shot recoil, hit flinch, smooth view-side pose
  blending via one interleaved instance buffer (6 vertex buffers ≤ 8), and multi-surface PBR shading: soldiers and
  the hero share `surface-look.ts` (woven cloth, scratched plate, cracked leather, skin grain), zombies keep veined skin
  (`crowd-mat.ts`). Ranger: stubble and moustache, sniper: beard and moustache (figure `head`). Soldiers (ranger,
  sniper, hero 守夜人) cast shadows via cheap LOD 2 proxies (`#units` shows them
  up close); zombies use three LODs (≤ 1.6k / 0.85k triangles at LOD 1 / 2), near ones cast with LOD 1 (`CROWD_LOD`).
- Terrain (both games): procgeo `heightField`, spacing grows toward the horizon.
- Boss viewer: props merged with `bakeStatic`, rig with `bakeRigid`: 61 draw calls. bastion3d builds the boss at
  `BOSS_DETAIL` 0.5 (70k triangles per pass instead of 224k).
- Every game warms up its pipelines before the loop (`warmUp`): no compiles during play.
- Pipelines after load (software WebGL): bastion3d 59, boss viewer 32. Per-material numbers are uniforms, so
  materials of one kind share a program, and `opaque()` colours share 4 tiny shadow programs; load time is shader
  compile, JS is under 0.5 s of it.

## Numbers

Tested by the bastion3d smoke test (`budget › …`, 640 × 400, WebGL 2 backend), one page in this order (re-measure:
`BUDGET_LOG=1 PW_CHROMIUM=/opt/pw-browsers/chromium npx playwright test -g budgets --trace off`):

| Scenario | Draw calls | Triangles | Budget |
|---|---|---|---|
| Opening view, full detail | 82 | 3.40 M | desktop |
| Opening view, cheapest step | 70 | 1.64 M | phone 150 / 3 M |
| + 60 buildings, 30 soldiers, 300 zombies, the boss, cheapest | 111 | 2.55 M | phone 150 / 3 M |
| + 3200 more zombies (≈ 3500), cheapest | 116 | 2.81 M | phone 150 / 3 M |

Sim (`npm run bench`, Node): siege with 3000 active zombies ≈ 0.90 ms per 20 Hz step (zombie separation ≈ 55 %:
~19 hash candidates per query at ~5 ns each; a 1 m cell or Float32 copies did not help); flow rebuild ≈ 1.6 ms
(bucket queue; ties broken by rule, so the field does not depend on queue order; 18.9k cells reached with 21.5k
pushes, ~9 ns per neighbour test: testing the distance before the cell flags gave nothing).
Budget ≤ 4 ms per step, flow rebuild included (`docs/rules/performance.md`; the bench fails above it, medians, × the
runner's `machineScale()` against the CI reference).
Allocation: a siege step with 3000 zombies allocates ≈ 6 KB (`npm run alloc:sim`; the seeded rng's boxed results);
soldier scans that pass doubles, or a call out of the zombie slide, raise it to 17–90 KB.
The same siege fought by 30 soldiers and a hero with three legends (`army`) ≈ 9 KB. The bench fails a step over
12 KB. Per frame (`npm run alloc -- <game>`, software GL, 3000-zombie horde) ≈ 0.3 MB: zombie instance
fill ≈ 35–65 KB, the rest three's render (uniform binding, attribute updates, per draw call). Software GL draws about
one frame a second, so per-frame code (`zDraw` included) stays in Maglev (no TurboFan within 40 s, `--trace-opt`)
and boxes the doubles it passes: these numbers are an upper bound; steady state needs a real GPU.
Balance (`npm run playtest`: the scripted player `autoplay.ts`, seeds × the 4 difficulties, ≈ 40 s for 32 games on
4 cores). The bot builds a tower + ballista ring (22 + 9 at most, all upgraded), 35 soldiers and the hero; no walls,
camps or gear. With wave hp × (1 + 0.25 (k − 1)) and sizes 40 + 60k, over 16 seeds it wins 简单 / 普通 / 困难 every
time (普通 loses ≈ 5 buildings in the final wave, 困难 ≈ 25 and once half the command centre) and 噩梦 5 of 16; the
champion waves (3, 6) are the mid-game spikes. Re-run it after any change to waves, zombies, towers or the economy.

## Tests

- `npm run check`: Biome, tsc (+ sim tsconfigs), knip, Vitest (rules, every command refusal, DESIGN.md numbers =
  data, replay, save / load, restart without leaks, state invariants under random commands, quality, cells, effects,
  model parts, sound graph, input, boss director). `npm run bench` (bastion3d, template) fails over a sim step time
  or allocation budget. CI also runs `npm run build`. `playtest.test.ts` plays one whole 简单 game (the game ends).
- Playwright 16 tests (~4.5 min locally; page errors, console errors and `THREE.*` warnings fail them): bastion3d
  smoke + siege + horde budget (≤ 80 pipelines at load, none compiled during play; boss viewer too), no-WebGPU
  message, `#test-quick`, mouse + keyboard, touch, determinism, replay, save / load (and a failed save without
  storage), GPU leak on restart; boss smoke; template smoke, touch, autosave / continue.

## Next

1. Sim in a Worker: deferred until a step goes over budget (`docs/rules/architecture.md`, Workers).
2. Tune `DETAIL` levels on real phones; check the WebGPU backend on a real GPU (`#test`, `@perf`) — the cloud only
   runs the WebGL 2 backend.
3. Zombie crowd via TSL compute: deferred like the Worker; filling the crowd instances for 3500 zombies costs
   < 0.3 ms of JS per frame (CPU profile of the horde scenario: sim ≈ 3.8 ms, three's render ≈ 4.7 ms).

## Known issues / notes

- Packed stores stay fast-property objects in V8 only while nothing is added to them after `createPacked`: an extra
  `Object.assign` property on the zombie store (with two more columns) turned it into a dictionary and doubled the
  siege step. Keep counters beside the store (`Z_IDS`, `SOL_IDS`).
- The siege step's allocation depends on V8's inlining choices, which vary from run to run: a zombie `move` left out
  of line once boxed the doubles it passed to `blockedAt` (130–220 KB per step in about one run of ten, so CI failed
  now and then). Hot code that may run out of line passes integers or indices, never doubles (`blockedCell`).
- Tried and not adopted (slower or no gain; numbers in `git log`): a slide helper shared by zombies and soldiers
  (a scratch object: ~6 % slower step; any call in zombie `move` made V8 stop inlining it: 36–90 KB per step),
  incremental flow field, pair-once separation, 1 m hash cells, Float32 hash copies, minimap batching.
- Soldier orders: `astar` moves a target the soldier cannot reach to the nearest cell of its region
  (`createGridRegions`, relabelled on `LAYOUT.ver`), so no search runs to `maxIter` for nothing.
- Behaviour-preserving sim refactors: before changing, add a temporary test that dumps `stateHash()` every 100
  steps of a long scripted game (both difficulties, waves called early) to a file; diff it after the change. Keep it
  out of git (`.git/info/exclude`) and behind `test.skipIf(!process.env.GOLD)`, so `npm run check` stays fast.
- Playwright touch input via CDP: Chrome drops the click of a tap that follows a drag within milliseconds; the
  test helpers pause 500 ms after a drag. Tests run serially: parallel SwiftShader browsers time out in CI.
- Cloud sessions: no GPU (SwiftShader, slow). Headless Chromium has `navigator.gpu` but `requestAdapter()` is
  null: open games with `#webgl`. Run Playwright with the preinstalled browser:
  `PW_CHROMIUM=/opt/pw-browsers/chromium npx playwright test games/bastion3d --trace off` (one test: `-g touch`).
  Google Fonts are blocked; tests stub them.
- A budget e2e that stalls on a frame prints the page's JS stack (`expectInBudget`). The usual cause is pipelines
  rebuilt for objects hidden since load, e.g. warmUp run with a light set the game never uses (software GL then
  takes over 90 s).
