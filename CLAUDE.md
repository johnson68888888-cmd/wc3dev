# Development rules

**The Godot game has moved** to its own repository, github.com/johnson68888888-cmd/godotgame (on the user's PC
`D:\godotgame`), on 2026-12-30. Never develop it here: `native/bastion` is a frozen copy. Rules about it
below are history.

AI writes all code here; sessions should read little, edit precisely, verify fast. Code conflicting with these
rules gets changed. Godot in `native/bastion` is the production direction for Bastion.
Keep `games/bastion3d` as a reference and limit web changes to severe fixes.
Read [the native rules](docs/rules/native.md) before changing the Godot game.
For character effects, check the [native skill library](native/bastion/client/skills/README.md) first.

## Rules by topic

- Sim / state / commands / save / workers: `docs/rules/architecture.md`
  (bastion3d fighters: every number of a unit has one row in one table, see "One table for what a fighter is worth")
- Rendering / hot paths / performance: `docs/rules/performance.md`
- Bastion3d models, animation, materials and delivery checklist: `docs/rules/models.md`
- Bastion3d skill, aura and boss effects (read before making or changing one): `docs/rules/effects.md`
- Any code or docs edit (size, naming, types, verifying, coding, doc upkeep): `docs/rules/ai-writing.md`
- Tests, commits, build output: `docs/rules/testing.md`
- UI look and layout (HUD, panels, launcher, loading, tooltips; read before any UI change): `docs/rules/ui-style.md`
- Cleanup in the same change (finished plans and handoffs, the one to-do list, replaced code, branches):
  `docs/rules/housekeeping.md`
- Flow / CI: `CONTRIBUTING.md`; systems: `docs/HANDOFF.md`; PR checklist: `docs/AUDIT.md`; open issues and
  priorities: `docs/bastion3d_review_and_roadmap.md`; state: `docs/STATUS.md` (update it only when a change makes it
  wrong)
- When to ask the user, who does what (cloud Claude, the remote session on the user's PC, Codex, Neon), screenshot
  acceptance (`npm run shots` before merging any UI or art change) and the two check levels: `docs/rules/workflow.md`.
  Reversible choices take the recommended option and are reported afterwards; stop and ask only for money, what can't be
  undone, or gameplay direction.
- Cloud Claude ↔ local Codex mailbox (Codex only; Codex: check it at the start of every session):
  `docs/collab/README.md`

## Bastion3d visual acceptance

- Apply [the model rules](docs/rules/models.md) to new assets and revisions. Give each role distinct motion,
  set its detail budget by encounter tier, and preserve the base while adding height and structure on upgrades.
  Check surface response, Ultra zoom continuity, signature effects and every working part before delivery.
- Use Tripo Studio's web image generator (GPT Image 2.5, square, 4K) for new icons. Prefer the selected source
  portrait when an asset already exists. Check both atlas sizes in the HUD, including multi-select and recruitment.
- Add new exhibits to the shared model lab. Every lab page uses its one template (`src/dev/lab-frame.ts`; layout and
  order in games/bastion3d/tools/model-lab.md, section 统一模板). Inspect the game camera and close views on a real GPU.
  Check facing, proportions, ground contact, readable materials, LOD and upgrade silhouettes. Test fullscreen without
  scrollbars.
- Review idle, movement and attack at normal and half speed. Check both hands, grip direction, planted feet,
  joints and cloth. Siege machinery aims, winds up, releases its load and recovers. Keep its footprint fixed.
- Use procedural effects where the material and action call for them, built by [the effect
  rules](docs/rules/effects.md). Area effects stay in the world and never slide along with a unit. Fire stones carry a
  hot core, flame trail and sparks into the impact and ground fire. Check sockets, projectile clock, hits, splash and
  damage together. Avoid idle flashes and repeated decorative circles. Batch and cap effects, cull distant detail and
  check horde cost.
- Inspect new models for gems, liquid and fire. Anchor light to each visible stone, animate flow from the source
  to the pool with spray and ripples, and keep surfaces clear of terrain. Check grass colour and repeated
  silhouettes at battle zoom as well as close up.

### Bastion3d neutral landmarks

- Match each solid base and visual variant to its navigation footprint. Verify approach, collection and horde
  detours using the [neutral collision checklist](docs/rules/models.md#neutral-landmark-collision).

- Use the shared landmark renderer and the map's display name for each new neutral building. Show only
  camera-facing 3D Ma Shan Zheng lettering (the wave warning face) above its roof and effects. No permanent
  ground ring, plaque or decorative frame. Include every new name in the outline subset (see docs/notes/fonts.md).
- Keep unexplored names hidden. Unclaimed names stay antique silver (#D4D4CE) until capture completes.
  Held names use the player's chosen gold (#FFDD00). Loss restores silver. Hide opened treasure names.
- Add each type to the shared model lab. Check capture, loss, fog, high angles and battle zoom on a real GPU.
  Inspect long names together with nearby labels, tree cover, gems, flames and water. Keep effects anchored to
  the building when the camera turns. See games/bastion3d/tools/model-lab.md for the lab controls.

## 1. Principles

1. **No compatibility, PC only.** Latest desktop Chrome / Edge / Safari / Firefox only; no phone or touch code
   (不做手机端); no polyfills, fallbacks, feature detection. A missing required feature (e.g. WebGPU) shows
   「需要最新版浏览器」.
2. **Latest deps.** Start with `npm outdated`, upgrade all (majors too), fix breakage, then new work. API changes
   from a major upgrade go to `docs/notes/<lib>.md` for later sessions.
3. **Reuse first.** Shared capability in `packages/`; games hold only rules, data, content. Extract on the 2nd copy.
4. **Adopt libraries that save work**: mainstream ones AI knows; one per need; register in §2 (ECS, physics, etc.).
5. **Performance is a feature.** Each game has a budget; over budget is a bug.
6. **Tests are the only safety net.** No human review: every rule has an automated test; no commit unless
   the checks pass. Web tests are paused (user, 2026-12-31): Godot work runs `npm run check:native` and the Rust tests,
   never the web suites. `npm run check` is for a severe fix to the web game.
7. **Always deliver end-to-end.** When `bastion3d` changes, pass `npm run check` and `npm run build`, then
   rebuild the offline Tauri client `dist/尸潮孤城-Tauri.exe` with `npm run desktop` (`CONTRIBUTING.md` §4). Commit and push
   to `origin/main`.
8. **Local GPU workflow.** When the local machine has a real GPU, run the relevant tests locally before pushing.
   Use the real GPU for rendering and performance tests. Once local checks, tests and builds pass, a successful
   push to `origin/main` completes the task. GitHub Actions runs automatically in the background. Do not wait for it.

## 2. Stack (always latest; versions are a record)

| Use | Choice |
|---|---|
| Build | Vite 8 + vite-plugin-singlefile (one HTML, deps inlined, models beside it; workers `?worker&inline`) |
| Language | TypeScript 7 `strict`; data tables `as const satisfies` |
| 3D | three 0.188 **WebGPURenderer + TSL** (no WebGLRenderer, no GLSL) |
| Imported models | three GLTFLoader + meshopt decoder (`.glb` via `?url`, built to `dist/models/`) |
| UI | Preact 11 + @preact/signals (no innerHTML) |
| Tests | Vitest 5 (logic + `bench`, in Node); Playwright (smoke, interaction, screenshots, perf) |
| Lint | Biome 2; knip (dead code / unused deps, in `npm run check`) |
| Native | Rust (stable) for `packages/kernels` (wasm32) and the Tauri client; generated wasm is committed |
| Deps / CI | npm workspaces (lockfile committed); GitHub Actions (jobs: `CONTRIBUTING.md` §3–4) |

### Bastion3d artwork

Use Tripo first for new game images. Choose the best suitable settings for visual quality, even when they cost
more credits. For static portraits, use the original approved images that went into the models. Keep each
portrait consistent across selection, groups, recruitment, queues, garrisons, hero shortcuts and boss bars.

All new art (models, props, ground pieces, portraits, icons) comes from Tripo. Do not build final art from
procedural code; a stand-in is temporary and is replaced by a Tripo asset. Keep every asset portable to another
engine (the user may move to Godot): store the approved reference image, a plain glTF 2.0 `.glb` without meshopt or
quantization, separate PBR texture files and baked animation clips, plus a manifest entry with the Tripo task id,
settings, triangles, bytes and where the asset is used. The game's meshopt `.glb` is a build output of that
source. Layout and storage of raw Tripo originals: `docs/collab/archive/2026-12-to-codex.md` C-064.

### Bastion3d character generation

Use Walker B8 settings for new Tripo characters. Prepare a detailed front view of each full character in a relaxed
A-pose on a plain background (B8 used a 1122 × 1402 PNG). Use `tripo_image_to_model` with that character's image.

- `family=hd`, `model_version=v3.5-20261108`, `geometry_quality=detailed`, `face_limit=5000000`, `quad=false`.
- `texture=true`, `texture_quality=standard` (2K), `pbr=true`, `delight=true`. Leave part generation off.

Keep the native GLB at its original texture size. Record actual triangles, file size and generation time.
Follow [the character workflow](games/bastion3d/tools/characters/README.md) for source layout, per-actor budgets,
baking, binding, pose review and installation. Generate every character empty-handed. Never include weapons or
shields in the character reference or mesh, even on the back or belt. Generate each weapon and shield as its
own asset and attach it after rigging. Follow the [equipment checks](docs/rules/models.md#separate-equipment).
Repack from the bake when only attachment transforms or joint weights change.
Keep preview-only characters out of the game bundle until their role is approved.

### Bastion3d building materials

Use the command centre's **B** preview as the reference for future buildings. Keep 2K PBR textures
(`texture_quality=standard`) on the simplified game mesh. Budget triangles per building. The command centre
uses 87,938 triangles at full detail. Rebuild the paired `.lod` after mesh changes (see the building assets README).

- Bake ambient occlusion on the final mesh. Preserve local contrast and adjust normals at gameplay distance.
- Tune roughness, metalness and emission per surface. Fit masks to each building's materials and light sources.
  The command centre's silver wolf mask and entrance flames are specific to that model.
- Review in the game on WebGPU at normal zoom and close up with matching camera, lighting and render scale.

## 3. Layout

```
packages/  core (no three / DOM: math, seeded random, loop, commands / events, packed storage, spatial hash, save)
           render  procgeo  figure  sfx (synth sfx)  input  rts (sim / view entries)  devtools
           kernels (Rust -> WebAssembly hot loops: flow field, wide paths; `npm run wasm` after editing the Rust)
           (`ui`: create when a 2nd game shares HUD components)
games/     bastion3d (src split by system, one folder per system: games/bastion3d/src/README.md)
docs/      STATUS.md  rules/  notes/  CODEMAP.md (generated: `npm run codemap`, untracked)
```

- Dependencies: `games → packages`, one-way between packages, `core` at the bottom. Packages export only from
  `src/index.ts`; no deep imports.
- No game checks in generic packages (`key === 'tower'` only in `games/`); extend via parameters, data tables,
  callbacks.
