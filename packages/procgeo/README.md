# @wc3dev/procgeo

Procedural geometry on three.js (strict TS). Math / noise come from `@wc3dev/core`; `V3` = `THREE.Vector3`;
points / rotations are `Vec3 = readonly [x, y, z]`, scales `number | Vec3`.

- `tubeGeo(points, radiusFn(t), {tub, rad, lump, freq, sx, sz, cap0, cap1, e, ridge, rf, seed, closed})` — tube along
  a Catmull-Rom spine; `e` = cap length as a fraction of the whole tube (keep small on long limbs, or `cap1:false`
  and end the tube inside another part); `closed`: a seamless loop (don't repeat the first point).
- `deform(geo, fn(v))` moves every vertex in place + smooth normals; `blobGeo(fn, w, h)` deformed sphere;
  `lumpy(sx, sy, sz, amt, freq, seed)` ready-made deform.
- `stakeGeo(h, r, seed, tip?)` sharpened stake, base at y = 0 (palisades).
- `roughBox(w, h, d, amt, seg, seed)` noisy box; `prismGeo(w, h, d, over)` solid gable prism;
  `beamGeo(a, b, w, h, amt)` box stretched between two points;
  `ragGeo(r0, r1, h, {jag, open, sz, flare, folds, foldAmp, seed})` two-sided hanging shell (skirts, coat tails, torn
  sleeves, capes); `twoSided(geo, inset)`.
- `branchGeos(rng, BranchShape { segs, bend, maxDepth, children(d), at, spread, shorten(), taper, childRad(t),
  tube(d) }, base, dir, len, rad)` bare branching tree → one tube per branch (merge them).
- `heightField({ half, inner, step, outerStep }, (x, z) => y)` terrain grid on XZ: `step` spacing within ±inner,
  growing to `outerStep` at ±half. `hillsH(x, z, edgeDist, Hills)`:
  bumpy flat ground rising into noise hills (Hills: bump, bumpK, bumpOct, from, full, hillK, amp, base).
- `xf(geo, pos, rot, scale)` transformed copy (drops uv); `merge(geos)`; `instancedGeo(geo, count = 0)` instanced copy;
  `triCount(geo | object)` triangles (instanced meshes × their count).
- `bakeStatic(root, stops?)` merges the visible plain meshes under `root` into one mesh per material + shadow flags
  (skips `stops` subtrees). Static scenery: fewer draw calls.
- `bakeRigid(root, joints)` jointed rig → one `SkinnedMesh` per material + shadow flags, each part bound to its
  nearest joint (weight 1); animate the joints as before. Call once in the rest pose.
- `smoothNormals(geo)` three's `computeVertexNormals` result bit for bit, ~7x faster: use it for built geometry.
- Crowd tagging: `tag(geo, part, rgb, skin)` and `tagBy(geo, part, (x, y, z) => [r, g, b, skin])` add
  `color`, `aPart`, `aSkin` attributes.
- Scene helpers (boss style rigs): `add(parent, geo, mat, p, r, s)`, `joint(parent, p)`, `spike`, `cone`.
