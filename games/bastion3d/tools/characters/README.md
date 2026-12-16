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
   Keep 19C in preview with its own loops in `lament.mjs`. Check both wing hinges and the mantle.
   Scrub, slow down or jump to contact. Inspect both hands, the release and recovery. Keep the plague king.
   The appearance IDs in `src/data/motion/tracks.ts` follow ZGEO. Each key overrides rest. Set the strike key to
   ZOMBIE.hitAt and preserve the loop seam. Hero clip accents in `mocap.ts` leave skills, feet and timing intact.
6. Copy only reviewed GLBs from `Runtime/packed/` to `games/bastion3d/src/assets/models/`.
   Keep the original rigs for 04–08.
   Update soldier-glb or crowd-glb and the pose preview for new types. Match ZGEO variant order and retain distant LODs
   and shadow proxies. Check the in-game lights, team tint, normal zoom, close-up and attack in addition to the studio.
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
Copy the Cast outputs to the models directory before rebuilding the review HTML. Install the reviewed packed
characters except 19C. Check the four crowd clips, hero skills, pause and contact in the game and rerun step 7.
