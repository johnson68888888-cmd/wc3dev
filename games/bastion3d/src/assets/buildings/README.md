# Building assets and review scene

Run `npm run build:buildings -w @wc3dev/bastion3d` and open `dist/buildings/bastion3d.html` in a desktop
WebGPU browser. The paused match contains all 20 models. Use the usual zoom, rotate and pan controls.
Both builds use the same assets. The review has its own saves, 7 × 7 command centre and close camera.
The game scales the command centre, flames and four garrison mounts together to fit the 5 × 5 footprint.
Use #well, #altar, #pool, #ballista, #tower, #lookout, #spike, #house or #shop for close-ups. Clear the
fragment for the opening view. Mouse wheel zoom reaches 4 m in this build. Effects run on the view clock
while the match stays paused.

The inputs are the selected Tripo HD 3.5 single-image models, including the earlier tower and A3 hive.
Each GLB here contains one simplified mesh uniformly scaled to fit its grid footprint,
2K KTX2 colour, normal and packed surface maps (art/README.md). The surface map stores roughness in green and metalness
in blue. On the altar, red encodes local light intensity for the sun and basin, distinguished by height. Vertex colour
stores ambient visibility integrated from 144 directions on the final mesh. Keep vertex order and colours together when
re-exporting.

Each .lod stores two meshopt index streams referencing the GLB vertices. Rebuild both after any topology
change, from the GLB that ships (repacking reorders its vertices). Keep 30% of triangles for low detail (meshopt
simplifyWithAttributes with UV weights 3, error 0.13), 4.5% for the shadow caster (simplify, error 0.07). Both use
Permissive and Prune. Permissive collapses across UV seams: with weights of 0.07 and 16% the atlas smeared over half the
surface (houses 73%). Write the low index count, compressed byte length and shadow index count as little-endian u32s,
then both encodeIndexBuffer streams using 32-bit indices. See building-lod.ts and building-study.test.ts.

The models use building-specific TSL shading under the game's sky and lights.
Rotation and a single scale preserve the original proportions on all axes. The 7-tile command centre is
5.87 m tall. Its twin entrance flames and the tower perches follow the rescaled mesh. A shared billboard
batch draws depth-tested halos, spray, smoke, bubbles and motes. Basin masks use mesh coordinates before
instancing. The falling stream and its splash share the origin of the well's waves. Colour masks approximate
materials. Upgrades keep the same mesh with silver or gold trim. The ballista turns above the base
and carries its central halo with it. Living buildings grow from small buds and shrink on collapse.
The review scene places the dock on dry ground for comparison and walls in a straight row.
