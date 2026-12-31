# Bastion3d model review

Use these checks alongside the Tripo settings and neutral landmark rules in [CLAUDE.md](../../CLAUDE.md).
Use the [character workflow](../../games/bastion3d/tools/characters/README.md) and
[building workflow](../../games/bastion3d/src/assets/buildings/README.md) for production.

## 1. Motion by role

Compare idle, travel and attack side by side with the nearest similar unit, with effects hidden first.
Give each role a readable stance, stride, windup, contact and recovery. Adapt shared motion to the actor's
build, temperament and weapon. A living marksman should brace deliberately. A heavy striker should transfer
weight through the legs and torso. Reserve the shambling gait for creatures that call for it.

Review front, side and back at normal and half speed. Follow both palms, support foot, weapon, cloth and
wing hinges through transitions. Check the first attack, repeats and return to idle. Measure reach with the
equipped model at game scale. Compare contact, hit effect and first HP change on the same simulation step.
For ranged attacks check the muzzle or bow, release pose, travel and impact separately.
Test approach from beyond range against both troops and a wide building. A caster must stop within its
listed range of the nearest visible face. Match the aiming point, animation, projectile and damage tick.
Check all sides so trails do not pass through a tower. Test loss of sight, target death and reacquisition.

For flying units, measure the lowest animated point at maximum size and banking angle. Allow room for
the full wing stroke and tail above trees on slopes. Climb before the canopy and descend smoothly.
Check the summon gate, mouth or muzzle, ground shadow and impact together from the side and at battle zoom.

### Separate equipment

Check the front, sides and back of the reference before spending credits on a mesh. Both hands must be visible
and empty. Reject a weapon or shield in a hand, on a belt, on the back or fused to a limb. Correct the reference
first. Repeat the check on the mesh before binding. The oak guardian fights bare-handed with two exposed root
hands. Do not give it a shield, a shield-shaped growth or any separate weapon.

Build each weapon and shield as a separate model with its own reference, export and grip point. Keep the
unarmed body usable on its own. Attach the equipment after rigging, place the support hand on its grip and
check the full motion, including the return to idle. Verify the striking edge or projectile origin against
the equipped model. Hide the equipment to confirm the body has no duplicate or residual parts.

### Idle

- Nothing stands frozen: every body, turret and sleeping boss moves while it waits. The move must show from the battle
  camera, about 4% of the body's height over a loop. `livenIdle` (`src/render/idle-sway.ts`) turns up a quiet trunk.
- Check idles in a real match, at negative coordinates too, by comparing two pictures a second or two apart. The lab
  can hide a clock or a phase that only a match gets wrong.
- Nobody twitches while standing, and nobody walks with the arm and the leg of one side together (禁止同手同脚): the
  arms swing against the legs. The native bake refuses such a body (`native/bastion/tools/gait-check.mjs`). Repair the
  clip or its row in `stroll-forms.mjs`; do not loosen the limits.
- Give a new body on two legs a row in `WALKERS` there and pick the style that fits its weight, age and dress. Do not
  author another walk. Then look at it from the side and the front, beside its neighbours, at the unit's own speed.
- Watch both boots under a gown: skin that touches cloth is easily bound to it, and then one foot stands still. The knee
  must not come through the front of a skirt (`drape`).
- What floats before somebody's hands is no wider than the hands are apart.
- Nothing goes through anything (穿模). After every change of a body, a move or a thing it wears or carries, look at it
  close up from the front, both sides and behind, at idle, walk, attack, cast and death. What hovers before a body has a
  row in `BORNE` (`native/bastion/tools/cradle.mjs`): the bake finds it a free place per pose, a test measures it.
- A hand that holds something is closed round it and in line with the forearm: check it close up, idle and in a blow.
- Correct a grip, sleeve or foot over the whole clip, never pose by pose: single corrections shake a still hand.

## 2. Detail by encounter tier

Before baking, record the expected peak visible count, triangle and texture budgets per actor and prop,
and simultaneous effects allowed. Compare actual packed counts with the budget on the target battle scene.
Use [profiles.mjs](../../games/bastion3d/tools/characters/profiles.mjs) for existing character budgets.
Treat the Tripo generation limit as a source setting. Use the [frame budgets](performance.md) for delivery.

| Tier | Geometry and material priorities | Combat read |
|---|---|---|
| Common | Keep the outline, weapon and broad surface differences at crowd scale | Clear contact in a group |
| Elite | Add a recognizable silhouette feature and distinct material accent | A tell visible among common units |
| Hero | Reserve detail for face, equipment, grip and weapon edges | Distinct style with and without +10 effects |
| Boss | Prioritize large shapes, armor joints and animated skill sources | Readable windup, danger area and recovery |
| Final boss | Budget focal materials, moving parts and phases separately | Distinct climax with clear safe areas |

Review each tier at gameplay zoom and in close-up. A larger budget needs a visible benefit and a passing
crowd test. Preserve the intended proportions and limit hit flinch so a boss keeps its stance.

### Common sizes

Every power is drawn to one scale, measured on the finished body in the match. Pick the tier first, then scale the
model to it. Never keep a model's own size because it was made that way.

| Tier | Height | Examples |
|---|---|---|
| Common soldier or guard | 1.8–2.3 m | pikeman, steel guard, tide priest |
| Elite | 1.9–3.2 m | falcon, wolf, court hunter |
| Heavy | 2.9–3.9 m | magma colossus, rift scorpion, wreck guard |
| Giant | 4.4–5.3 m | titan, star drake |
| World boss | 6.4–10 m | set by the user one by one |
| Working building | 6–9 m | mine, workshop, spring |
| Great house of a power | 13–16 m | palaces |

- A body that crawls or stands on many legs is judged by its length as well: elites 4–5.5 m, heavies 5–6 m.
- `FORGE_SIZE` (`src/data/sky-units.ts`) scales the whole sky forge: bodies, halls, towers and effect sockets.
  `HOUSE_SIZE` (`src/data/frontier.ts`) scales the canyon's and the grove's houses. Change footprints with them.
- Scale reach, chest height, hit radius and effect sockets with the body, then watch the skills once.

- Give each new body its row in `data/body-shape.ts` (metres behind, ahead, to the side, low and top, measured on the
  idle pose at game size). Clicks and the ring under the pointer use it; a test fails while the row is missing.

## 3. Building upgrades

Use the same ground footprint, foundation, entrance and facing. Add fitted structural parts to the approved
base. Each upgrade must be taller and have a stronger silhouette at battle zoom. Measure the assembled solid
structure from the same ground plane, excluding particles, labels and temporary motion. Check that each new
level is recognizable in silhouette with trim, glow and team tint hidden. Avoid stretching any axis.

Compare all levels together, with identical camera, lighting and scale. Check high and low meshes, shadows,
construction, garrison mounts, weapon pivots, damage and rebuild. Keep the base fixed when moving parts turn.

### Function and fit

Before generating an upgrade, mark the load-bearing faces, entrances, walkways, work areas, crew positions
and swept volume of moving parts on the base model. Specify the attachment's dimensions, contact plane,
material and purpose in the Tripo prompt. Generate the missing part alone. Reject a whole unrelated building
used as a prop, including any stray doors, flags, roofs or duplicate foundations. Extra height must come
from a useful structure. Check the joints from above, from water level and from both sides.

For example, support a fishing port's gun on a braced quay with space for the crew. Keep the landing and
beacon readable. Sweep the barrel through a full turn and check recoil, smoke, release and the projectile
against the lamp, rigging, deck and nearby buildings. Check that the unarmed level still reads as a port.
Inspect each support from deck to ground in plan and side views. Keep piles and braces clear of rails,
boats baked into the harbour mesh and moving boats at the berth. Check the entire recoil envelope inside
the plot. On a shore or a slope, measure the muzzle height from the foundation, even over water.

### Neutral landmark collision

Measure the solid base in metres after the final rotation and scale. Include moving parts such as the ore
cart. Record each kind and appearance in `SITE_BODY` and check it from all four sides in the game. Keep the
construction reservation separate from the movement grid. Mine, saw camp, tower, beacon, shrine and campfire
bases block soldiers and zombies, regardless of ownership. Ground traps remain walkable. A closed chest or
wreck blocks movement until collection, when its model and collision disappear together.

Right-click the centre from each side. Units should stop on reachable ground within the 7 m capture radius
or 3.5 m collection radius. Check capture, loss, collection, restart and save/load on preset and random maps.
Test a chase around water and a narrow bend beside the landmark. Both sides must route around solid cells
without walking through the model, getting stuck or attacking through the obstacle.

### Occupied buildings

Reserve the full playable deck before adding decoration. On arrow towers keep the roof open and reinforce
the shaft below the platform. No roof, spire or ornament may occupy a soldier's standing or aiming space.
Derive feet, idle and attack poses, weapon origins and building shots from the same per-level deck height.
Keep the ground entrance fixed. A unit must remain visible as itself when it enters a slot.

At every level capture the empty and fully occupied building from the same camera. Include bonus slots.
Check the rear row, feet, muzzle clearance over the parapet and aim to every side. Exercise entry, fire,
upgrade while occupied and release. Check for clipping, hovering and stray effects at both mesh details.
Reject any upgrade that hides a usable slot or relies on hiding the occupant to make room.

### Working buildings

Identify the real trigger, moving part, pivot, contact point and rest pose before making an effect.
Check the complete motion from both sides. Remove duplicate moving surfaces, close cut edges and check
the shadow at both detail levels. Tie flags and lines to fixed supports and light only the window panes.

- Drive machinery, chips and smoke from production. Stop when output stops. Align an opening door with
  the queue and the actual recruit. Cancellation must leave no phantom unit.
- Park carts when ownership is lost. Match trips to the payout cycle. Check the rails at both ends.
- Fit the whole hull to navigable water at the actual waterline. Reserve room for other boats and roll.
  Skip the boat and its ripple if there is no safe berth. Release reservations on removal or map reset.
- Keep sentries at their assigned posts. Check idle scan, target acquisition, weapon clearance and recovery.
- Derive wall damage from remaining health. Verify intact, chipped, split, repaired and destroyed states.
  Keep impact debris bounded and reuse the wall material where the instance layout matches.

Add repeatable cases to the shared model lab. Check pause, resume, loss of production, upgrade and reset.
Use the simulation clock for work and the environment clock for wind and waves. Keep visuals out of the
simulation. Compare actual GPU captures and horde budgets, including pipeline count and shadow cost.

## 4. Material response

Turn the camera under the same daylight and night lighting. Check dry and wet surfaces where applicable.
- Wide surfaces whose normals all point up (ground, grass, card foliage) use `MatteMaterial`
  (`src/render/matte-mat.ts`): a standard material turns white against a low sun.

| Surface | What to look for |
|---|---|
| Metal | Moving reflections, varied roughness and readable edges without whitening the whole armor |
| Leather | Broad, subdued highlights following worn folds and seams |
| Cloth | Matte weave and folds that retain color beside metal |
| Bone | Porous ivory, cavities and restrained edge highlights |
| Stone and wood | Local relief, contact shadows, grain or chips, and a dry finish away from water |
| Gem, liquid and flame | Local emission, refraction or flow matched to the actual source and its shape |

Review the albedo, normals, roughness, metalness, occlusion and emission masks used by the asset. Keep
reflective and matte regions distinct. Verify that bloom and team colors leave surface detail visible.

## 5. Ultra continuity

In the Ultra main view keep the approved GLB appearance through zoom, crowd saturation and quality changes.
Allow reduced indices that retain the same shape, skin, materials and attachments. Keep simplified shadow
casters out of the main view. Never swap a visible GLB for a procedural stand-in when a distance or slot
threshold is crossed. Zoom out and back, alternate quality presets, then repeat in a full horde.

Reduce a mesh along its texture seams. Meshoptimizer's `Permissive` flag merges the two sides of a seam and smears
foreign colours over the surface, so use it only for shadow casters and far indices, or before a new atlas is baked.
`scripts/torn.test.ts` measures every shipped model and fails above 2 % torn surface. `scripts/torn.txt` lists the
models from before this rule. Repair them from the Tripo original and never add to the list.

## 6. Effect identity

Build spells, auras and boss skills by the [effect rules](effects.md): material, ground, light and acceptance.

Give each role a distinct effect shape, direction, rhythm and material. Compare effects side by side without
relying on hue. Reserve circles for meaningful boundaries. Avoid repeated flashes, identical ground runes
and particle layers that obscure hands, silhouettes or danger areas. Keep time-stop visuals inside the
affected area. Check that each projectile, trail, impact and lingering effect follows the combat timing.
Cap simultaneous effects, batch repeated elements and reduce distant detail.

## 7. Delivery checklist

Record the following in the task report. Mark inapplicable items explicitly. Flag anything still unverified.

- [ ] Identify the reference, Tripo task, portable source, textures, animation clips and runtime files.
- [ ] Record the tier, triangle and texture budgets, actual counts and expected number on screen.
- [ ] List every luminous, movable and interactive part. For each, check its anchor, activation and reset.
      Include gems, flames, streams, spray, ripples, joints, weapons, doors, turrets and garrison points.
- [ ] Check orientation, scale, grounding, materials, clipping, motion and contact under the game lights.
- [ ] Name the moves and sides you looked at for clipping: hands, sleeves, skirt, hair, wings and everything carried.
- [ ] Compare base and upgraded silhouettes, attachments, name clearance, fog and ownership where applicable.
- [ ] Compare empty and full garrisons per level. Check all posts and the complete weapon sweep.
- [ ] Inspect named variants on their actual maps. Match the displayed name, model, effects and used state.
      A healing campfire needs a visible fire even when it shares a shrine's gameplay. Check unlocks too.
      A new ranged attack needs a visible weapon, a working pivot and a matching launch point.
- [ ] Add the exhibit to the [shared lab](../../games/bastion3d/tools/model-lab.md). Capture matching views on
      real WebGPU hardware and check the actual fight. Include close, battle and far views plus Ultra transitions.
- [ ] For a new or reworked skill effect, pass the [effect acceptance list](effects.md#8-accept).
- [ ] Record frame time, draws and triangles on the same GPU and viewport before and after a model change.
      Run the applicable tests, full checks and build. Rebuild the offline client for game changes.

## Stills and live portraits

- A new unit or building ships with a painted tile: add its `art/` painting to a sheet in
  `games/bastion3d/tools/still-atlas.mjs`, run it, list the key in `hud/icons/stills.ts`. `icon.test.ts` fails without
  one.
- Every neutral body also has a live portrait (`registerTurned`, frame in `data/portraits.ts`). A body without a head
  names its joint in `HEADLESS`, else the frame looks at its feet. Look at each one in the selection panel.
- A hall stands taller than what it raises. A horde plot's `h` in `data/horde-sites.ts` is the drawn model's height:
  the pointer, the health bar and the tip all read it (`horde-sites.test.ts`).
