// 02_world.js - grid, ground, forests, props, territory texture.
const N = 192, HALF = 96, NN = N * N;
const gBlock = new Uint8Array(NN);      // 0 free, 1 tree, 2 building
const gBld = new Int32Array(NN).fill(-1); // building id on the cell
const gClaim = new Int32Array(NN).fill(-1); // tree cell claimed by sawmill id
const cellX = x => Math.floor(x + HALF), cellZ = z => Math.floor(z + HALF);
const cellIdx = (x, z) => { const ix = Math.floor(x + HALF), iz = Math.floor(z + HALF); return (ix < 0 || iz < 0 || ix >= N || iz >= N) ? -1 : iz * N + ix; };
const cx2w = i => i - HALF + 0.5;
const inMap = (ix, iz) => ix >= 0 && iz >= 0 && ix < N && iz < N;
const blockedAt = (x, z) => { const c = cellIdx(x, z); return c < 0 || gBlock[c] !== 0; };

const M = {
  flesh: surfMat({ a: [0.15, 0.17, 0.135], b: [0.11, 0.1, 0.11], c: [0.18, 0.14, 0.075], d: [0.025, 0.02, 0.018], ns: 2.0, bump: 0.014, rough: 0.58, cc: 0.2, ccr: 0.5, sheen: 0.6, sheenColor: 0x3c4a33, defs: ['VEINS'], vein: [0.05, 0.09, 0.04], glow: [0.35, 1.0, 0.25], glowBase: 0.1, glowGain: 2.4 }),
  bone: surfMat({ a: [0.5, 0.45, 0.35], b: [0.36, 0.31, 0.23], c: [0.24, 0.18, 0.11], d: [0.05, 0.035, 0.02], ns: 3.0, bump: 0.006, rough: 0.5, defs: ['CRACKS'], cmix: 0.5 }),
  horn: surfMat({ a: [0.035, 0.03, 0.028], b: [0.07, 0.06, 0.05], c: [0.16, 0.13, 0.1], d: [0.008, 0.006, 0.005], ns: 4.0, bump: 0.004, rough: 0.3, cc: 0.7, ccr: 0.25, cmix: 0.4 }),
  metal: surfMat({ a: [0.3, 0.29, 0.28], b: [0.18, 0.17, 0.16], c: [0.26, 0.09, 0.03], d: [0.03, 0.015, 0.01], ns: 5.0, bump: 0.008, rough: 0.32, metal: 1.0, defs: ['METAL'], cmix: 0, world: true }),
  metalL: surfMat({ a: [0.3, 0.29, 0.28], b: [0.18, 0.17, 0.16], c: [0.26, 0.09, 0.03], d: [0.03, 0.015, 0.01], ns: 5.0, bump: 0.008, rough: 0.32, metal: 1.0, defs: ['METAL'], cmix: 0 }),
  mouth: surfMat({ a: [0.2, 0.02, 0.025], b: [0.09, 0.005, 0.01], c: [0.28, 0.05, 0.04], d: [0.02, 0, 0], ns: 4, bump: 0.01, rough: 0.25, cc: 1.0, ccr: 0.15, defs: ['GLOWALL'], glow: [0.25, 1.0, 0.2], glowBase: 0.0, glowGain: 0.6 }),
  dark: surfMat({ a: [0.02, 0.018, 0.015], b: [0.01, 0.008, 0.007], c: [0.03, 0.02, 0.01], d: [0, 0, 0], ns: 6, bump: 0.004, rough: 0.7 }),
  rock: surfMat({ a: [0.11, 0.11, 0.1], b: [0.07, 0.07, 0.068], c: [0.05, 0.07, 0.03], d: [0.015, 0.015, 0.012], ns: 1.2, bump: 0.025, rough: 0.85, cmix: 0.7, defs: ['CRACKS'], world: true }),
  wood: surfMat({ a: [0.15, 0.095, 0.05], b: [0.09, 0.055, 0.028], c: [0.17, 0.13, 0.09], d: [0.02, 0.012, 0.006], ns: 4, bump: 0.01, rough: 0.8, cmix: 0.4, defs: ['CRACKS'], world: true }),
  planks: surfMat({ a: [0.16, 0.1, 0.055], b: [0.1, 0.062, 0.032], c: [0.18, 0.14, 0.09], d: [0.015, 0.009, 0.005], ns: 3, bump: 0.012, rough: 0.82, cmix: 0.35, defs: ['PLANKS'], world: true }),
  stone: surfMat({ a: [0.17, 0.165, 0.155], b: [0.1, 0.1, 0.098], c: [0.07, 0.085, 0.04], d: [0.02, 0.02, 0.018], ns: 2.2, bump: 0.02, rough: 0.88, cmix: 0.5, defs: ['CRACKS'], world: true }),
  plaster: surfMat({ a: [0.42, 0.38, 0.3], b: [0.3, 0.27, 0.21], c: [0.16, 0.13, 0.09], d: [0.05, 0.04, 0.03], ns: 2.5, bump: 0.008, rough: 0.9, cmix: 0.6, world: true }),
  thatch: surfMat({ a: [0.3, 0.22, 0.09], b: [0.2, 0.14, 0.06], c: [0.12, 0.1, 0.05], d: [0.03, 0.022, 0.01], ns: 3, bump: 0.02, rough: 0.95, cmix: 0.5, defs: ['THATCH'], world: true }),
  tiles: surfMat({ a: [0.22, 0.06, 0.04], b: [0.13, 0.035, 0.025], c: [0.08, 0.07, 0.05], d: [0.02, 0.008, 0.005], ns: 3, bump: 0.015, rough: 0.7, cmix: 0.4, defs: ['PLANKS'], world: true }),
  cloth: surfMat({ a: [0.35, 0.05, 0.03], b: [0.22, 0.03, 0.02], c: [0.12, 0.05, 0.03], d: [0.04, 0.01, 0.005], ns: 5, bump: 0.006, rough: 0.9, cmix: 0.4, side: THREE.DoubleSide, world: true }),
  ground: surfMat({ a: [0.05, 0.042, 0.032], b: [0.035, 0.03, 0.024], c: [0.075, 0.08, 0.04], d: [0.012, 0.01, 0.008], ns: 0.55, bump: 0.03, rough: 0.92, cmix: 0, defs: ['GROUND'] }),
  eye: new THREE.MeshBasicMaterial({ color: new THREE.Color(7.0, 2.4, 0.4) }),
  gem: new THREE.MeshBasicMaterial({ color: new THREE.Color(0.7, 4.0, 0.5) }),
  coal: new THREE.MeshBasicMaterial({ color: new THREE.Color(3.0, 0.8, 0.12) }),
  window: new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.1, 0.35) }),
  pus: new THREE.MeshPhysicalMaterial({ color: new THREE.Color(0.06, 0.12, 0.03), emissive: new THREE.Color(0.35, 1.0, 0.2), emissiveIntensity: 1, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.1 }),
};

// ---------------------------------------------------------------- ground
const groundGeo = new THREE.PlaneGeometry(480, 480, 300, 300); groundGeo.rotateX(-Math.PI / 2);
const groundH = (x, z) => { const e = Math.max(Math.abs(x), Math.abs(z)); return 0.06 * fbm3(x * 0.4, 0, z * 0.4, 2) + smooth(100, 170, e) * (fbm3(x * 0.02, 5, z * 0.02, 3) * 14 + 7); };
{ const p = groundGeo.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, groundH(p.getX(i), p.getZ(i))); groundGeo.computeVertexNormals(); groundGeo.deleteAttribute('uv'); }
const ground = new THREE.Mesh(groundGeo, M.ground); ground.receiveShadow = true; scene.add(ground);
// territory texture (R8, 1 texel per cell)
const terrData = new Uint8Array(NN);
const terrTex = new THREE.DataTexture(terrData, N, N, THREE.RedFormat, THREE.UnsignedByteType);
terrTex.magFilter = THREE.LinearFilter; terrTex.minFilter = THREE.LinearFilter; terrTex.needsUpdate = true;
GU.uTerr.value = terrTex;

// ---------------------------------------------------------------- forests
const WORLD_SEED = 2026;
const trees = []; // {x, z, c, kind, s, rot}
function genForests() {
  const r = rng(WORLD_SEED);
  for (let iz = 0; iz < N; iz++) for (let ix = 0; ix < N; ix++) {
    const x = cx2w(ix), z = cx2w(iz), d = Math.hypot(x, z), e = Math.max(Math.abs(x), Math.abs(z));
    let f = fbm3(x * 0.042 + 31, 0, z * 0.042 - 17, 4) + 0.12 * noise3(x * 0.15, 3, z * 0.15);
    let th = 0.16 - 0.1 * smooth(30, 60, d);           // a bit denser farther out
    if (d < 21) th = 9;                               // clear camp area
    else if (d < 32) th += (32 - d) * 0.02;
    let tree = f > th;
    if (!tree && d > 24 && r() < 0.012) tree = true;  // lone trees
    if (e > HALF - 3.5) tree = true;                  // map border forest
    if (tree) {
      const c = iz * N + ix; gBlock[c] = 1;
      trees.push({ x: x + (r() - 0.5) * 0.5, z: z + (r() - 0.5) * 0.5, c, kind: r() < 0.82 ? 0 : 1, s: 0.62 + r() * 0.48, rot: r() * TAU });
    }
  }
  // guaranteed wood near the camp: four groves 22-28 m out
  for (let k = 0; k < 4; k++) {
    const a = k * TAU / 4 + 0.6, cx = Math.cos(a) * 25, cz = Math.sin(a) * 25;
    for (let iz = -4; iz <= 4; iz++) for (let ix = -4; ix <= 4; ix++) {
      if (ix * ix + iz * iz > 14 + r() * 6) continue;
      const c = cellIdx(cx + ix, cz + iz); if (c < 0 || gBlock[c]) continue; gBlock[c] = 1;
      trees.push({ x: cx2w(c % N) + (r() - 0.5) * 0.5, z: cx2w((c / N) | 0) + (r() - 0.5) * 0.5, c, kind: r() < 0.85 ? 0 : 1, s: 0.62 + r() * 0.45, rot: r() * TAU });
    }
  }
}
genForests();

function pineGeo() {
  const parts = [];
  parts.push(tag(tubeGeo([[0, -0.3, 0], [0, 1.5, 0], [0, 3.2, 0]], t => 0.2 - 0.12 * t, { tub: 6, rad: 7, lump: 0.1, cap0: false }), 7, [0.09, 0.06, 0.035]));
  const tiers = [[1.0, 1.75, 2.1], [2.0, 1.45, 1.9], [2.95, 1.1, 1.7], [3.8, 0.7, 1.4]];
  tiers.forEach(([y, rr, h], i) => {
    const g = new THREE.ConeGeometry(rr, h, 9, 2); g.deleteAttribute('uv');
    const p = g.attributes.position;
    for (let k = 0; k < p.count; k++) { const x = p.getX(k), yy = p.getY(k), z = p.getZ(k); const n = 1 + 0.18 * noise3(x * 2 + i, yy * 2, z * 2); p.setXYZ(k, x * n, yy - (yy < -h / 2 + 0.01 ? 0.25 * noise3(x * 3, i, z * 3) + 0.1 : 0), z * n); }
    g.computeVertexNormals(); g.translate(0, y + h / 2 - 0.2, 0);
    parts.push(tag(g, 7, [0.035 + i * 0.004, 0.07 + i * 0.006, 0.045]));
  });
  return mergeGeometries(parts);
}
function deadTreeGeo() {
  const r = rng(77), parts = [];
  function br(base, dir, len, rad, depth) {
    const pts = [base.clone()]; let p = base.clone(); const d = dir.clone();
    for (let i = 1; i <= 3; i++) { d.add(new V3((r() - 0.5) * 0.6, (r() - 0.5) * 0.2, (r() - 0.5) * 0.6)).normalize(); p = p.clone().addScaledVector(d, len / 3); pts.push(p); }
    parts.push(tag(tubeGeo(pts.map(v => v.toArray()), t => rad * (1 - t * 0.75), { tub: 6, rad: depth === 0 ? 8 : 5, lump: 0.15, freq: 3, cap0: depth > 0 }), 7, [0.07, 0.055, 0.045]));
    if (depth < 2) { const c = new THREE.CatmullRomCurve3(pts); for (let i = 0; i < 3; i++) { const t = 0.5 + r() * 0.45; br(c.getPointAt(t), d.clone().add(new V3((r() - 0.5) * 1.8, r() * 0.5, (r() - 0.5) * 1.8)).normalize(), len * 0.55, rad * (1 - t * 0.7) * 0.7, depth + 1); } }
  }
  br(new V3(0, -0.3, 0), new V3(0, 1, 0), 4.5, 0.28, 0);
  return mergeGeometries(parts);
}
const treeMat = crowdMat({ defs: ['STATIC', 'SWAY'], ns: 3, bump: 0.01, rough: 0.9 });
const treeMeshes = [];
{
  const geos = [pineGeo(), deadTreeGeo()], dummy = new THREE.Object3D();
  for (let k = 0; k < 2; k++) {
    const list = trees.filter(t => t.kind === k);
    const im = new THREE.InstancedMesh(geos[k], treeMat, list.length); im.customDepthMaterial = treeMat.userData.depth;
    im.castShadow = true; im.receiveShadow = true;
    list.forEach((t, i) => { dummy.position.set(t.x, groundH(t.x, t.z), t.z); dummy.rotation.set(0, t.rot, 0); dummy.scale.setScalar(t.s); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); });
    im.computeBoundingSphere(); scene.add(im); treeMeshes.push(im);
  }
}
// rocks and bones lying around (decoration only)
{
  const r = rng(WORLD_SEED + 5), rockGeo = blobGeo(lumpy(1, 0.6, 0.9, 0.35, 1.3, 3), 16, 12), dummy = new THREE.Object3D();
  const im = new THREE.InstancedMesh(rockGeo, M.rock, 260); im.castShadow = true; im.receiveShadow = true; let n = 0;
  for (let i = 0; i < 2000 && n < 260; i++) {
    const x = (r() - 0.5) * 186, z = (r() - 0.5) * 186; if (Math.hypot(x, z) < 12) continue;
    const s = 0.15 + r() * r() * 1.1; dummy.position.set(x, -s * 0.25, z); dummy.rotation.set(r(), r() * 6, r()); dummy.scale.setScalar(s); dummy.updateMatrix(); im.setMatrixAt(n++, dummy.matrix);
  }
  im.count = n; scene.add(im);
}
// distant hills ring of pines outside the map (visual)
{
  const r = rng(99), dummy = new THREE.Object3D(), g = treeMeshes[0].geometry, list = [];
  for (let i = 0; i < 2600; i++) { const a = r() * TAU, d = 100 + r() * 70, x = Math.cos(a) * d * 1.15, z = Math.sin(a) * d * 1.15; if (Math.max(Math.abs(x), Math.abs(z)) < 99) continue; list.push([x, z]); }
  const im = new THREE.InstancedMesh(g, treeMat, list.length); im.customDepthMaterial = treeMat.userData.depth; im.receiveShadow = true;
  list.forEach(([x, z], i) => { dummy.position.set(x, groundH(x, z) - 0.2, z); dummy.rotation.set(0, r() * TAU, 0); dummy.scale.setScalar(0.9 + r() * 0.9); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); });
  im.computeBoundingSphere(); scene.add(im);
}
