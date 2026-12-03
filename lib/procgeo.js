// procgeo.js - shared procedural geometry: math, noise, tubes, blobs, rough boxes, roofs, tagging. See lib/README.md.
// Needs globals THREE, mergeGeometries, mergeVertices (three/addons/utils/BufferGeometryUtils.js).
const V3 = THREE.Vector3;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const TAU = Math.PI * 2;
function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const angDiff = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

// 3D simplex noise for geometry generation
const noise3 = (() => {
  const G = [[1,1,0],[-1,1,0],[1,-1,0],[-1,-1,0],[1,0,1],[-1,0,1],[1,0,-1],[-1,0,-1],[0,1,1],[0,-1,1],[0,1,-1],[0,-1,-1]];
  const r = rng(1337), p = [...Array(256).keys()];
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
  const P = new Uint8Array(512); for (let i = 0; i < 512; i++) P[i] = p[i & 255];
  const F3 = 1 / 3, G3 = 1 / 6;
  const c = (gi, x, y, z) => { let t = 0.6 - x * x - y * y - z * z; if (t < 0) return 0; const g = G[gi]; t *= t; return t * t * (g[0] * x + g[1] * y + g[2] * z); };
  return (x, y, z) => {
    const s = (x + y + z) * F3, i = Math.floor(x + s), j = Math.floor(y + s), k = Math.floor(z + s);
    const t = (i + j + k) * G3, x0 = x - (i - t), y0 = y - (j - t), z0 = z - (k - t);
    let i1, j1, k1, i2, j2, k2;
    if (x0 >= y0) { if (y0 >= z0) { i1=1;j1=0;k1=0;i2=1;j2=1;k2=0; } else if (x0 >= z0) { i1=1;j1=0;k1=0;i2=1;j2=0;k2=1; } else { i1=0;j1=0;k1=1;i2=1;j2=0;k2=1; } }
    else { if (y0 < z0) { i1=0;j1=0;k1=1;i2=0;j2=1;k2=1; } else if (x0 < z0) { i1=0;j1=1;k1=0;i2=0;j2=1;k2=1; } else { i1=0;j1=1;k1=0;i2=1;j2=1;k2=0; } }
    const x1 = x0 - i1 + G3, y1 = y0 - j1 + G3, z1 = z0 - k1 + G3, x2 = x0 - i2 + 2 * G3, y2 = y0 - j2 + 2 * G3, z2 = z0 - k2 + 2 * G3, x3 = x0 - 1 + 3 * G3, y3 = y0 - 1 + 3 * G3, z3 = z0 - 1 + 3 * G3;
    const ii = i & 255, jj = j & 255, kk = k & 255;
    return 32 * (c(P[ii + P[jj + P[kk]]] % 12, x0, y0, z0) + c(P[ii + i1 + P[jj + j1 + P[kk + k1]]] % 12, x1, y1, z1)
      + c(P[ii + i2 + P[jj + j2 + P[kk + k2]]] % 12, x2, y2, z2) + c(P[ii + 1 + P[jj + 1 + P[kk + 1]]] % 12, x3, y3, z3));
  };
})();
const fbm3 = (x, y, z, o = 4) => { let a = 0.5, f = 1, s = 0; for (let i = 0; i < o; i++) { s += a * noise3(x * f, y * f, z * f); f *= 2.03; a *= 0.5; } return s; };

// ---------------------------------------------------------------- procedural geometry
// Tube along a CatmullRom spine with a radius profile, rounded caps and lumpy displacement. Seamless, indexed.
function tubeGeo(pts, rfn, o = {}) {
  const tub = o.tub ?? 64, rad = o.rad ?? 32, sx = o.sx ?? 1, sz = o.sz ?? 1, lump = o.lump ?? 0.08, freq = o.freq ?? 2.5, seed = o.seed ?? 0;
  const ridge = o.ridge ?? 0, rf = o.rf ?? 0, cap0 = o.cap0 ?? true, cap1 = o.cap1 ?? true, e = o.e ?? 0.12;
  const curve = new THREE.CatmullRomCurve3(pts.map(p => new V3(p[0], p[1], p[2])), false, 'centripetal');
  const fr = curve.computeFrenetFrames(tub, false);
  const pos = new Float32Array((tub + 1) * rad * 3); const P = new V3(), v = new V3(); let k = 0;
  for (let i = 0; i <= tub; i++) {
    const t = i / tub; curve.getPointAt(t, P);
    const N = fr.normals[i], B = fr.binormals[i];
    let cap = 1;
    if (cap0 && t < e) cap = Math.sqrt(Math.max(0, 1 - (1 - t / e) ** 2));
    if (cap1 && t > 1 - e) cap = Math.sqrt(Math.max(0, 1 - (1 - (1 - t) / e) ** 2));
    let r = rfn(t) * cap; if (ridge) r *= 1 + ridge * Math.sin(t * rf * Math.PI * 2);
    for (let j = 0; j < rad; j++) {
      const a = j / rad * TAU, ca = Math.cos(a) * sx, sa = Math.sin(a) * sz;
      v.set(N.x * ca + B.x * sa, N.y * ca + B.y * sa, N.z * ca + B.z * sa);
      let rr = r;
      if (lump) rr *= 1 + lump * fbm3((P.x + v.x * r) * freq + seed, (P.y + v.y * r) * freq, (P.z + v.z * r) * freq, 3);
      pos[k++] = P.x + v.x * rr; pos[k++] = P.y + v.y * rr; pos[k++] = P.z + v.z * rr;
    }
  }
  const idx = [];
  for (let i = 0; i < tub; i++) for (let j = 0; j < rad; j++) {
    const a = i * rad + j, a1 = i * rad + (j + 1) % rad, b = (i + 1) * rad + j, b1 = (i + 1) * rad + (j + 1) % rad;
    idx.push(a, a1, b, b, a1, b1);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
// Deformed sphere, seamless
function blobGeo(fn, w = 128, h = 96) {
  let g = new THREE.SphereGeometry(1, w, h); g.deleteAttribute('normal'); g.deleteAttribute('uv'); g = mergeVertices(g);
  const p = g.attributes.position, v = new V3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); fn(v); p.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals(); return g;
}
const lumpy = (sx, sy, sz, amt = 0.08, f = 2.5, seed = 0) => v => { const s = 1 + amt * fbm3(v.x * f + seed, v.y * f, v.z * f, 3); v.set(v.x * sx * s, v.y * sy * s, v.z * sz * s); };
function add(parent, geo, mat, p = [0, 0, 0], r = [0, 0, 0], s = 1, shadow = true) {
  const m = new THREE.Mesh(geo, mat); m.position.set(...p); m.rotation.set(...r);
  if (Array.isArray(s)) m.scale.set(...s); else m.scale.setScalar(s);
  m.castShadow = shadow; m.receiveShadow = true; parent.add(m); return m;
}
function joint(parent, p = [0, 0, 0], order = 'XYZ') { const g = new THREE.Group(); g.position.set(...p); g.rotation.order = order; if (parent) parent.add(g); return g; }
function spikeGeo(len, r, bend = 0.25) { return tubeGeo([[0, 0, 0], [0, len * 0.5, len * bend * 0.3], [0, len, len * bend]], t => r * Math.pow(1 - t, 0.85) + 0.003, { tub: 24, rad: 14, lump: 0.06, freq: 6, cap1: false }); }
const UP = new V3(0, 1, 0);
function spike(parent, pos, dir, len, r, mat, bend) { const m = add(parent, spikeGeo(len, r, bend), mat, pos); m.quaternion.setFromUnitVectors(UP, dir.clone().normalize()); return m; }
function cone(parent, pos, h, r, mat, down = false, seg = 10) { const g = new THREE.ConeGeometry(r, h, seg, 3); g.translate(0, h / 2, 0); const m = add(parent, g, mat, pos); if (down) m.rotation.x = Math.PI; return m; }

// Bake a transformed copy of a geometry (for merging static models)
function xf(geo, p = [0, 0, 0], r = [0, 0, 0], s = 1) {
  const g = geo.index ? geo.clone() : mergeVertices(geo.clone());
  if (g.attributes.uv) g.deleteAttribute('uv');
  if (g.attributes.uv1) g.deleteAttribute('uv1');
  const m = new THREE.Matrix4().compose(new V3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), Array.isArray(s) ? new V3(...s) : new V3(s, s, s));
  g.applyMatrix4(m); if (!g.attributes.normal) g.computeVertexNormals(); return g;
}
const merge = geos => { const m = mergeGeometries(geos.map(g => { const c = g.index ? g : mergeVertices(g); if (c.attributes.uv) c.deleteAttribute('uv'); return c; })); return m; };
// Box with noisy, slightly irregular vertices (stone blocks, planks)
function roughBox(w, h, d, amt = 0.03, seg = 4, seed = 0) {
  const g = new THREE.BoxGeometry(w, h, d, seg, seg, seg); g.deleteAttribute('uv'); const g2 = mergeVertices(g, 1e-4);
  const p = g2.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); p.setXYZ(i, x + amt * noise3(x * 3 + seed, y * 3, z * 3), y + amt * noise3(x * 3, y * 3 + seed, z * 3 + 7), z + amt * noise3(x * 3 + 5, y * 3, z * 3 + seed)); }
  g2.computeVertexNormals(); return g2;
}
// Gable roof prism: width w (x), height h, depth d (z), centered, base at y=0
function prismGeo(w, h, d, over = 0.25) {
  const s = new THREE.Shape(); s.moveTo(-w / 2 - over, 0); s.lineTo(w / 2 + over, 0); s.lineTo(0, h); s.lineTo(-w / 2 - over, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: d + over * 2, bevelEnabled: false }); g.translate(0, 0, -(d + over * 2) / 2); g.deleteAttribute('uv');
  return mergeVertices(g);
}

// Tag a geometry for crowd / static instanced models: vertex color, part id, skin flag
function tag(geo, part, color, skin = 0) {
  const g = (geo.index ? geo : mergeVertices(geo)).clone();
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  if (!g.attributes.normal) g.computeVertexNormals();
  const n = g.attributes.position.count, col = new Float32Array(n * 3), pa = new Float32Array(n).fill(part), sk = new Float32Array(n).fill(skin);
  for (let i = 0; i < n; i++) col.set(color, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aPart', new THREE.BufferAttribute(pa, 1)); g.setAttribute('aSkin', new THREE.BufferAttribute(sk, 1));
  return g;
}


// Copy of an indexed geometry with flipped winding, pushed inward along the normals: merge with the
// original to make thin open shells (skirts, sleeves, cloth) visible from both sides with FrontSide materials.
function twoSided(geo, inset = 0.008) {
  const g = (geo.index ? geo : mergeVertices(geo)).clone(); if (!g.attributes.normal) g.computeVertexNormals();
  const b = g.clone(), p = b.attributes.position, n = b.attributes.normal;
  for (let i = 0; i < p.count; i++) { p.setXYZ(i, p.getX(i) - n.getX(i) * inset, p.getY(i) - n.getY(i) * inset, p.getZ(i) - n.getZ(i) * inset); n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i)); }
  const ix = b.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; }
  return mergeGeometries([g, b]);
}
// Open shell of revolution hanging down from y=0 to y=-h, radius r0 -> r1 (+ flare * t^2), centred on the y axis,
// two-sided. o.jag: ragged bottom edge (random extra length), o.open: gap angle at the front (+z) for open coats,
// o.sx / o.sz: ellipse scale, o.seg / o.rows: resolution, o.seed.
function ragGeo(r0, r1, h, o = {}) {
  const seg = o.seg ?? 14, rows = o.rows ?? 3, jag = o.jag ?? 0, open = o.open ?? 0, sx = o.sx ?? 1, sz = o.sz ?? 1, flare = o.flare ?? 0, R = rng(o.seed ?? 7);
  const ring = open > 0 ? seg + 1 : seg, pos = [], idx = [], cut = [];
  for (let j = 0; j < ring; j++) cut.push(jag * (0.25 + 0.75 * R()) * (j % 2 ? 1 : 0.45));
  for (let i = 0; i <= rows; i++) {
    const t = i / rows, r = lerp(r0, r1, t) + flare * t * t;
    for (let j = 0; j < ring; j++) {
      const a = open / 2 + j / seg * (TAU - open), y = -h * t - (i === rows ? cut[j] : cut[j] * t * t * 0.5);
      pos.push(Math.sin(a) * r * sx, y, Math.cos(a) * r * sz);
    }
  }
  for (let i = 0; i < rows; i++) for (let j = 0; j < seg; j++) {
    const j1 = open > 0 ? j + 1 : (j + 1) % seg, a = i * ring + j, b = i * ring + j1, c = (i + 1) * ring + j, d = (i + 1) * ring + j1;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return twoSided(g, o.inset ?? 0.006);
}
// Box of cross-section w x h stretched from point a to point b (beams, braces, rafters, straps, rails).
function beamGeo(a, b, w = 0.12, h = w, amt = 0.01) {
  const A = new V3(...a), B = new V3(...b), d = B.clone().sub(A), len = d.length();
  const g = amt > 0 ? roughBox(w, h, len, amt, 2, a[0] * 5 + a[2] * 3) : new THREE.BoxGeometry(w, h, len);
  const q = new THREE.Quaternion().setFromUnitVectors(new V3(0, 0, 1), d.normalize());
  g.applyMatrix4(new THREE.Matrix4().compose(A.add(B).multiplyScalar(0.5), q, new V3(1, 1, 1))); return g;
}
// Like tag(), but colour and skin flag come per vertex from fn(x, y, z) -> [r, g, b, skin]
// (one continuous limb with a sleeve / skin / boot boundary painted on).
function tagBy(geo, part, fn) {
  const g = tag(geo, part, [1, 1, 1], 0), p = g.attributes.position, col = g.attributes.color.array, sk = g.attributes.aSkin.array;
  for (let i = 0; i < p.count; i++) { const c = fn(p.getX(i), p.getY(i), p.getZ(i)); col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2]; sk[i] = c[3] ?? 0; }
  return g;
}
