# Portable game artwork

Each manifest entry owns a glTF 2.0 source.glb, the available reference, and the material tiles used for
runtime packing. Import source.glb directly into a glTF viewer. Its embedded images are PNG or JPEG.
For older assets this is a decode of the shipped topology. Decoding cannot recover discarded vertex precision.
The external maps retain their original encoding. Buildings carry ambient visibility in vertex colours.
Separate occlusion and emission textures exist only when authored. Shader-only masks do not transfer to glTF.
Clips use the runtime names, including the dragon's Hover, Fly and Breath. A carried prop is also baked into its
actor. Rebind it with the character tools to change sockets. The manifest's game path points to that actor.

From the repository root with the offline glTF tools in games/bastion3d/tools/characters/README.md installed:

```powershell
$env:GLTF_TOOLS = Join-Path (npm root -g) '@gltf-transform/cli'
$env:KTX_CLI = 'C:/Program Files/KTX-Software/bin/ktx.exe'
node games/bastion3d/tools/pack-art.mjs shots/repack priest cc
```

Omit the names to build all standalone assets. Output paths are relative to the specified directory.
Building LODs are rebuilt from the exported vertex order. Review before copying to games/bastion3d/src/assets.
For changes, update geometry and embedded materials in source.glb, the matching numbered map files,
manifest sizes, clips and triangle counts together. The game reads the packed outputs only.
Iron Canyon keeps the high-resolution source and its original maps here. The manifest records source
triangles in `triangles`, packed triangles in `gameTriangles` and the single shadow index size in `lodBytes`.
Both packers use the same reduction and normal projection. Rebuilding the four fur atlases across both
collections requires [the model lab Python tools](../games/bastion3d/tools/model-lab.md).
The packed GLBs carry KTX2 textures at the source resolution, with mips: `tools/ktx2.mjs` (KTX-Software 4.4) writes
ETC1S and takes UASTC for a map whose error is too high for it (`ETC1S_FROM`). The GPU holds either as BC7.
`node games/bastion3d/tools/ktx2.mjs <file.glb>...` converts a GLB packed by another tool in place.
The cliffs of every map wear `terrain/cliff` as a tiling rock face: `node games/bastion3d/tools/cliff-tile.mjs` draws
both sides of its source.glb straight on into `src/assets/ground/cliff*.webp` (needs `GLTF_TOOLS` only).
`dress/` holds what dresses the neutral domains and the horde's camps: `node games/bastion3d/tools/dress/pack.mjs
<delivery folder>` reduces, packs and files them. The five domain grounds (`ground/cinder`, `mould`, `seabed`,
`marble`, `astral`) are images only, from Tripo's image generator: `reference.webp` is the full-size original of
`src/assets/ground/<name>.webp`.
`factions/` holds the soldiers and buildings of the domains and the calamities. Only the Godot game reads them:
`native/bastion/tools/factions/bake.mjs` takes source.glb as it is. `portraits.webp` is cut from the references.
The original Tripo downloads stay outside Git. Raw paths are relative to D:\w3cdev-art. Use the task id
to identify the source, including previously text-generated props with no image. Legacy assets without a
verified Tripo task are recorded separately. Unknown history is left empty.

`D:\w3cdev-art` 只在这台电脑上，请另备份一份到网盘或移动硬盘。
