# The sky forge: reduce, cut, bind, animate, register

Input: the delivery folder `雷霆铸造议会` (high meshes of the 29 machines and of the emperor's two forms). Read only.
`GLTF_TOOLS` and `KTX_CLI` as for `tools/pack-art.mjs`. Every tool takes ids at the end to do only those.

```
node games/bastion3d/tools/sky/pack.mjs <delivery> <plain>          # reduce, cut into parts, game files of B* P* T*
node games/bastion3d/tools/sky/bake.mjs <plain> <rigged>            # skeletons and clips of U* J*, sky-clips.json
node games/bastion3d/tools/sky/dress.mjs <rigged>                   # game files of U* J*
node games/bastion3d/tools/sky/register.mjs <delivery> <plain> <rigged>   # art/sky and art/manifest.json
```

- `cast.mjs` holds triangles, height (m), texture edge and which way each model faces. U07 comes from `repaired.glb`.
- After baking P or T parts, run `node games/bastion3d/tools/sky/gear.mjs` at the repository root to rebuild
  `src/assets/sky/gear.lod`. It keeps distant moving parts attached to the same pivots and materials.
- `parts.mjs` and `regions.mjs` say where a building or tower is cut and what each part turns or slides about.
- `bodies.mjs` and `emperor-body.mjs` hold joints and plate rules read off the mesh. A plate follows one bone, so metal
  never stretches. `move-*.mjs` hold the clips, `rest-*`, `rise-*`, `end-*` more of the emperor's.
- Bodies face +X, up is +Y, right is +Z. The bake writes seconds, hits, strides and the place of each blow to
  `src/data/sky-clips.json`; the rules read them, so change a hit in the clip and bake again.
- `limp` on a death names the limbs that give way, so that the trunk lies on the ground (`tools/duty/limp.mjs`).
- After a change of a clip run bake, dress and register, or `scripts/art.test.ts` fails on the sizes.
- `src/assets/sky/props` are the pieces of the great skills (feather, crystal, core, hill, and the emperor's
  spire, blade, ring, sword, crust and claw): Tripo text models, cut down and filed under `art/sky/props`, packed with
  `tools/pack-art.mjs`. `src/sky/relics.ts` draws them.
- Each great machine has a matter of its own, and none borrows another's: arbiter gold feathers, drake violet crystal,
  titan stone and melt, emperor blue thunder, then starlight and swords.
