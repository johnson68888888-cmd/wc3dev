# The arcane court: cut, bind, animate, pack

Input: the delivery folder `万象奥庭/首批模型/portable` (43 pieces, the dead star of them unused). Read only. `GLTF_TOOLS` and
`KTX_CLI` as for `tools/pack-art.mjs`. Both tools take ids at the end to do only those.

```
node games/bastion3d/tools/arcane/bake.mjs <portable> <baked>   # skeletons, skin, cloth and clips of the 15 figures
node games/bastion3d/tools/arcane/pack.mjs <portable> <baked>   # game files, .lod, clip table, art/arcane, manifest
node games/bastion3d/tools/arcane/spots.mjs <baked>             # points of the skin their effects come off
```

- `body-*.mjs` hold joints read off the mesh and what each bone may carry; joint order is at the head of
  `body-lord.mjs`. `frame.mjs` makes a figure of them. The bake itself is `tools/tide/bake-cast.mjs`, shared with the
  sunken court: after a change there bake both and compare the files.
- One file per figure holds its clips (`*-stand.mjs`: rest pose, idle and walk). `shared.mjs` has the flinch, the
  float and the fall they share.
- Bodies face +X, up is +Y, right is +Z. Hits, strides and the place of each blow go to `src/data/arcane-clips.json`;
  the rules read them, so change a hit in the clip and bake again.
- `pieces.mjs` lists halls, towers and weapons, and the parts cut loose: the crystal of C01 and the
  barrel of C05. Their maps are those of the whole they were cut from.
- The master's three forms cast with solids of their own: the star beast (BEAST, a figure), the ice castle (CASTLE),
  and two picture sheets with no mesh, the cards (DECK) and the pages of the codex (FOLIO). Their
  clips are in `witch-cards.mjs`, `goddess-book.mjs`, `empress-flash.mjs` and `beast.mjs`.
- The arcane annihilation tower turns its barrel only. No building turns after its target.

## What they wear

The archmages and the master's forms carry their element all the time: `garb-show.ts` and `regalia-show.ts` in
`src/arcane`. It comes off points of their own skin (`src/data/arcane-spots.json`), so run `spots.mjs` again after a
change to a mesh or a skeleton. `wake.ts` keeps what has come off in the air behind them. Called images wear none, and
their floating gear is drawn half there, like them.
