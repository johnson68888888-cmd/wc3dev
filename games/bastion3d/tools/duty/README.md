# Motions of the horde's helpers

`bake.mjs` turns the delivered bodies (H01 to H04) and their gear into portable actors: a repaired skin, authored
clips at 60 frames a second and trailing cloth. `pack.mjs` installs them: the source under `art/legion`, the game's
file and coarse index under `src/assets/legion`, and the manifest rows. Neither changes the delivery folder.

```powershell
$env:GLTF_TOOLS = Join-Path (npm root -g) '@gltf-transform/cli'
$env:KTX_CLI = 'C:/Program Files/KTX-Software/bin/ktx.exe'
node games/bastion3d/tools/duty/bake.mjs <delivery folder> <baked folder> H04
node games/bastion3d/tools/duty/pack.mjs <delivery folder> <baked folder> H04 H04W H04B
```

- A pose key is written against the actor's rest in `stances.mjs`. Angles are degrees: pitch forward, yaw left, roll
  right. `smith`, `hauler`, `scout` and `warden` hold the clips, `*-blow` and `*-fall` the attacks and deaths.
- The bake reports each clip: limbs that miss their target (`unreached`, m), the fastest turn of a bone in one frame
  (`snap`, degrees), forearm twist (`wrung`) and the lowest and highest ground contact (`ground`, m).
- An attack lasts as long as the unit's attack period and lands at 55 % of it. `src/legion/duty.test.ts` checks this,
  the clip names and the sockets against `src/data/duty.ts`. Change both sides together.
- Review on the 尸潮军团 page of the model lab, at normal and half speed.
