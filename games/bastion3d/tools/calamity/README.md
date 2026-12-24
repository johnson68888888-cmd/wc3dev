# The five calamities: reduce, animate, register

Input: the delivery folder `14-五大灾厄-模型` (`models/<id>/source.glb`, `manifest.json`), and for the matriarch
`17-裂冕渊母-M34`, the four-scythed body that took the place and the name of M33. Read only.
`GLTF_TOOLS` and `KTX_CLI` as for `tools/pack-art.mjs`. The rigged folder is scratch space.

```
node games/bastion3d/tools/calamity/matriarch.mjs <delivery M34> <rigged>   # M33: a skeleton of her own
node games/bastion3d/tools/calamity/emperor.mjs <delivery> <rigged>         # K24: a skeleton of his own
node games/bastion3d/tools/calamity/eclipse.mjs <delivery> <rigged> [N01|N02]  # the fallen emperor, asleep and awake
node games/bastion3d/tools/calamity/widow.mjs <delivery> <rigged> [V12|V13]    # the widow, pale and awake
node games/bastion3d/tools/calamity/retinue.mjs <delivery> <rigged> [R21|R22]  # those who rise for her
node games/bastion3d/tools/calamity/engine.mjs <delivery> <rigged>          # R01: steel on his right, bone on his left
node games/bastion3d/tools/calamity/still.mjs <delivery> <rigged> [ID ...]           # nests and weapons
node games/bastion3d/tools/calamity/register.mjs <delivery> <rigged> [ID ...]  # art/calamity and art/manifest.json
python3 games/bastion3d/tools/calamity/portraits.py                           # HUD icons from the approved pictures
```

- `matriarch-bones.mjs` places her joints, cuts the mesh into parts and weighs it; `matriarch-rig.mjs` turns a handful
  of dials into all bones, `matriarch-arms.mjs` the four scythes. The clips are curves of those dials in
  `matriarch-keys.json`; what carries her through the earth is in `matriarch-moves.mjs`. `emperor-bones.mjs` places the
  emperor's joints and weighs his skin, `emperor-rig.mjs` poses arms and fingers by where a hand is and which way it
  looks, `emperor-moves.mjs` has his clips. She faces +X, up is +Y, right is +Z; `SIZE` metres to one unit of the art.
- `eclipse-*.mjs` do both forms of the fallen emperor with one set of clips: `-bones` places the joints of each form,
  `-skin` weighs it, `-rig` turns dials into bones, `-poses`, `-keys` (blows), `-life` and `-birth` hold the curves.
  His sword is a still (`W03`, its grip at the origin) worn on the bone `Blade`; the crystal `C02` is cut out of `B02`.
- `engine-*.mjs` do the runaway god-body the same way: `-keys` has his blows, `-birth` how he leaves the furnace. While
  he rams, the fight turns and moves him; the clip only leans and digs in. His spikes, plates and shell are
  `src/assets/calamity/props`.
- The bake writes seconds, hits, stride and the place of the mouth at each hit to `src/data/calamity-clips.json`. The
  rules and sounds read them: after moving a hit, bake, register, and run `npm run sfx:casts` if a charge no longer
  fits.
- Nests are turned so that their mouth looks along +Z (`still.mjs`, `turn`).
- What both bakes share is in `clips.mjs`. Rules are in `src/data/calamity-<name>.ts`, the fight in `src/calamity/`, the
  page in `src/dev/calamity/`.
