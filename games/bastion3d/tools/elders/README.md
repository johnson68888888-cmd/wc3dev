# The two elders: corrupted prelate (C01) and brood mother (C02)

`bake.mjs` cuts the raw Tripo art down to a game mesh, lays it over the crowd body it replaces, borrows that body's
skeleton, weights and captured clips, adds trailing cloth (and scythe limbs) and writes new attacks. `pack.mjs`
installs the result: source and maps under `art/legion`, the game's file under `src/assets/legion`, the manifest rows
and the named points in `src/legion/sockets.json`. The raw art is only read.

```bash
export GLTF_TOOLS="$(npm root -g)/@gltf-transform/cli" KTX_CLI=<path to ktx>
node tools/elders/bake.mjs <folder with 17B, 18C and E8 .glb> <baked folder> C01   # the staff W04 comes with it
node tools/elders/pack.mjs <baked folder> C01
```

- `*-body.mjs` says which part hangs on which bone; `prelate.mjs` and `broodmother.mjs` hold the clips.
- The bake reports each clip as `tools/duty/README.md` explains, and where the blades are at the hit.
- Basic blows land at 47 % (and 56 %) of the attack clip, casts at 47 % and 45 %. `src/data/host-elders.ts` and
  `legion-tracks.json` count on it.
- `src/assets/models/champion.glb` and `camp-leader.glb` are the donors and stand in while an actor loads: keep them.
