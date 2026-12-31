# Shared parts of the first Godot trial

The [Godot game](../../native/bastion/README.md) grew out of a renderer trial and still builds with these files.
There is nothing to start here. The build commands are in that README, which runs them in order.

| File | Does |
|---|---|
| `encounter.mjs` | The fixed siege from the web combat code. `fixtures.mjs` and `speed.mjs` read it too |
| `prepare.mjs` | Saves that siege, its terrain, poses and hits to `shots/duel` |
| `web-build.mjs` | Builds the web game with hooks that hand out its ground layers and trees |
| `web.mjs surface` | Opens that build and saves the ground layers, splat map and forest (`surface.mjs`) |
| `exclusive.mjs` | Runs one GPU job at a time. Set an absolute `GPU_BENCH_LOCK` when worktrees share a GPU |
| `baker.mjs`, `attachment.mjs` | Meshes, textures and bone animation for the native packs |
| `colony.mjs` | The pack of the zombie director |
| `game/` | Actor, ground and calamity effects. `native/bastion/tools/stage.mjs` copies them into the game |

Other names of `web.mjs` time or film the web version and need Chromium with hardware WebGPU. `cpu.mjs` notes the
load of the machine meanwhile.
