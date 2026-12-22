# How the horde bosses wake and leave their temples

`bake.mjs` poses the bosses' own skeletons (`art/legion/F0x/source.glb`) and writes one small file of clips per boss:
Sleep, Wake, Hold and Exit, 30 frames a second, without mesh or textures. The game plays them on the body it already
has (`src/legion/actor.mjs`, `ritual.mjs`).

```powershell
$env:GLTF_TOOLS = Join-Path (npm root -g) '@gltf-transform/cli'
node games/bastion3d/tools/rise/bake.mjs <baked folder> F02
Copy-Item <baked folder>/F02R.glb games/bastion3d/src/assets/legion/
```

- `king`, `matron`, `wyrm` and `gaoler` hold the pose keys. `titan` turns keys into poses for the two giants, `actor`
  reads the rig and its idle stance. Cloth and tails use `tools/duty/cloth.mjs`.
- Metres in the boss's final size, +X ahead, from the middle of its stage. Every exit ends in the idle stance.
- Times shared with the game (chains, claws, heads, dust, sounds) come from `src/data/rise.ts`. Change them there, then
  bake again.
- The bake reports each clip: `miss` (m a limb falls short), `snap` (fastest turn of a bone in one frame, degrees),
  `under` (deepest skin below the ground, m) and `top` (highest ground contact, m).
- Review the five rounds of each 培育 entry on the 尸潮军团 page, from the front, the side, behind and above.
