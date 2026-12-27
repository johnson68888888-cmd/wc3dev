# @wc3dev/procgeo

Procedural geometry on three.js (strict TS). Math / noise come from `@wc3dev/core`; `V3` = `THREE.Vector3`;
points / rotations are `Vec3 = readonly [x, y, z]`, scales `number | Vec3`.

- `tubeGeo(points, radiusFn(t), {tub, rad, lump, freq, sx, sz, cap0, cap1, e, ridge, rf, seed, closed})` — tube along
  a Catmull-Rom spine; `e` = cap length as a fraction of the whole tube (keep small on long limbs, or `cap1:false`
  and end the tube inside another part); `closed`: a seamless loop (don't repeat the first point).
- `deform(geo, fn(v))` moves every vertex in place + smooth normals; `blobGeo(fn, w, h)` deformed sphere;
  `lumpy(sx, sy, sz, amt, freq, seed)` ready-made deform.
- `areaNormals(xyz, indices, out)` refreshes packed normals on a moving indexed mesh.
- `stakeGeo(h, r, seed, tip?)` sharpened stake, base at y = 0 (palisades).
- `roughBox(w, h, d, amt, seg, seed)` noisy box; `beamGeo(a, b, w, h, amt)` box stretched between two points.
- `branchGeos(rng, BranchShape { segs, bend, maxDepth, children(d), at, spread, shorten(), taper, childRad(t),
  tube(d) }, base, dir, len, rad)` bare branching tree → one tube per branch (merge them).
- `heightField({ half, inner, step, outerStep }, (x, z) => y)` terrain grid on XZ: `step` spacing within ±inner,
  growing to `outerStep` at ±half. `hillsH(x, z, edgeDist, Hills)`:
  bumpy flat ground rising into noise hills (Hills: bump, bumpK, bumpOct, from, full, hillK, amp, base).
- `xf(geo, pos, rot, scale)` transformed copy (drops uv); `merge(geos)`; `instancedGeo(geo, count = 0)` instanced copy;
  `triCount(geo | object)` triangles (instanced meshes × their count).
