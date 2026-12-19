# @wc3dev/brute

The 尸王 boss palette: surface materials (flesh, bone, horn, metal, mouth, glowing eye / gem / pus) and the breath
particle pool. The boss model itself is a skinned GLB in the game. Depends on render, three.

```ts
bruteMats(U: { uTime, uRage }, lite?): BruteMats       // one shader program, settings as uniforms
BREATH_POOL                                             // pointPools def for the boss's glowing breath
```
