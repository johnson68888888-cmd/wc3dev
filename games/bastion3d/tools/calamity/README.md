# The five calamities: reduce, animate, register

Input: the delivery folder `14-五大灾厄-模型` (`models/<id>/source.glb`, `manifest.json`). Read only.
`GLTF_TOOLS` and `KTX_CLI` as for `tools/pack-art.mjs`. The rigged folder is scratch space.

```
node games/bastion3d/tools/calamity/matriarch.mjs <delivery> <rigged>       # M33: skeleton kept, every clip anew
node games/bastion3d/tools/calamity/emperor.mjs <delivery> <rigged>         # K24: a skeleton of his own
node games/bastion3d/tools/calamity/still.mjs <delivery> <rigged> [ID ...]           # nests and weapons
node games/bastion3d/tools/calamity/register.mjs <delivery> <rigged> [ID ...]  # art/calamity and art/manifest.json
```

- `matriarch-rig.mjs` turns a handful of dials (aim, rear, lash, gulp ...) into all bones; `matriarch-moves.mjs` holds
  the clips as curves of those dials. `emperor-bones.mjs` places the emperor's joints and weighs his skin,
  `emperor-rig.mjs` poses arms and fingers by where a hand is and which way it looks, `emperor-moves.mjs` has his clips.
  She faces +X, up is +Y, right is +Z; `SIZE` metres to one unit of the art.
- The bake writes seconds, hits, stride and the place of the mouth at each hit to `src/data/calamity-clips.json`. The
  rules and sounds read them: after moving a hit, bake, register, and run `npm run sfx:casts` if a charge no longer
  fits.
- Nests are turned so that their mouth looks along +Z (`still.mjs`, `turn`).
- What both bakes share is in `clips.mjs`. Rules are in `src/data/calamity-<name>.ts`, the fight in `src/calamity/`, the
  page in `src/dev/calamity/`.
