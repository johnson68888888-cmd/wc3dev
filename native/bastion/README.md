# Bastion on Godot

Windows x64 migration branch. The rules and simulation compile in the standalone `bastion_core` crate.
Only the offline converters use Node. Only `bridge/` depends on Godot.
The replay and campaign tests read `out/data`. Run the portable build after changing rules and before testing.
Use PowerShell 7, Node 24, Rust stable MSVC, the Windows SDK, FFmpeg and Godot 4.7.2. Run from the repository root.
The initial terrain bake needs the repository's Chromium with hardware WebGPU. Retain its output for incremental builds.

```powershell
npm ci
npm run build
$lab = 'experiments/godot-siege'
node "$lab/prepare.mjs"
node "$lab/web-build.mjs"
node "$lab/exclusive.mjs" node "$lab/web.mjs" surface
node native/bastion/tools/atlas.mjs
node native/bastion/tools/art.mjs
node experiments/godot-siege/colony.mjs
node native/bastion/tools/colony.mjs
node native/bastion/tools/spires.mjs
node native/bastion/tools/props.mjs
node "$lab/exclusive.mjs" node native/bastion/tools/works.mjs
node native/bastion/tools/remesh.mjs
$out = "$PWD/native/bastion/out"
& $out/engine.exe --headless --path $out --script "$PWD/native/bastion/tools/squeeze.gd" -- $out/data
node "$lab/exclusive.mjs" node native/bastion/tools/ground.mjs
./native/bastion/tools/portable.ps1
cargo test --profile quick --locked --manifest-path native/bastion/Cargo.toml
$game = 'shots/godot-native/尸潮孤城-Godot.exe'
node native/bastion/tools/quiet.mjs $game --disable-vsync -- qa "$PWD/shots/duel"
```

Test with the `quick` profile: the optimizer of `release`, but after an edit only the changed parts compile again. Tests
share one reading of the tables (`setup`) and get their own when they change a rule. Give a list of independent matches
or models to `tests::abreast`, which plays them on all cores.
A cell of the field changes in `Field::rebuild` or with `glances.forget()`, or buildings go on seeing through new walls.

The portable script also stages a development project in `native/bastion/out`. Open it with `godot.exe --path`.
The package runs on the release engine of the installed Godot, which reaches the menu almost a second sooner.
`tools/template.mjs` fetches it once into Godot's own template folder. It takes neither `--path` nor `--script`: start
it in its project folder. quiet.mjs does that for either engine. Scripts such as squeeze.gd need the editor build.
[Timing a start](tools/frames.md#starting-the-game) explains `tools/boot.mjs` and what the menu prepares.
ground.mjs paints the bare earth from `art/ground/dirt` through soil.mjs. Run soil.mjs alone to refresh only that layer.
Close-up meshes are reduced from the full model and never across a texture seam (`fine` in baker.mjs).
Animation textures hold one half-float texel per vertex and pose, with the normal folded into the fourth channel. Run
art.mjs after changing that format. The native chest, camps and foreground objects use the separate Tripo
reductions under each asset's `detail/` directory. Both art.mjs and stage.mjs refresh `prop-detail.json`.
Run `node --test native/bastion/tools/prop-detail.test.mjs` to check the portable models, shrub and cavity shading.
The shrub's `canopy.lod` stores four u32 index counts followed by four u16 lists on its full vertex order.
Keep whole leaf contours when changing levels. `look only=salvage` checks the close and distant terrain batches.
With FFmpeg on PATH, run `node --test "native/bastion/tools/*.test.mjs"` from the root to verify the source meshes,
texture islands, garment weights, weapon contacts and level transitions.
The native bake reads reduced meshes and master textures under `detail/`. Preserve the rig and clip names.
Use `source.glb` for a separate soldier or tool, `bind.glb` for a replacement skin in its existing bind frame,
`surface.glb` for static pieces and `pigment.jpg` for higher resolution colour in the existing UV layout.
The turning vault lock uses `surface-1.glb`. The barracks uses `facade.lod` (WAL1), with two index runs into
one vertex stream. The wild cache uses `art/terrain/cache/detail` for the chest and its three maps.
Keep the base, pivot and footprint when changing the near mesh.

Keep the colour, tangent normals, packed material and any emission map on the same UVs.
`pigment.mjs` lists the sizes for six restored bodies and five pieces of equipment. The plague
king's glow follows his new UV charts. Keep the reserved hand charts clear on each caster's source map.
`palm.mjs` builds the palm, thumb and fingers around the measured grip. `gloves.mjs` paints those charts
on all three maps. The siege giant uses `iron.png` in the original body UVs for its cage, chains and shackles.
Reproject the colour and material into `distant.lod` after changing this mask or the timber bands.

Stage refreshes the affected families. The final seam, foot and weapon pass in `sew.mjs` follows the last
geometry merge. A rebuilt body replaces its fitted marker. The extra hem joints exist only at bake time.
Keep the sample numbers in `data/bake/clearance.json`, `grasp.json`, `limbs.json` and `drops.json` in sync
with the clips. A single angle swivels the elbow around a fixed wrist. A free arm uses two rotation vectors
for the upper arm and forearm. Add a third for independent wrist motion. Use world axes and radians.
Keep the muzzle and both ends of a throw in place. Check the adjacent samples for fractional releases.
Use the bind lengths on a two-handed grip and keep the old and new emperor's sword in place during the handover.
The last two optional values in each `grasp.json` row are the slide down the grip in metres and the share of
the second hand's constraint. A share of zero releases it. In `brace.json`, each side (left, then right) has
a slide along the shaft, a wrist turn around it, an elbow swivel and a forearm turn. Angles use radians.
`maul.json` controls the overhead blow. `pauldrons.json` moves the paired plates on the tide guard and
headsman. Each row holds the frame and two rigid transforms, left then right, in radians and metres.
In `swings.json`, a turn marks a pair of poses where the prop rotates
around the grip. Both fists follow the same arc only during a shared grip. Measure contact between poses, too.
A bare hand can turn around a chest or wrist pivot. Pass the same per-vertex weights to both poses in a blend,
including flight previews.
After changing a hero's weapon or transformation, run `node native/bastion/tools/arms.mjs` and
`node native/bastion/tools/mantle.mjs` against the baked poses and rebuild the client to update its effects.

`ranks.mjs` builds a middle distance index set for 16 regular troops. Those troops and the dwarf also use
`distant.lod` (LOD1) for the two far silhouettes. The dwarf's separate hammer uses `hammer.lod`. Rebuild the
source vertex IDs, both UV layouts and the shared paint, normal and material maps after reordering vertices.
Each distant vertex follows a full-detail pose track. The portable build checks the packed tracks against the bake.

To inspect a ram in the packaged model lab, run the following from the repository root.

```powershell
$project = (Resolve-Path 'shots/godot-native/BastionGodot').Path
node native/bastion/tools/quiet.mjs "$project/engine.exe" --path $project --fixed-fps 60 -- qa "$PWD/shots/ram" `
    lab fixed page=legion set=3 who=4 acts cycle moves=999 half detail=39 at=.12,.55,.73,1.2 trace plain
```

The fixed QA clock prevents the cost of saving a still from skipping subsequent poses. Remove `half` for
normal speed, `plain` for the panels and health bars or `moves=999` to include active skills. `trace` logs timing,
pose and damage. `detail` sets a camera bearing and follows the body through a jump or fall, or frames a facade.
Use `lab page=sky set=0,1,2 acts detail=24 bearing=180:-6,296:3 at=.14,.58,1.24` to inspect the machines.
`look=.8,.3` fills the picture with a face or a hand: the height it looks at and the width it shows, in shares of
the body, then a bearing if it is not the one of `bearing`.
`lab page=human stages` checks available levels, construction and damage. `acts hurts` isolates reactions.

Wolf, bear, boar and yak read their textures from the packed models (tools/atlas-image.mjs), because their fur was
unwrapped again. tools/horde.mjs writes the horde camp's fighters and their moves from the web tables.
tools/colony-rules.mjs writes its buildings, prices, prerequisites, recipes, disciplines, boss rites and
outworks. It leaves the native numbers as they are. tools/colony.mjs [B01 …]
writes the camp model table to colony.json. The older models of the first seven are in director.json.
The matching mesh prefixes prevent the two bakes from replacing one another. tools/barracks.mjs [U01 …]
bakes only its bodies. tools/gait.mjs measures how far the feet of every baked body reach and, with `write`, puts
that stride and the seconds of the idle into the unit rows: run it from native/bastion after any bake or tool that
rewrites them. Every bake passes through tools/poise.mjs: it spreads the fitted corrections over neighbouring poses,
closes the loops, slows a joint that jumps and leads a move out of and back into the stance. gait-check.mjs then stops
the bake if a body twitches or swings arm and leg of one side.
Everybody on two legs shares one walk, tools/stroll.mjs: heel first, over the ball, the hips over the bearing foot, the
chest and the arms against them, at the speed of the unit. A new body needs one row in WALKERS (stroll-forms.mjs): a
style (plain, soldier, heavy, mage, lady, scout, giant, golem, dead, rush, waddle) and what is its own, such as a hand
that carries something. stroll-rig.mjs knows the names of its joints. Its old walk is only read for its carriage and
its cloth. Beasts, floaters and bodies without a row keep the walk of their clip. tools/wrist.mjs (HANDS) keeps a hand
on a hilt in line with its arm, tools/clench.mjs (FISTS) closes the fingers of a glove without finger bones.
Cloth that hangs before a leg goes along with it by the `drape` of the row. tools/shod.mjs (STUCK) cuts out a leg that
was bound to the gown it touches and binds it like the sound one; shod.test.mjs names every body that needs it.
tools/regal.mjs [K24 …] paints the 4K skins of the calamities from the raw Tripo meshes (RAW_ART, default
D:/w3cdev-art): folds and edges, then colour, roughness, metal and open sky per material (regal-grade.mjs). Its
pictures are kept in art/calamity/*/detail and pigment.mjs lays them on the bodies.
tools/visage.mjs [V12 V13] cuts both queens anew from their sculptures and gives the head a 4K square of its own, right
of the gown on a double-wide picture: hair, skin, gold and gems told apart, the approved face laid on by the landmarks
in visage-face.mjs. Run regal.mjs for the same ids after it. tools/recut.mjs mends a body whose first reduction tore its
cloth. tools/cradle.mjs (BORNE) keeps what hovers before a body out of it in every pose.
tools/factions/ makes the soldiers and buildings of the domains and the calamities (lab groups 阵营士兵 and 阵营建筑).
`reduce.mjs` cuts the raw Tripo meshes (found by originals.mjs in D:/w3cdev-art) to their budget, `weigh.mjs` binds
them, `author.mjs` writes the source of each with its clips and its manifest row to art/factions, `portraits.mjs` draws
their icons, `bake.mjs` puts them into the game. The first four need GLTF_TOOLS (installed @gltf-transform/cli).
Moves are tables of poses in shares of the height (`moves-*.mjs`, `larva.mjs`). Their walk in the game is that of
stroll.mjs, the one in the source file only gives it their carriage. No match recruits or builds them yet.
tools/calamity.mjs writes the rows and moves of the calamities, the widow's servants and her
coffins, tools/doom.mjs their bodies (retinue.mjs the servants'). Tests go through quiet.mjs: a 4K window beside the
desktop that never covers the screen or takes the keyboard. Append `look` for fixed review cameras
(`only=mass,five,moves,pace,country,loot,ring,lake,snow`, or `only=fire,day|night|crowd|shots|mass` for all that burns).
The model laboratory (`client/lab`, `src/lab.rs`) stages every exhibit and move of the web lab in a real battle.
`engine.exe --path out -- lab` opens it, and so does a copy of the launcher named 测试地图. It is not in the menu.
Open the [fifty visual casts](client/skills/README.md) with `-- lab skills` or 尸潮孤城-技能仓库.exe.
Choose 光环 for [eight auras](client/skills/auras/README.md) or open 尸潮孤城-技能仓库-光环.exe
(`-- lab skills auras`). G holds an aura in place. A cycles the current group. C switches to the battle camera.
Open the [six wings](client/skills/flight/README.md) with `-- lab skills wings` or 尸潮孤城-幻翼.exe.
Open [ten arts and ten summons](client/skills/retinue/README.md) with 尸潮孤城-技能仓库-绝技.exe
(`-- lab skills arts`) or 尸潮孤城-技能仓库-召唤.exe (`-- lab skills summons`).
In 召唤, use 1 for the full cast and 2–5 for follow, guard, mark and automatic targeting.
Click 甲, 乙 or 丙 to change the mark. Pause to compare orders at the same instant.
The [blade inputs](client/skills/ACTS.md) support custom character equipment, contact points and sampled trails.
Run `qa <dir> lab skills` for contacts and playback. Append `bench` or `bench battle matched` for frame times,
`swarm` for two distances or `swarm moving turn=0` through `turn=2` for live combat with 0, 21 and 30 casts.
Include `auras` to isolate auras for those tests. The live run then rotates through 0, 8 and 32 bearers.
Use `qa <dir> lab skills new` for the twenty new casts and the order controls. Add `listen` for audio sync.
For the live stress test, append `new` for 0, 10 and 20 casts or `pets` for 0, 15 and 30 independent bodies.
Append `1080p` to check the skill lab at 1920 × 1080. Default off-desktop runs use 3840 × 2160.
For capture append `movie fps=60`, optionally `quiet` or `resume`. In casts.json, volley spans the silver strikes
and cut holds trim-in and length in 60 Hz frames. Mux the staged sound with a new filename using
`node native/bastion/tools/skill-reel.mjs shots/takes shots/skills.mp4 full 2160`. Choose full, cut or a key.
Default output height is 1080.
tools/lab.mjs rebuilds its catalogue from the web data. Whatever is not ported stays listed as `missing`.
Its page 混战 sets whole armies against each other (`client/lab/melee.json`, `src/lab/melee.rs`).
`src/lab/watch.rs` counts bodies that stand idle, spin, jump, overlap or strike the air.
`qa <dir> lab brawls [close] [who=0,3] [mass=2]` photographs the fights and times their frames.
`qa <dir> lab melee` opens each fight, adds up its panel and points at every button.
`lab presses page=tide` presses every button and lists those that change least, `lab pace` times opening
and every first click, and `lab fetched` checks that nothing loaded ahead shows.
`qa <dir> lab [acts] [page=human,tide]` photographs it. Append `ui` for a tour of every menu and panel
(`only=menu,city,hero,siege`), and `wide` for a 4096 by 2160 window. The interface is drawn in `client/ui` (palette,
frames, icons, seats) and follows the web client. glyphs.mjs exports its line icons. Buildings come finished from the
web game through works.mjs: levels, added sections, moving parts and baked shade. `client/city/works.gd` draws them,
`spirit.gd` their light, smoke, dust and sparks. `look only=town` lays out all of them. Use atlas.mjs only to rebake the
shared terrain and ground.mjs for its materials, paths and meadows. Run art.mjs for changes to meshes, animations or
sounds. The native client reads its own data/core/*.jsonl on launch. Packaging only stages those tables and the baked
assets. Rebuild the portable client after a code change. Keep the executable and BastionGodot together. For the
data-only test pack, copy examples/mods beside BastionGodot. The manifest order in mods/active.json applies after core.
Each source has a version and a hash of its rows and images. Use a unique namespace for new content. A unit or building
uses extends to inherit a mesh and override fields. A skill must name a registered effect. A texture references a local
assets/name.png by source:name. The example adds an archer to the barracks and changes ranger health. The deliberately
broken source is skipped. Append modcheck to the QA command on a copy of the client with the example installed.
Godot uses user://campaign.v9 and leaves earlier saves intact.
The camera, selection and squads are local to each client.

List Vorbis basenames by mood in `art/music/playlist.json`. An empty list leaves the ambience alone.
Run `node native/bastion/tools/soundscape.mjs` to rebuild the effects banks, then stage the project.
Use `godot_console.exe --headless --path native/bastion/out --script res://qa/music.gd` to check playback.

Session::recording writes the starting setup and accepted human orders. Session::replay checks the catalog before play.
The simulation consumes seat commands at the next 20 Hz input boundary, including while the clock is paused.
AI orders are regenerated on replay. The client consumes typed events in order even when it skips older transforms.
Controls include drag select, Shift add, right-click move or rally, arrow keys, middle drag, wheel, Space and F5/F9.
F1 selects the hero, F2 the command centre, Ctrl+A the army, B construction, H hold and S or X stop.
Ctrl+middle drag orbits, Home resets. Box select uses the camera frustum. Double-click picks the visible class.
Right-click an enemy to focus fire or the ground to move. M, A and P target a move, attack-move or patrol.
Shift queues up to eight orders. Ctrl+1 through 9 binds groups. Tap twice to center, Shift to add, Tab for idle.
Use + and - for speed. Unbound 1, 2, 3 and 5 still change speed. WASD pans with no troops selected.
Append `orders` for camera, groups, queues, path replay and four turns at one simulation step per frame.
See [UI checks and frame comparisons](tools/frames.md) for `ui` tours and the real-time 4K Ultra benchmark.

Run `node native/bastion/tools/trees.mjs` for just the broadleaf trees, also baked by art.mjs. Each row in
`kinds` selects a terrain folder with a source GLB, base colour, reference and crown.json tracing forks and leaf sprays.
`forest` in surface.gd decides which groves they fill.

## Horde commanders

The horde option applies to each wave director on expedition maps. Fixed waves skip colony play. Commander
mode chooses the route without a building economy. Full mode also founds a hive and satellite nests, pays for
works and troops from each director's own stores, guards the nests and sends night raids between waves.
Auto selects the full faction at positive difficulty. None of these modes adds a wave director to a pure skirmish.
Each director remembers sightings from its own scouts. The ordinary wave timetable and seat teams still apply.

`core:colony` lists all 32 buildings of the camp and its 16 recipes: twelve kinds of troops and four bosses. Every kind
has one row in units.jsonl and its moves in `core:legion`. No other seat can build or train any of them.
`src/waves/colony/tables.rs` reads and checks the rows, `src/waves/colony/expansion/` holds the three parts that build
on them. A broken row stops the start and is named in the message.

muster.rs trains whichever kind has the fewest alive. The road that answers the scouted defence decides ties. A soldier
comes out on the doorstep of his works, on the side of the enemy, and waits there for `troops.wait` seconds. A blocked
step keeps him inside until it is clear. Nest parties gather at their gate as well. sorties.rs sends a few of the
trained back to a struck building or out to a scouted sawmill or dock. All numbers are in `core:muster`, which
tools/colony-rules.mjs writes.

`expansion/rites/` takes the camp to its bosses, by the numbers of `core:rites`. learning.rs keeps what the camp knows,
what each laboratory or temple works on, and one record for each of the four bosses. A razed building ends its work
unpaid back. A boss lives once. After his death his road stays shut for `cooldown` seconds and he costs more each time.
road.rs weighs what scouts saw (guns, walls, a hero, crowds) and picks one of the four roads: laboratory, base
discipline, rite, temple, boss. In an endless match the altar follows the first discipline. The dead king and the
rites share it without waiting for each other. guard.rs lets a boss out through the doorway, holds him there for his
guard, and sends both off at once when a wave is due.

The outworks (`expansion/outworks/`, numbers in `core:outworks`) mark out a court round a nest before the works are
placed: a gate towards the foe and one behind, with a yard in front where the ground allows. A side is paid and laid
whole, and only if everything that hung together before still does (`keeps_ways` in line.rs). A wall never closes a
door of the camp or a way across the map. Horde gates open for everybody who is no foe of the horde (`Teams::admits`),
so the wild dead who join the last wave come through as well. Soldiers who are shut out break in. Guns stand beside the
gate and round the nests, and their splash and binding are in their building rows. The marshal of the rostrum adds one
to every sortie and leads those that go back. A finished nest or heart of the rot spreads its soil from its own walls.

Bake the camp again after its models change, then look at it on a real GPU, each check in an empty folder:

```powershell
node experiments/godot-siege/colony.mjs
node native/bastion/tools/colony.mjs
./native/bastion/tools/portable.ps1
$game = 'shots/godot-native/尸潮孤城-Godot.exe'
node native/bastion/tools/quiet.mjs $game --disable-vsync -- qa "$PWD/shots/camp" look only=camp
node native/bastion/tools/quiet.mjs $game --disable-vsync -- qa "$PWD/shots/colony" colony
```

`look only=camp` lays out every building of the camp as a match draws it. `colony` plays an opening, shows doorsteps,
gates, guns and the panels of the works, and prints `MEASURE colony fps`.

The additional colony pack uses the existing legion rigs and building materials. Rebuild it after the other
building packs. The packaged `qa <folder> colony` check takes the rules page, hive, economy and factory through
a real opening with the deputy in charge. It uses normal map selection and does not add an exhibit to the menu.

## Local commanders

Pick a map and a preset. Solo still accepts any legal founding tile. With two or more cities, click a ruler
and a marked site to assign or exchange starting locations. The small forest supports three, the medium lake
supports five and the other maps support eight. The game remembers the last accepted lineup in user://council.json.
A live lineup has one human. Teams share sight. Their treasuries, research, inventories and population are separate.

- Solo and cooperative defense need one surviving allied capital after the last wave. The recommended lineup uses
  one player and two allied AI cities. Extra attackers scale with surviving cities via the cooperation table.
- In a skirmish, the last team with a capital wins. The mixed preset adds hostile waves during the contest.
- Two columns approach from opposite directions, each at half scale with a 15 second offset. They can be rivals.
  The directors and the wild guard are extra owners, outside the eight-city limit.
- Click an ally to center the camera. Send gold or wood, Shift for larger gifts. Grant and revoke local defense
  authority, signal a map point or call for help. A lost city can still observe and share the team's victory.
- The deputy starts off. The first grade repairs, rebuilds the original footprint and covers a training shortage.
  The second also works through a blueprint. Drag to queue a line, right-click to remove a plot, and confirm
  a suggested defence before work begins. Only a successful building order pays for a plot. The third grade
  develops the city, studies and recruits. Full delegation also leads the army and restores the previous
  hero setting on exit. It excludes achievements and records only when used for more than half of a match.
- Choose a style, a resource floor, hero gold and an idle delay. Select a soldier or building and press J to
  take over or return it. Shift+J delegates the whole city. An idle soldier or building defaults to 15 seconds,
  a hero to 30. Active orders suspend the timer. The five individual duties remain available in the panel.
  Both types of priest have a separate automatic healing switch on the selection bar.
- Run the packaged client with `-- qa <folder> deputy` to check the controls, drag preview, erasing, acceptance
  and transitions between individual, hero and full delegation. This opens a standard campaign map.
- Shift-click to add buildings. Tab changes the active kind. Train, rally and local upgrades apply to that kind.
  Right-click a friendly soldier to keep the flags on it. New recruits use its current position. If it falls
  they use the original point. Backspace refunds one order per active queue before it permits demolition.
  Demolition and repair cover the whole selection. Repairs include connected walls and gates, pay the worst
  damage first and skip work the city cannot afford. A city-wide repair returns control as soon as work ends.
- Hover for construction and upgrade time, material, heat and remaining fire time. The estimate includes nearby
  wells and fuel from the burning structure. A new fire, hit or repair can change it. The packaged check
  `-- qa <folder> shops` exercises these controls and tips. Add `thread` for input through the worker.
- Right-click a visible enemy building to focus it. Attack-move engages buildings and units on the way.
  Ranged fire resolves on contact. Area damage to buildings respects teams and each skill's effect flag.

Run the shipped lobby and commander checks on a real GPU. Use an empty output directory for each long match.
The optional observer scenario leaves the player's four defenders without a deputy and watches the other cities.
The client exports accepted input, screenshots and a mid-game save. Two independent verifier processes replay
from the beginning. A third resumes the actual save and checks every remaining boundary against the first.

```powershell
cargo build --manifest-path native/bastion/Cargo.toml --release --locked --bin bastion-replay
node "$lab/exclusive.mjs" $game --resolution 1920x1080 --disable-vsync -- qa "$PWD/shots/duel" quick lineup
./native/bastion/tools/check-company.ps1 -Game $game -Destination shots/company -Modes coop,brawl,observe
```

The siege row in the rules table sets relief intervals, battery size and the mix of the counterattacking column.
After repeated failed assaults, the escort stays in combat while the battery closes on the last sighting.
An attack by id requires a fresh sighting. Reserve troops until the final arrivals from both wave sources.
After the wave threat passes, a commander may extend its territory towards a known enemy, using legal house
and catapult sites. It trades spare goods for missing resources, estimates whether a refinement is affordable
in the next five payments and recruits a larger relief column if the campaign runs long. Recruitment and
building orders share the trade budget. Repair now buys only the missing health quoted when work starts,
including the cost of invested upgrades. Damage suffered after that order needs another payment.

For independent games without rendering, build the league binary and stage the same data. The runner uses
at most two processes. It records each setup, input tape, results and a trace every 20 game seconds.
The first argument is the result directory. The rest are sample size, group list, map index and seed offset.
The tower control (`towers`) delegates economy and construction with the starting defenders.
On Ring Fortress, `orders71` plays the defense script without the hero, as in the tower test. `orders72` includes
the hero. Both use the normal director. `hard72`, `nightmare72` and `hell72` attempt those same orders
on higher difficulties. `fixed72` uses the original fixed waves. The altar id follows the seed.
Scripts try each order once at its recorded boundary. Check campaign.refused and events.txt for failures.
The idle and scheduling checks do not apply to these scripts without a deputy.
`mixed` adds a wave during a skirmish. `split` and `rivals` use two allied or mutually hostile directors.
`coalition8` runs a full game with eight allied cities. It uses regular starting forces, separate from the stress drill.
Solo groups easy, normal, hard, nightmare and hell use a level-three AI city. Append 4 for a human seat with the
balanced full deputy, or 3 for city development and the hero pilot. Grade three needs the player to build the
altar and order the Watcher, so the runner pays for an opening altar and recruits as soon as eligible.
Both use the standard preset. Hell has twelve waves even when the preset says nine.
The binary accepts an optional final JSON file of [step, move order] pairs in chronological order after any
script. An empty units list selects all living field troops except the hero. These extra player inputs are
marked by campaign.manualMoves. Keep assisted results separate.

In solo results, campaign.nights starts at preparation. count is the scheduled column, newFoes includes raids
and summons. peak counts living bodies on the field including sleepers, activePeak counts awake uncamped
director troops. losses gives the first casualty by gate, wall, keep, economy, gun and other, relative to home.
repairSiteSteps sums active repair time over buildings. quietTurns counts consecutive decisions without an
accepted order. Internal rejections are not logged. heroDamage and kills come from the settlement ledger.
contact.damage estimates damage to enemy bodies by towers including artillery, troops, heroes and unknown.
It uses the last credit on each target per tick. repeatDamage measures earlier wounds sharing that credit.
likelyKillers matches acid, melee windups and burst traces. Unmatched fatal hits have no reliable attacker.

Opposing cities have equal rules, including income and sight. Positions rotate with each seed. The limit is
108,000 steps, or 90 game minutes. Each ai.csv keeps every step in nanoseconds and marks decision and building
steps. Each trace also separates mortar and sniper launches at keeps, defenses, other buildings and troops.
Only the observer records the enemy line, outside the simulation and its timings.
Any AI step over 2 ms, timeout, blocked exit, scheduling fault,
sustained inactivity, stalled march or repeated rebuilding fails the batch. See src/league/watch.rs for limits.

```powershell
cargo build --manifest-path native/bastion/Cargo.toml --release --locked --features league --bin bastion-league
node native/bastion/tools/league.mjs shots/league 12
node native/bastion/tools/league.mjs league-out/ring 4 'normal4,hard4,nightmare4,hell4' 0 0
node native/bastion/tools/league.mjs shots/extra 12 'mixed,split' 0 12
node native/bastion/tools/league.mjs shots/positions 72 brawl 0 12
node native/bastion/tools/league.mjs shots/many 12 'rivals,coalition8' 0 12
```

## Attack routes and battle reports

Hover the wave dial or a row in the split countdown for the wave roster and scheduled events.
The small map traces sample paths from the same entry strips that supply arrivals. Pale gold
marks possible approaches, bright gold marks an announced route, and red marks a live march.
New obstacles invalidate the strips. A preview never rolls a die or reads a director's private orders.

Each map lists its nights and tide zones. The dispatch table contains wave titles, storm multipliers,
spawn limits and streak thresholds. A split attack shares one map event per night. The simulation
stores the active event and each town's live streak. Transient messages and awakenings go through
the same filtered outbox as attacks. The `brief` QA argument exercises the campaign HUD and the
drill in a private session. Add `thread` for a live worker march.

## Maps and drills

The map picker offers all six original presets and three free layouts.
The original generator is only needed for a terrain rebake.
These nine fixed seeds cover every size from 144 m to 512 m. Choose an eligible founding spot or the recommendation.
Weather changes visibility, movement and fire. Vision uses terrain, woods, friendly soldiers, buildings and flames.
The small map and the main view share the same visibility mask. Play with fog disabled to inspect the whole field.
Append `maps` after the QA directory for all nine starts and a coastal build. Use `tour` for a 12 s moving camera
test on the 512 m plain, with vision restrictions off and a real first wave. Both use a private save slot.

Append `campaign` for the full Ring Fortress acceptance run on normal difficulty with fog and the original wave clock.
Use `--quit-after 250000` or omit the frame limit. The player script in `client/qa/defense.json` uses 72 regular inputs.
The worker writes the actual accepted orders, speed changes and hashes to `campaign.json` in the QA directory.
The final scheduled wave calls every sleeping group of that director into combat. The first such wave
also calls ordinary zombie camps. Those guards keep their bounty and count toward victory. Animals, hall
parties and domain bosses stay at their posts. A finite Hell breach also calls the assault. Endless Hell
has no final assault. The first witches lead even delayed columns and keep their place across a breach.
After the last arrivals and the king's defeat, stationary guards no longer pin the column. The final few can
travel single file, and a blocked diagonal uses an open cardinal step. No living attacker is discounted for victory.
Thirty-three landmark exteriors use the shared footprints, titles and capture rules. Hover for the local benefit,
the domain bonus and the camps and landmarks still needed. A march grants half the full bonus.
Right-click a landmark with troops selected to reach it. Hold it against the horde.
Campaign maps include ordinary camps, wild animals and the three courts. Basic attacks use the shared stats.
Paired gates require ownership of both arches. An owned arcane portal leads home.
A domain pays once when the last guard falls and every required landmark is held. Losing a landmark
later does not take away the blessing. The arcane stele itself only reduces cooldowns while held.
Append `posts` for the 33 exteriors, fog, campaign capture, title changes, recovery and guard captures.
Occupy one of five recruiting posts to build a mercenary camp. Losing a post preserves paid orders.
Slay a world lord to build the pact altar. Each pact is unique, including all queued summons.
Append `hires` to place both buildings, use the two queues and inspect all 37 contracts in a separate drill.
A full horde can pay for eight different strains at spawning pools. The limit is four at Nightmare
and below and five in Hell. Inspect a visible pool for the clock or an enemy for its active traits.
The director uses sightings to choose the next counter. Its jobs, payments and scout reports survive a save.

On Hell the king arrives on wave nine, the father on wave twelve. A raid that destroys the hive
brings the remaining columns forward. Full spawn queues keep their original wave and road.
The fallen father kneels for six seconds. At three seconds he breaks the seal or restores lost lairs.
The wild dragon emperor can open the seal earlier. Once the final chapter begins, destroy the lairs
or kill their offspring, then finish the wave. A victory here can award 永夜破晓.
In endless Hell, destroy the hive to win. From wave thirteen the colony can pay to revive the two
sovereigns after both have fallen. Losing the altar pauses the active rite. The hive shows its progress
only during a sighting. The score counts losses after wave fifteen in the last bucket.

Run `node experiments/godot-siege/colony.mjs` after pulling this change to refresh the director pack,
including the five nests, altar and portrait sheets. Append `chapter` to the standalone QA arguments for
real menu input and private checkpoints at research, both sovereign arrivals, the rewind and both endings.

The vault page spends shards on talents and picks a single heirloom and a trial. A pure start keeps the trial.
Only the accepted step-zero order enters the recording. Saves and playback ignore later changes to
user://records.json. On the results screen select an equipped item or a backpack item, then an old one
to replace if the vault is full. The vault keeps a copy with the original affix values for nightly growth.
Craft each hero's artifact at a completed altar. Only an equipped artifact changes abilities.
Append `rewards` for four altar recipes and a domain. Append `vault` for settlement, replacement and backup,
or `vault thread` for a live start, save, restore and replay against an empty profile.
The mass drill starts with 10,000 attackers and 4,000 allies.
It is live combat with casualties. Do not compare it to the earlier synchronized five-cast or other army workloads.

The siege menu adds five targetable bosses to an imported formation with 10,000 zombies and 4,000 soldiers.
Synchronized mode uses the experiment's fortified HP and starts the five ultimates together.
Free mode uses ordinary troops and the bosses pick their own attacks. Both modes start paused and allow casualties.
The campaign spawns the same fighters at their own lairs. Drills do not affect the campaign ledger.
Click the left column for a close-up. F4 restores the wide shot. F10 hides the HUD, bars and selection rings.
Use QA arguments `five` for the five contacts and save check, `siegebench` for timed play and
`siegebench battle` for free combat. Each CSV includes live unit counts. The first six seconds include the release.
Terrain in these drills opens up around the exact troop positions to avoid spawning inside trees.

F3 opens city projects, specialties and doctrines. Click a tier and choose the desired research.
Right-click a tower or the command center with soldiers selected to garrison them. Click a portrait to dismount.
Drag a line of fence or stone. Upgrade a fence run or convert three intact stone segments to a gate.
R rotates a planned gate. A frost tower can become a winter tower after the altar is complete.
Night follows the wave timer. Fire spreads through connected fuel, wells douse nearby cells and trees.
Append `science` after the QA directory to exercise these controls in a funded scenario.

The hero drill starts paused with a level ten hero. Use Q, W, E, D or R to cast. Hold O to learn or use the + badge.
Right-click a skill or hold Shift with its key for autocast. WASD pans unless a hero is in the selection.
The four regular skills spend points. The ultimate upgrades automatically at levels six and ten.
Hero gains, revival, talents, temporary effects, summoned fighters and dragon attacks survive a save/load cycle.
Choose a hero and one of the two wild opponents for an isolated battle with twelve regulars.
The mountain lord and crown stag use the same abilities in camps, contracts and drills.
Append `wild` to verify both drills, all six attacks, sockets and audio in day and night fixtures.
Append `spells` after the QA directory to exercise all twelve active casts and capture the effects.
Select a shop in reach of the hero to buy supplies. Keypad 7, 8 and 9 use the three belt slots.
V opens the six equipped and six reserve slots. I picks up nearby loot. Right-click a slot for the forge.
Each hero drill includes a shop and one optional equipment pack. These supplies are exclusive to practice.
Append `market` after the QA directory for purchases, item use, loot, legendary choices, forging and restore.
Ground, flight, metal and fire are described in [FX.md](FX.md).

Keep 20 steps per game second. At 5x, below 95% completion over 100 due steps drops to 3x. Keep the debt.
Exclude pause and count hit stops by effective game time. Replay every accepted command in order at its original step.
Use packed draw buffers per update. Never clone world state per frame. Set GPU_BENCH_LOCK across worktrees.
Report frame intervals, CPU per step including packet generation and viewport CPU/GPU separately. They can overlap.
QA runs from step zero in a private save slot, then profiles 16 seconds at 1x with selection, health bars and audio.

## Watching a recording

Choose 战役回放 to open files saved from the pause screen (Documents/Bastion3D, .b3r) or after the battle
(user://replays, .replay). The file picker also accepts a league .json recording. The same data packs and versions
must be available in the same order. New recordings of generated maps include their terrain settings.
Space pauses or continues, keys 1 to 5 set the speed, and the arrow keys move ten seconds.
Drag the timeline to seek, choose a town to use its fog or select 全图 to lift the fog. Esc returns to the list.
The viewing clock and the choice of town never enter the command stream. Seeking uses sparse in-memory snapshots.
Replay checks each recorded hash and the last open input boundary. The first mismatch stops playback.
Playback has no save, campaign rewards or achievement writes. The speed and seek settings are in data/view.json.

For the packaged check, copy a three-city league recording with fog to an empty QA folder as battle.b3r.
Run the quiet launcher with `qa <folder> cinema thread`. This checks the actual buttons, fog changes, transport,
end of tape, rewind, a corrupted copy and the transition back to a playable session.

## Checks on GitHub

`native.yml` formats, compiles and tests both crates on Linux for every pull request and push to main. No GPU or Godot
is needed: tools/fixtures.mjs writes the maps, drill field and tables the tests read. It keeps an existing browser bake.

`native-speed.yml` runs tools/speed.mjs, which builds the current and an older commit on one machine and plays three
battles in turns (examples/speed.rs): 14,000 fighters, the same with five calamities, and a campaign with cities. It
fails when one gets more than 10% slower per step. The same code differs from itself by up to 1.2%. Main is compared
with the last commit that passed, so a slowdown stays red. To accept one, run the workflow on main with `accept`.
Frame time, drawing, bridge and GPU cost are not measured there. Locally, with a clean target or not:

```
node native/bastion/tools/speed.mjs origin/main
```

## Comparing simulation changes

Only six neighbours push a body. A soldier or hero counts them from alternate ends in odd and even steps
(`space/near.rs`). Before, whoever was hemmed in felt the same side in every step and sank into the other: the doubled
fights of the test map counted 14 such bodies, now 6. The horde keeps one order. When it alternated too, the commander
won 84 of 96 normal matches instead of 91 and 14 of 48 hard ones instead of 17; now it wins 90 and 17. A mortar without
orders whose only foes stand inside its shortest range makes room (`march.rs`). All traces and recordings with a crowd
changed. The fixed defense was still won at step 24257. Ten alternating rounds of examples/speed.rs took about 1%
longer. Judge such a change by `tools/league.mjs` over 48 seeds or more: one recorded match says nothing about balance.

The ram giant has the radius of its body as it walks, 0.635 instead of the web game's 0.34 (`tools/crowd.mjs`). Twelve
of them on the way to a wall no longer stand in each other: 1% of the pairs instead of 27%. Over 48 seeds the commander
won 47 normal, 21 hard and 1 nightmare match instead of 46, 17 and 0. The fixed defense is won at step 24754.

The wider camp of the horde is part of every match with a colony. Over 54 matches a level (nine maps, six seeds) the
commander won 52 easy, 36 normal, 21 hard, 5 nightmare and no hell matches instead of 40, 32, 13, 2 and 0: the camp
buys buildings first and raids less. Only what has a colony changed: the Campaign and Plains traces and the coalition,
won at step 23038. Two fresh processes agree on it. The skirmish and all samples with fixed waves still hold. The fixed
defense is the same match to its last step, state by state. Its hashes differ from step 11300, when the first ram walks
in: the Stitched and the Hound have one row less each, so the rams and all kinds after them moved up by two numbers.

Run the five named traces with `cargo test --profile quick --locked --manifest-path native/bastion/Cargo.toml traces`.
They sample four 20 Hz boundaries per match. The hashes omit keys of record fields, UI selection, logs and cue state.
Version 8 splits wave, combat, map, wild, loot and forge draws and pins the pure-Rust libm implementation.
The version 7 references in cd6a4de4 cover the former single random stream. Keep the same sample steps and commands.
The rest bonus near friendly buildings changes the league checkpoints after the visual branch joins.
Setting only the two rest rates to zero reproduced both complete tapes from before that merge.
Two fresh replay processes agreed on the active rates through steps 23520 and 59623.
Live matches store hashes every 100 steps and on the deciding step. Recording also covers the last open input boundary.
Use the verifier twice from native/bastion, passing a recording exported by the simulation and the matching assets.

For the two league tapes at seed 20261227, the isolation run disabled colonies and restored only the old
repair and commander decisions. It reproduced all 236 cooperative and 597 skirmish boundaries from the
integration build. Enabling repairs alone first changed the controller phase at steps 3121 and 13201.
Enabling colonies changes the cooperative opening before its first step. In the skirmish the shorter
refinement reservation first changes the controller phase at 10034, after an identical input phase.
The fixed-wave expedition test still checks all sixteen earlier campaign and plains samples. Setting
feedPop and feedHouse to zero in the same build reproduces the pre-reward campaign hashes in both
profiles. Only step 1080 changes with payments. In the cooperative tape they first change the march
phase at step 287. The skirmish has no director and every hash is unchanged by payments.

The camp mothers and prelate now have individual moves. Removing just those moves from the merged
rules reproduces both earlier league tapes and the original 72-order defense in full. The fixed-wave
and settlement tests separately check the campaign with and without these moves. With them, a
sawmill survives at step 9200, so the defense places its frost tower one tile farther south. The
last catapult waits for income until step 10400. The resulting 72 accepted orders win at step
25357 and replay in another process with identical hashes.
A priest heals the most injured unit on its seat by health fraction, with half effect on a hero.
A failed search consumes no cooldown. Restoring the old group heal and 2100-second threshold in
the deputy build reproduces both incoming tapes at every checkpoint. With the same threshold and
single-target healing, weapons first changed at steps 3109 and 5552, after matching wild updates.
Moving mobilization to 1850 seconds then changed controllers at step 37011 after matching inputs.
The later siege response is for rival armies after repeated assaults. On long supply lines they
stop nearer the enemy and engage on the way. Where the two towns' engagement zones do not overlap,
they relieve the column first, then commit the reinforcements. On short roads the original
column gets the first attack. They only focus a keep while it is visible. Two
independent processes replayed the resulting 24006-step coalition and 44700-step skirmish.
Long marches on large maps use the expedition escort and a counterattack
window after a successful defense. The other siege decisions still require scouted ground for construction
and direct sight of a keep for focus fire.

The four new horde leaders add count and stacks to Raider, and hang to Mark. Omitting only
these fields while hashing the merged game reproduced all 40 campaign checkpoints and every
row of the previous coalition, skirmish and nine-wave defense tapes. With the fields included,
six campaign checkpoints changed. Fresh processes verified the new tapes. The three games
still finished at steps 24006, 44700 and 25357 with the same winners.

Disabling just night events and streaks in the briefing build restored all three previous tapes.
Streaks alone changed seven of twenty samples in each rules profile. Omitting their counter and
deadline from the hash restored two hero samples and one plains sample per profile. Suppressing
the damage bonus too restored the third hero sample and all three changed stress samples.
The two fixed-wave plains tails differed only by the counter and deadline. Independent replay
processes agreed through 25886, 44700 and 25399 steps with the same winners and the same 72 orders
in the defense.

The vault records the king's death for shard awards. Omitting only this flag restored all three previous
recordings and both sets of campaign checkpoints. Two independent processes verified the new coalition
and defense tapes. Their first changed checks are at steps 21900 and 22900. All three outcomes and
end steps are unchanged, as is every skirmish check.

The solid domain props changed the last two samples in each of four fixed-wave campaign tests.
All 40 main checks stayed the same. Allowing passage through just those props recovered all previous
checks and the three full recordings. With collisions, independent reruns first differ from the old
coalition, skirmish and defense at steps 4700, 5300 and 2600. Their winners are unchanged at steps
26918, 65007 and 24763 respectively.

Pool research changes the coalition's first checkpoint at step 1800 and victory to step 24049.
Remembering which buildings the scouts saw for the five calamities also changes the digest at 400,
without changing that finish. With only this memory disabled, the entire research recording matched.
Disabling both additions in an isolated test build recovered all prior checks and all three recordings.
Two fresh processes verified the new result. The skirmish, defense and all main traces are unchanged.

Wave replacements and bone witches first change the coalition and fixed defense at step 9100.
Isolating those rules recovers every prior checkpoint. Waking the map for the final assault first
changes both at step 20000. The 72 orders still win the defense at 24859, against 27464 with the
sleepers left behind. The coalition wins at 24649. The skirmish still ends at 65007. All three
recordings agree in separate processes. The 40 main and legacy trace values did not change.

```powershell
cargo build -p bastion_core --release --locked --bin bastion-replay
$verify = './target/release/bastion-replay.exe'
& $verify out/data match.json first.csv
& $verify out/data match.json second.csv --compare first.csv
```

Pass `--save <slot>` to verify from a matching live checkpoint. Pass `--mods <dir>` for another pack list.
A mismatch stops replay without replacing the running match.
To pinpoint a divergence in steps 101 through 200, run both copies with `--window 101 200` and compare those CSVs.
This offline mode emits a hash after every system in the interval. The live profiler charges periodic hashes to digest.
Use `./native/bastion/tools/profile.ps1 -Game $game -Destination shots/profile/before` on the packaged build.
After warming shaders, each of three passes restores the initial live state and captures 16 seconds per scene.
Frame times span consecutive frame completions. Main time includes dispatch, new data, HUD decoding and uploads.
Compare frames that receive data with all other frames. Simulation includes packing, summary and minimap generation.
Report the nearest-rank 95th percentile within each run. Do not pool frames from different runs or drop slow frames.
The eight-commander drill distributes the same 4,000 selected soldiers among eight level-five commanders,
facing 10,000 attackers. The main-thread and frame-gap limits are 1 ms and 1.5 ms. Allow 6 ms per step for
mass combat and 10 ms for the synchronized casts and eight cities. Measure the AI peak separately within each step.
Keep the full solo, cooperative and skirmish checkpoints in tests/ fixed across structural changes.
The final wave must arrive in full. A king out of combat for a full map crossing can take the single-file
route before its escorts. After its defeat, delayed groups can use the same approach, still checking terrain.
No surviving attacker is removed to trigger a victory.
