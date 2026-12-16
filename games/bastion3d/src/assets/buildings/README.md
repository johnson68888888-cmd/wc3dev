# Building material study

Run `npm run build:buildings -w @wc3dev/bastion3d` and open `dist/buildings/bastion3d.html` in a desktop
WebGPU browser. The paused match contains all 20 models. Use the usual zoom, rotate and pan controls.
Its own save namespace, 7 × 7 command centre, garrison perches and camera apply only to this build.
The regular build keeps its original assets and simulation values.

The inputs are the selected Tripo HD 3.5 single-image models, including the earlier tower and A3 hive.
Each GLB here contains one simplified mesh aligned to the grid, a 2K WebP colour map, normal map and packed
surface map. The surface map stores roughness in green and metalness in blue. On the altar, red encodes
local light intensity for the sun and basin, distinguished by height. Vertex colour stores ambient visibility
integrated from 144 directions on the final mesh. Keep vertex order and colours together when re-exporting.

The study uses building-specific TSL shading under the game's sky and lights. The colour masks approximate
materials. The scene is for art review, with one model per selected design, a static integrated ballista,
the dock on dry ground for comparison and walls arranged in a straight row. It does not cover upgraded
models, animated horde cocoons or full match balance.
