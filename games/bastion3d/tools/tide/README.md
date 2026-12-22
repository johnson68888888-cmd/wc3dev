# The sunken court: bind, animate, pack

Input: the delivery folder `深渊潮皇` (reduced.glb per figure and weapon, portable/B1-B5 for the landmarks). Read only.

```
node games/bastion3d/tools/tide/bake.mjs <delivery folder> <baked folder> QE
node games/bastion3d/tools/tide/pack.mjs <delivery folder> <baked folder> QE E7
```

- Without ids both do everything. `GLTF_TOOLS` and `KTX_CLI` as for `tools/pack-art.mjs`.
- `*-body.mjs` holds joints and skin radii read off the mesh, `<name>.mjs` the clips, `*-fall.mjs` / `queen-rite.mjs`
  the hurt, death and ultimate clips. `cast.mjs` lists who is who and which weapon goes in which hand.
- Upright bodies reuse the duty skeleton (`tools/duty`): the right hand carries the weapon, `both` puts the left one on
  the haft. The claw, the jelly and the whale have skeletons of their own.
- Bodies face +X, up is +Y, right is +Z. The bake writes seconds, hit times and strides to `src/data/tide-clips.json`;
  the rules and the effects read them from there, so change a hit in the clip and bake again.
- `limp` on a death names the limbs that bend away from the ground, so that the trunk lies on it
  (`tools/duty/limp.mjs`).
- `lock.mjs` cuts the front compass of the vault out as a node called `lock`. The back one stays part of the wall.
