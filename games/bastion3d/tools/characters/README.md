# Bastion3d character workflow

1. Pick one full-body A-pose per actor. Compare front, side and back silhouettes. Use a clean reference without
   carried gear. Generate each moving prop once. For a back carry, change the socket of that same prop.
2. Estimate credits before submitting through Tripo MCP. Use the B8 settings in the root CLAUDE.md.
   Record the chosen image, task and export IDs, elapsed time, triangles, bytes and SHA-256. Keep raw GLBs outside Git.
3. Set `$batch` to the absolute batch path with `models/<id>.glb` and `inputs.json` (array of {id, name, title}).
   Use one indexed mesh per input, +X forward, Y up, with UVs, normals and 2K colour and metallic-roughness maps.
   Run from the repo root after npm ci. Art tools used here are Blender 5.3 and @gltf-transform/cli 4.5.1 with sharp.

```powershell
$env:GLTF_TOOLS = Join-Path (npm root -g) '@gltf-transform/cli'
$env:BLENDER = 'C:/Program Files/Blender Foundation/Blender 5.3/blender.exe'
$tools = 'games/bastion3d/tools/characters'
node "$tools/prepare.mjs" $batch 02C
node "$tools/preview.mjs" "$batch/Runtime"
```

4. `prepare` runs decode, remesh, unwrap, projection and packing. Pass actor IDs separated by spaces or omit for all.
   02C includes E3B and E4A. Other sets are 00C + E1B, 01A + E2A, 03C + E5C and 15B + E6A.
   Edit `profiles.mjs` for each silhouette. Coordinates use the longest dimension as one unit, feet at Y=0, +Z forward.
   Check palm centres and two separate hands below the elbows. Adjust masks for capes, wings or fused limbs.
   Each body has a 1536 px colour tile, props use 768 px tiles, 09B and 19C use 2048 px. Material maps are smaller.
   For a weight or socket change run `node "$tools/pack.mjs" "$batch/Runtime" 02C`, then rerun preview.
   Rebuild with prepare when the source, mesh budget, tile size or projection changes.
5. Open `Runtime/动作预览.html` on a real WebGPU device. Inspect grips, raised arms, coat tails, foot contact and
   the fall from several angles. `rig.mjs` seeds limb masks. `anatomy.mjs` refines these into four weights per vertex.
   Keep each rigid attachment on one socket. Check fused fingers and cloth boundaries against the mesh.
   Fit jaw heights in `chins`. Packing checks every deforming joint for nonzero weights, including finger tips.
   `skeleton.mjs` exports a glTF skin, inverse binds and 41 uniform samples per channel. `ground.mjs` corrects the
   support height from the weighted sole vertices. `footwork.mjs` solves two-link legs from stance time,
   stride and the nominal model scale. Use the same cadence in the preview and the game.
   Repack after edits to `performance.mjs` or the motion tables.
   Near crowds sample the same clips from a shared half-float matrix palette. Keep Walk, Attack, Die and Idle names.
   09B uses connected wing, foot and tail regions. Check the full stroke from front, side and above.
   In flight the hind legs trail the body and the tail uncoils. The game layers the neck and jaw tracks of Breath
   over the current wingbeat. Check the Mouth socket throughout the beam, hover transitions and pause.
   Use the 19C motion set below. Check both wing hinges and the mantle.
   Scrub, slow down or jump to contact. Inspect both hands, the release and recovery. Keep the plague king.
   The appearance IDs in `src/data/motion/tracks.ts` follow ZGEO. Each key overrides rest. Set the strike key to
   ZOMBIE.hitAt and preserve the loop seam. Hero clip accents in `mocap.ts` leave skills, feet and timing intact.
6. Copy only reviewed GLBs from `Runtime/packed/` to `games/bastion3d/src/assets/models/`.
   Then run `node games/bastion3d/tools/ktx2.mjs <copied files>` (KTX_CLI: art/README.md). The steps before work on
   WebP. Run the Mixamo pass below before installing the bipeds. Keep the named skill joints for 04–08 and 19.
   Update soldier-glb or crowd-glb and the pose preview for new types. Match CROWD_LOOKS variant order and run
   `crowd-indices.mjs` for the coarse `.lod` (distant crowds and shadows). Check the in-game lights, team tint, normal
   zoom, close-up and attack in addition to the studio.
7. Run `npx vitest run games/bastion3d/src/zombies/crowd-glb.test.ts`, `npm run check` and `npm run build`.
   `$env:PERF='1'` then `npx playwright test games/bastion3d/e2e/smoke.spec.ts games/bastion3d/e2e/shots.spec.ts`.
   Compare `npm run gpu-perf -- --zombies 3500 --steps 0,5 --secs 8` before and after at the same viewport and GPU.
   Rebuild the offline client per CONTRIBUTING.md and follow the local GPU rule in CLAUDE.md.

## Audition motion references before authoring new humanoid clips

Keep `MotionLibrary` beside the batch, outside Git. Put local animation-only Mixamo FBXs in `Mixamo/` and the
[Quaternius Standard pack](https://quaternius.com/packs/universalanimationlibrary.html) in
`Quaternius/universal-animation-library.glb` (in-place version). Retain its CC0 notice. After packing, run

```powershell
$bank = Join-Path (Split-Path $batch) MotionLibrary
node "$tools/motion-bank.mjs" $bank "$batch/Runtime/packed" "$bank/Review" walker-a runner guardsman
```

Pass packed base names for the new actors. The tool needs the upright humanoid rest pose from `anatomy.mjs`.
It deduplicates source tracks, samples world rotations at 30 Hz and converts to local rotations.
Inspect the review GLBs and `index.json`. Check feet, grip, silhouette and contact time.
Always keep review files and raw FBXs outside Git.

## Bake selected motions

Store pristine copies of ranger, iron-guard, blademaster, frost-knight, ghoul and plague-king in `BeforeBank`
under Runtime (base commit `1a1359a1`). Never use an already edited hero as input. Use the same rig names for new takes.
Set MOTION_REFERENCE only for the final bake. An initial pack without it provides the rest pose for motion-bank.

```powershell
$rt = "$batch/Runtime"
$env:MOTION_REFERENCE = "$bank/Review/walker-a.glb"
node "$tools/pack.mjs" $rt
node "$tools/ensemble.mjs" "$rt/BeforeBank" "$rt/Cast"
```

All review rigs share the same rotation tracks. Only the rotation curves are read from the reference.
Edit `takes.mjs` per actor. Measure the forward reach, set the crop and match its peak to contact.
Keep foot placement, prop grips and secondary joints specific to the actor. Dragons use `dragon.mjs`.
Use Cast and packed as inputs to the final Mixamo pass. Preserve both directories for repeat bakes.

## Bind each biped on Mixamo

Keep the original bodies, downloaded FBXs, contact sheets and motion sources outside Git in Runtime/Mixamo.
Use the Blender executable in BLENDER and the glTF Transform CLI directory in GLTF_TOOLS.

```powershell
node "$tools/mixamo-upload.mjs" $rt
& $env:BLENDER -b --factory-startup --python-exit-code 1 -P "$tools/mixamo.py" -- $rt prepare
```

Upload one unskinned body at a time. Use the FBX for 00C–03C and 11A–18C, the world-space OBJ for 04–08 and 19,
and 19C-body.obj for the wingless proxy. Place chin, wrist, elbow, knee and groin markers individually. Turn
symmetry off for off-centre actors. Review with Standard Skeleton. Check the actual joint count on export.
Save FBX Binary, With Skin, 30 fps, no key reduction as `<id>-skin.fbx` before switching characters.

| ID | Take | ID | Take |
| --- | --- | --- | --- |
| 00C | Standing Aim Overdraw | 11A | Zombie Headbutt |
| 01A | Rifle Aiming Idle | 12C | Zombie Running |
| 02C | Sword And Shield Slash | 13A | Zombie Attack, overhead |
| 03C | Throw Object | 14B | Zombie Scream |
| 04 | Pistol Idle | 15B | Zombie Punching |
| 05 | Sword And Shield Block Idle | 16C | Zombie Run |
| 06 | Great Sword Idle | 17B | Zombie Attack, swipe |
| 07 | Great Sword Blocking | 18C | Zombie Neck Bite |
| 08 | Mutant Swiping | 19 | Mutant Roaring |
| 19C | Casting Spell | 10A | Approved TripoRig/10A-Crowd.glb |

Copy the animation-only Mixamo files from MotionLibrary using these stems followed by `-skin.fbx`.
Use trudge (Mutant Walking), dash (Mutant Run), breath (Mutant Breathing Idle), die (Mutant Dying),
march (Sword And Shield Walk), guard (Sword And Shield Idle), fall (Sword And Shield Death), pace (Great Sword Walk),
quiet (Unarmed Idle), stand (Zombie Idle), swipe (Mutant Swiping) and back (Standing React Death Backward).

```powershell
& $env:BLENDER -b --factory-startup --python-exit-code 1 -P "$tools/mixamo.py" -- $rt convert
node "$tools/mixamo-pack.mjs" $rt
node "$tools/mixamo-cast.mjs" $rt
```

The packer reads TripoRig/10A-Crowd.glb for 10A. Repack it with mixamo-pack.mjs and the ID 10A.
Copying it straight into ready would skip the foot pass. ground-strikes.mjs locks stationary contacts to the
first idle stance and solves the knee and hip reach offline. Six actors take a marked step and return.
Check stance.test.ts against the installed GLBs. It samples the crowd palette and the hero mixer separately.
For a new ranged take, remeasure data/release.ts after mounting props and check units/release.test.ts.
Keep relief.bin with the mesh bakes for 16C, 17B and 18C. The red channel of their roughness and metalness
atlas carries surface relief. Review the cloth and joint weights in close-up during the whole attack.

After the mode, pass individual IDs to Blender to convert just those files. Pass one or more IDs after $rt to
mixamo-pack for a partial crowd bake. Tune source windows in mixamo-takes, contacts in mixamo-fit and
back limbs in mixamo-cloth. Set palm centres and finger curvature in mixamo-grip using the packed prop and
the original hand mesh. Close the walk loop before solving both wrists. Check both sides in close-up, including
the toes and ankles. For 00C, plantRanger fixes both feet to the first idle sample before the wrist solve.
Repack with `node "$tools/mixamo-pack.mjs" $rt 00C`. Check the blend back to idle as well as
the last stride and contact. Run soldier-grip.test.ts on the installed assets. Keep the mesh and pelvis at scene
level in metres. Fold FBX parent transforms into the skeleton before baking. Each appearance uses one shared
41-sample palette for Idle, Walk, Attack and Die. Keep the runtime instance buffers and the coarse `.lod` indices.

For 04–08 and the original king, transfer weights by bind position and joint name to the skill skeleton in Cast.
Blend the selected rotations within the joint limits in mixamo-cast. Preserve socket names and all skill events.
Use sword-motion for 06 and 07. Plant both feet before solving the two-handed strike at 60 Hz. Set the trailing
elbow extension before solving ground clearance for Idle, Walk and WalkFast. Check both with soldier-grip.test.ts.
For 06, sun-motion supplies the waist sweep, upright draw, thrust and spin to the shared grip solver.
Keep the two Cast entries in hero-glb aligned with the draw and thrust in sun-motion. Check the sweep at
the Attack hit time with the game clip trims applied. Review the blade tip and both hand sockets during
the turn. Capture the dash corridor and one full storm in battle to check the effects against actual HP changes.
For new melee takes, measure forward reach with the prop attached at game scale. Check both sides of the
swing in soldier-grip.test.ts. Match WINDUP to the contact time divided by the clip duration. Test the first
attack and a repeat with the live cooldown. In a real GPU battle, compare the first HP drop, glow and tip
position on the same frame. Verify the guard strike at both ends of the scale range. Bake the king's windup
with king-plant and check both wrists against BOSS_DEF.reach at impactAt.
Adjust the king's Walk in mixamo-cast independently of Charge. Keep cast axes on the hand sockets. The stage shares
the in-game material finish, contact glow and the spider's web. The stage aims at a fixed demonstration point.

Use titan-motion for the 15B beam lift, 17B ritual staff, 18C silk cast and 19C hover. The 19C hands use the
forearm and wrist only. Keep the skirt clear of finger and leg tracks. Check the wings at maximum extension.
For 16C and 17B save the upright Tripo claw and sceptre as models/E7.glb and models/E8.glb. Run prepare.mjs
with the batch path and E7 E8 for a prop-only bake. Run mixamo-pack.mjs with the Runtime path and 16C 17B.
Regalia mirrors the claw, maps the 768 px tiles into the shared atlas and fits both props in wrist bind space.
Check both wrists through the fall. Rebuild from the original packed inputs, never the ready files.

Review the ready files using a separate preview directory with its own packed folder, the original frost-wyrm
and inputs.json in its parent. Install the reviewed bodies including horde-hero.glb in src/assets/models.
Rebuild the preview to include the installed heroes. Verify the four crowd clips, skills, pause and contact,
then rerun step 7. For 19C the normal Attack is the first spell. Ribs, Harvest and Knell occupy three extra
animation slots after the four base poses. Run zombies/father.test.ts to check release times and compare
hand, chest and wing positions with the shipped rig. For Harvest, sample the skinned claws at keys and between
keys. Each claw should stay on its own side of the ruby and clear the breastplate. Check the gather and
return from the front and side. Keep the original plague king installed separately.
