# Lossless animation and picture packing

## Audit of the raw pack

- Downloading the client includes every previous bake (portable.ps1:16). Ten animations outside the merged
  catalog survive from retired models. Keep director troops (client/battlefield.gd:8) and the three directly
  loaded skill files (client/lab/skills.gd:49). Only ship models still addressed by the client.
- Opening a large unit reads one column per mesh vertex (experiments/godot-siege/baker.mjs:213).
  On R01 just 40.13% of columns were distinct at poses 0, 13, 43 and 73. Use one column per distinct
  full track, preserving every seam, triangle and UV. The web renderer shares bone matrices instead
  (games/bastion3d/src/render/skin-palette.ts:39). Switching back to skinning would change vertex work.
- Opening a second formation or drawing its close shadows uploads the same animation again
  (client/battlefield.gd:151, client/world/roster.gd:62). Three chiefs use horde-C02. Share the texture.
- Building both camps loads the same surfaces twice under different names (client/world/roster.gd:16).
  There are 95 redundant BC7 files, 231389064 bytes. Use one name per identical picture.
- Dropping far models would break distant zoom (client/world/view.gd:102). All 903 BC7 chains have
  the right length. Keep the top levels for close-ups and the mip tails for distant views.

## Build and verify

From the repository root, with a complete raw bake in native/bastion/out/data, run

```powershell
node native/bastion/tools/compact.mjs --audit
```

The converter creates out/compact beside out/data. It unlinks previous output files before replacement.
Keep out/data as input for the offline tools. Never mix the two directories. Run again with
`--verify --audit` for comparison only. The report in native/bastion/target/compact.json lists each file,
frame count, column count, byte delta and error. The audit adds the clip ranges, their largest midpoint
error if decimated in local mesh space and four alternating reads of the mesh, animation and picture sets.
Eight paired passes alternate which version of each VAT and its mesh goes first. The read times include
file opens and OS caching. They exclude shader compilation and GPU uploads.

The portable script uses stage.mjs with --compact and ships only out/compact as BastionGodot/data.
Plain staging still uses raw data. After staging, check the client bindings from native/bastion with

```powershell
out/engine.exe --headless --path out --quit-after 50 --script "$PWD/tools/asset_probe.gd" -- qa "$PWD/out/compact"
```

## Binary layout

- Without atlas.json the original geometry and director tables describe every mesh and pose.
  atlas.json contains tracks by model key and aliases by picture key without an extension.
- Each tracks entry supplies width, rows per frame and count of unique columns. Its meshbin keeps
  original positions, normals, UVs and triangle indices, then appends one little-endian float32 per
  original vertex. This is the integer column ID in CUSTOM0.x. It is exact up to 2^24.
- A VAT still holds width times rows times poses RGBA16F texels. For column i at pose p, read x = i % width,
  y = floor(i / width) + p * rows. XYZ store local positions. W stores the original octahedral normal
  on the 247 by 247 grid. It must retain every bit. The shader variant substitutes the column ID for
  VERTEX_ID. The main pose takes one fetch at rest or two during interpolation. Blending adds one or two
  more and each applicable rest-pose effect adds one. No extra texture or remap fetch is needed.
- The direct skill, shadow, ghost and alternate form readers still use their raw vertex numbers.
  The client keeps one animation texture per model. It creates separate materials for individual batches.
  Picture aliases share the same cached texture, including when prefetched in one group.
- Equality is tested on the actual bytes read from disk, at every vertex of every frame. With unchanged
  indices, UVs, timings and interpolation, this proves zero change for every time, including every 144 Hz
  sample. Precision here is relative to the original bake. Half-float rounding in that bake remains.
  A clip range may overlap another, as with M33's Bite and Maul.
