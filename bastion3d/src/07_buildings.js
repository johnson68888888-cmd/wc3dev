// 07_buildings.js - building definitions, procedural models, placement, construction, towers, destruction, territory.
const BDEF = {
  cc:       { key: 'cc', name: '指挥中心', w: 5, hp: 2500, gold: 0, wood: 0, bt: 0, pop: 10, ig: 10, iw: 5, terr: 16, h: 7, desc: '营地核心。被摧毁即失败。每 5 秒 +10 金 +5 木。' },
  house:    { key: 'house', name: '民居', hk: '1', w: 3, hp: 350, gold: 0, wood: 40, bt: 7, pop: 6, ig: 4, terr: 6, h: 4, desc: '+6 人口，每 5 秒 +4 金。被攻破时涌出 4 只行尸。' },
  saw:      { key: 'saw', name: '伐木场', hk: '2', w: 3, hp: 400, gold: 40, wood: 20, bt: 8, terr: 6, h: 3.5, desc: '9 米内每 4 棵树每 5 秒 +1 木（最多 +8）。树不能被两个伐木场共用。' },
  wall:     { key: 'wall', name: '木栅栏', hk: '3', w: 1, hp: 250, gold: 0, wood: 4, bt: 1.2, wall: true, terr: 0, h: 2, desc: '可拖拽成排建造。僵尸会砸墙。' },
  swall:    { key: 'swall', name: '石墙', hk: '4', w: 1, hp: 900, gold: 8, wood: 6, bt: 2.5, wall: true, terr: 0, h: 2, desc: '更坚固的墙，可拖拽成排建造。' },
  tower:    { key: 'tower', name: '箭塔', hk: '5', w: 2, hp: 450, gold: 60, wood: 40, bt: 8, terr: 5, h: 6, range: 15, dmg: 14, rate: 0.75, desc: '射程 15，伤害 14，每 0.75 秒一箭。' },
  ballista: { key: 'ballista', name: '弩炮', hk: '6', w: 3, hp: 600, gold: 150, wood: 80, bt: 12, terr: 5, h: 3.5, range: 19, dmg: 32, rate: 2, splash: 2.6, desc: '射程 19，伤害 32，溅射 2.6 米，每 2 秒一发。' },
  barracks: { key: 'barracks', name: '兵营', hk: '7', w: 4, hp: 800, gold: 120, wood: 60, bt: 12, terr: 7, h: 5, desc: '训练游侠（Z）和狙击手（X）。' },
};
const BUILD_ORDER = ['house', 'saw', 'wall', 'swall', 'tower', 'ballista', 'barracks'];
const BLD = []; // index = building id; destroyed buildings stay as {alive:false}

// ---------------------------------------------------------------- model kit: collect geometries per material, merge
function Kit() {
  const parts = new Map();
  const k = {
    put(mat, geo) { if (!parts.has(mat)) parts.set(mat, []); parts.get(mat).push(geo); return k; },
    box(mat, w, h, d, p, r = [0, 0, 0], amt = 0.02) { return k.put(mat, xf(roughBox(w, h, d, amt, 2, p[0] * 3 + p[2]), p, r)); },
    cyl(mat, r0, r1, h, p, r = [0, 0, 0], seg = 8) { return k.put(mat, xf(new THREE.CylinderGeometry(r0, r1, h, seg), p, r)); },
    cone(mat, rr, h, p, seg = 10) { return k.put(mat, xf(new THREE.ConeGeometry(rr, h, seg), p)); },
    roof(mat, w, h, d, p, r = [0, 0, 0], over = 0.3) { return k.put(mat, xf(prismGeo(w, h, d, over), p, r)); },
    build(shadow = true) {
      const g = new THREE.Group();
      for (const [mat, geos] of parts) { const m = new THREE.Mesh(merge(geos), mat); m.castShadow = shadow; m.receiveShadow = true; g.add(m); }
      return g;
    },
  };
  return k;
}
function stakeGeo(h, r, seed) { const g = new THREE.CylinderGeometry(r * 0.9, r, h, 7, 2); g.translate(0, h / 2, 0); const tip = new THREE.ConeGeometry(r * 0.9, 0.35, 7); tip.translate(0, h + 0.175, 0); return merge([xf(g, [0, 0, 0], [0, seed, 0]), xf(tip)]); }

const MODELS = {
  cc(k) {
    k.box(M.stone, 4.8, 0.7, 4.8, [0, 0.35, 0], [0, 0, 0], 0.05);
    k.box(M.plaster, 3.8, 2.6, 3.4, [0, 2.0, 0.2]);
    for (const x of [-1.9, 1.9]) for (const z of [-1.5, 1.9]) k.box(M.wood, 0.22, 2.7, 0.22, [x, 2.0, z]);
    k.box(M.wood, 4.0, 0.18, 0.22, [0, 3.3, 1.9]); k.box(M.wood, 4.0, 0.18, 0.22, [0, 3.3, -1.5]);
    k.roof(M.tiles, 3.9, 1.8, 3.6, [0, 3.3, 0.2]);
    // keep tower
    k.box(M.stone, 1.7, 5.2, 1.7, [-1.55, 3.0, -1.55], [0, 0, 0], 0.04);
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; k.box(M.stone, 0.5, 0.55, 0.5, [-1.55 + Math.cos(a) * 0.7, 5.85, -1.55 + Math.sin(a) * 0.7]); }
    k.cone(M.tiles, 1.25, 1.8, [-1.55, 7.0, -1.55], 8);
    k.cyl(M.wood, 0.04, 0.04, 2.0, [-1.55, 8.6, -1.55]);
    k.box(M.cloth, 0.02, 0.55, 0.9, [-1.55, 9.2, -1.1]);
    // door + windows
    k.box(M.dark, 0.9, 1.5, 0.08, [0, 1.45, 1.92]);
    for (const x of [-1.1, 1.1]) k.box(M.window, 0.42, 0.5, 0.06, [x, 2.4, 1.93]);
    k.box(M.window, 0.3, 0.45, 0.06, [-1.55, 4.6, -0.69]);
    // crates, barrels
    k.box(M.planks, 0.6, 0.6, 0.6, [2.0, 1.0, 2.1]); k.box(M.planks, 0.5, 0.5, 0.5, [1.4, 0.95, 2.2]);
    k.cyl(M.wood, 0.28, 0.25, 0.7, [-2.0, 1.05, 2.1]);
  },
  house(k) {
    k.box(M.stone, 2.8, 0.4, 2.5, [0, 0.2, 0], [0, 0, 0], 0.04);
    k.box(M.plaster, 2.4, 1.7, 2.1, [0, 1.25, 0]);
    for (const x of [-1.2, 1.2]) for (const z of [-1.05, 1.05]) k.box(M.wood, 0.14, 1.8, 0.14, [x, 1.25, z]);
    k.box(M.wood, 2.5, 0.12, 0.14, [0, 2.1, 1.06]); k.box(M.wood, 2.5, 0.12, 0.14, [0, 2.1, -1.06]);
    k.box(M.wood, 0.1, 1.6, 0.1, [-0.5, 1.25, 1.07], [0, 0, 0.6]);
    k.roof(M.thatch, 2.4, 1.5, 2.1, [0, 2.12, 0], [0, Math.PI / 2, 0], 0.35);
    k.box(M.stone, 0.4, 1.3, 0.4, [0.7, 3.0, -0.4]);
    k.box(M.dark, 0.6, 1.0, 0.06, [-0.4, 0.95, 1.08]);
    k.box(M.window, 0.36, 0.36, 0.05, [0.55, 1.4, 1.08]);
  },
  saw(k) {
    for (const x of [-1.2, 1.2]) for (const z of [-1.1, 1.1]) k.box(M.wood, 0.16, 2.4, 0.16, [x, 1.2, z]);
    k.box(M.planks, 2.9, 0.1, 2.7, [0, 2.55, 0], [0.18, 0, 0]);
    k.box(M.planks, 2.4, 0.08, 1.2, [0, 0.8, -0.3]);
    for (let i = 0; i < 5; i++) k.cyl(M.wood, 0.17, 0.17, 2.2, [-0.9 + (i % 3) * 0.36 + (i > 2 ? 0.18 : 0), 0.17 + (i > 2 ? 0.3 : 0), 0.85], [0, 0, Math.PI / 2]);
    k.put(M.metalL, xf(new THREE.CylinderGeometry(0.45, 0.45, 0.03, 24), [0.6, 1.25, -0.3], [Math.PI / 2, 0, 0]));
    k.box(M.wood, 0.5, 0.5, 0.5, [-1.0, 0.25, -0.9]);
    k.cyl(M.wood, 0.25, 0.25, 0.4, [1.0, 0.2, -1.0]);
  },
  tower(k) {
    for (const x of [-0.7, 0.7]) for (const z of [-0.7, 0.7]) k.box(M.wood, 0.18, 4.6, 0.18, [x * 0.85, 2.3, z * 0.85], [z * 0.06, 0, -x * 0.06]);
    for (const y of [1.3, 2.9]) { k.box(M.wood, 1.4, 0.1, 0.1, [0, y, 0.62], [0, 0, 0.5]); k.box(M.wood, 1.4, 0.1, 0.1, [0, y, -0.62], [0, 0, -0.5]); k.box(M.wood, 0.1, 0.1, 1.4, [0.62, y, 0], [0.5, 0, 0]); k.box(M.wood, 0.1, 0.1, 1.4, [-0.62, y, 0], [-0.5, 0, 0]); }
    k.box(M.planks, 1.9, 0.14, 1.9, [0, 4.6, 0]);
    for (const [x, z, w, d] of [[0, 0.92, 1.9, 0.08], [0, -0.92, 1.9, 0.08], [0.92, 0, 0.08, 1.9], [-0.92, 0, 0.08, 1.9]]) k.box(M.planks, w, 0.7, d, [x, 5.0, z]);
    for (const x of [-0.85, 0.85]) for (const z of [-0.85, 0.85]) k.box(M.wood, 0.1, 1.3, 0.1, [x, 5.3, z]);
    k.cone(M.thatch, 1.5, 1.2, [0, 6.5, 0], 4);
  },
  ballista(k) {
    k.box(M.stone, 2.8, 0.9, 2.8, [0, 0.45, 0], [0, 0, 0], 0.05);
    k.cyl(M.wood, 0.9, 1.0, 0.25, [0, 1.0, 0], [0, 0, 0], 12);
  },
  ballistaTop(k) {
    k.box(M.wood, 0.35, 0.7, 0.35, [0, 0.35, 0]);
    k.box(M.wood, 0.3, 0.25, 2.2, [0, 0.8, 0.3]);
    for (const s of [-1, 1]) k.put(M.wood, xf(tubeGeo([[0, 0, 0], [s * 0.6, 0, -0.15], [s * 1.2, 0, -0.5]], t => 0.08 - 0.04 * t, { tub: 10, rad: 6, lump: 0.05 }), [0, 0.85, 1.1]));
    k.put(M.dark, xf(new THREE.CylinderGeometry(0.012, 0.012, 2.3, 4), [0, 0.85, 0.45], [0, 0, Math.PI / 2]));
    k.box(M.metalL, 0.06, 0.06, 1.4, [0, 0.98, 0.5]);
    k.put(M.metalL, xf(new THREE.ConeGeometry(0.07, 0.25, 6), [0, 0.98, 1.3], [Math.PI / 2, 0, 0]));
  },
  barracks(k) {
    k.box(M.stone, 3.9, 0.35, 3.6, [0, 0.17, 0], [0, 0, 0], 0.04);
    k.box(M.planks, 3.5, 2.2, 3.0, [0, 1.45, 0]);
    for (const x of [-1.75, 0, 1.75]) for (const z of [-1.5, 1.5]) k.box(M.wood, 0.2, 2.4, 0.2, [x, 1.45, z]);
    k.roof(M.tiles, 3.6, 1.6, 3.1, [0, 2.55, 0], [0, Math.PI / 2, 0], 0.35);
    k.box(M.dark, 1.2, 1.7, 0.08, [0, 1.15, 1.52]);
    for (const x of [-1.2, 1.2]) k.box(M.window, 0.4, 0.4, 0.05, [x, 1.7, 1.52]);
    k.cyl(M.wood, 0.04, 0.04, 3.4, [1.95, 1.7, 1.8]);
    k.box(M.cloth, 0.02, 1.1, 0.7, [1.95, 2.7, 2.18]);
    k.box(M.wood, 1.2, 0.08, 0.08, [-1.2, 0.9, 1.9]); for (let i = 0; i < 4; i++) k.cyl(M.metalL, 0.015, 0.015, 1.2, [-1.6 + i * 0.27, 1.0, 1.95], [0.25, 0, 0], 4);
  },
};
const MODEL_CACHE = {};
function modelFor(key) { if (!MODEL_CACHE[key]) { const k = Kit(); MODELS[key](k); MODEL_CACHE[key] = k; } return MODEL_CACHE[key].build(); }

// walls: one instanced mesh per type
const WALL_MAX = 2000;
const wallGeos = {
  wall: (() => { const L = []; let s = 1; for (const x of [-0.25, 0.25]) for (const z of [-0.25, 0.25]) L.push(xf(stakeGeo(1.55 + 0.25 * noise3(x * 7, z * 7, 1), 0.2, s++), [x, 0, z])); L.push(xf(new THREE.BoxGeometry(1.02, 0.1, 1.02), [0, 0.6, 0])); L.push(xf(new THREE.BoxGeometry(1.02, 0.1, 1.02), [0, 1.3, 0])); return merge(L); })(),
  swall: (() => merge([xf(roughBox(1.02, 1.6, 1.02, 0.04, 3, 3), [0, 0.8, 0]), xf(roughBox(0.45, 0.4, 0.45, 0.03, 2, 5), [-0.22, 1.8, -0.22]), xf(roughBox(0.45, 0.4, 0.45, 0.03, 2, 8), [0.24, 1.8, 0.23])]))(),
};
const wallMeshes = {};
for (const key of ['wall', 'swall']) {
  const im = new THREE.InstancedMesh(wallGeos[key], key === 'wall' ? M.bark : M.stone, WALL_MAX);
  im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(WALL_MAX * 3).fill(1), 3);
  im.castShadow = true; im.receiveShadow = true; im.count = 0; im.frustumCulled = false; scene.add(im); wallMeshes[key] = im;
}
let wallsDirty = true;
function wallsRebuild() {
  const cnt = { wall: 0, swall: 0 };
  for (const b of BLD) {
    if (!b.alive || !b.def.wall) continue; const im = wallMeshes[b.def.key], i = cnt[b.def.key]++;
    const prog = b.done ? 1 : b.prog, f = b.hp / b.def.hp;
    _dummy.position.set(b.x, -(1 - prog) * 1.6, b.z); _dummy.rotation.set(0, (b.cells[0] % 4) * Math.PI / 2, 0); _dummy.scale.set(1, 1, 1); _dummy.updateMatrix();
    im.setMatrixAt(i, _dummy.matrix);
    const dk = (0.45 + 0.55 * f) * (b.def.key === 'wall' ? 1.7 : 1.1); im.instanceColor.setXYZ(i, dk, dk * (0.9 + 0.1 * f), dk * (0.85 + 0.15 * f));
    b.wi = i;
  }
  for (const key in wallMeshes) { const im = wallMeshes[key]; im.count = cnt[key]; im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; }
  wallsDirty = false;
}

// ---------------------------------------------------------------- placement
function footprint(def, x, z) { // x,z = world center; returns top-left cell + cells
  const w = def.w, ix0 = Math.round(x + HALF - w / 2), iz0 = Math.round(z + HALF - w / 2), cells = [];
  for (let dz = 0; dz < w; dz++) for (let dx = 0; dx < w; dx++) cells.push(inMap(ix0 + dx, iz0 + dz) ? (iz0 + dz) * N + ix0 + dx : -1);
  return { ix0, iz0, cells, cx: ix0 - HALF + w / 2, cz: iz0 - HALF + w / 2 };
}
function canAfford(def, n = 1) { return G.gold >= def.gold * n && G.wood >= def.wood * n; }
// returns '' if ok, else a reason
function placeCheck(def, fp, ignoreCost = false) {
  for (const c of fp.cells) {
    if (c < 0) return '超出地图';
    if (gBlock[c] === 1) return '有树木';
    if (gBlock[c] === 2) return '被占用';
    if (def.key !== 'cc' && !terrData[c]) return '不在领地内';
  }
  // no zombies standing on it
  let blocked = false; zEach(fp.cx, fp.cz, def.w * 0.75 + 0.5, i => { if (Z.state[i] < 2 && Math.abs(Z.x[i] - fp.cx) < def.w / 2 + 0.3 && Math.abs(Z.z[i] - fp.cz) < def.w / 2 + 0.3) blocked = true; });
  if (blocked) return '有僵尸';
  if (!ignoreCost && !canAfford(def)) return '资源不足';
  return '';
}
function placeBuilding(key, x, z, instant = false) {
  const def = BDEF[key], fp = footprint(def, x, z);
  const b = { id: BLD.length, def, x: fp.cx, z: fp.cz, cells: fp.cells, hp: instant ? def.hp : Math.max(1, def.hp * 0.1), alive: true, done: instant, prog: instant ? 1 : 0, cd: 0, hitT: -99, group: null, top: null, fire: null, smokeT: 0, trees: [], woodRate: 0, queue: [], qt: 0, rally: null, aimYaw: 0 };
  BLD.push(b);
  for (const c of fp.cells) { gBlock[c] = 2; gBld[c] = b.id; }
  siteDirty = true;
  if (def.wall) wallsDirty = true;
  else {
    b.group = modelFor(key); b.group.position.set(b.x, instant ? 0 : -def.h, b.z); scene.add(b.group);
    if (key === 'ballista') { b.top = modelFor('ballistaTop'); b.top.position.y = 1.1; b.group.add(b.top); }
    if (key === 'cc') { addFlame(b.group, 1.2, 0.8, 2.6, 0.7); addFlame(b.group, -1.2, 0.8, 2.6, 0.7); }
    if (key === 'tower') addFlame(b.group, 0.75, 5.7, 0.75, 0.45, false);
  }
  if (!instant) { fxDust(b.x, b.z, def.wall ? 3 : 14, 1.2, def.wall ? 0.5 : 0.9); }
  else onBuildingDone(b);
  flowDirty = true;
  return b;
}
function onBuildingDone(b) {
  b.done = true; b.prog = 1; b.hp = Math.max(b.hp, b.def.hp * (b.hpAtDone ?? 1));
  if (b.group) b.group.position.y = 0;
  if (b.def.wall) wallsDirty = true;
  if (b.def.key === 'saw') sawClaim(b);
  if (b.def.terr) territoryUpdate();
  G.dirtyEco = true;
}
function sawPreview(x, z, ignore = -1) { // trees in range not claimed by another sawmill
  let n = 0; const ix = Math.floor(x + HALF), iz = Math.floor(z + HALF);
  for (let dz = -9; dz <= 9; dz++) for (let dx = -9; dx <= 9; dx++) {
    if (dx * dx + dz * dz > 81 || !inMap(ix + dx, iz + dz)) continue; const c = (iz + dz) * N + ix + dx;
    if (gBlock[c] === 1 && (gClaim[c] < 0 || gClaim[c] === ignore)) n++;
  }
  return n;
}
function sawClaim(b) {
  const ix = Math.floor(b.x + HALF), iz = Math.floor(b.z + HALF); b.trees = [];
  for (let dz = -9; dz <= 9; dz++) for (let dx = -9; dx <= 9; dx++) {
    if (dx * dx + dz * dz > 81 || !inMap(ix + dx, iz + dz)) continue; const c = (iz + dz) * N + ix + dx;
    if (gBlock[c] === 1 && gClaim[c] < 0 && b.trees.length < 32) { gClaim[c] = b.id; b.trees.push(c); }
  }
  b.woodRate = Math.min(8, Math.floor(b.trees.length / 4));
}
function territoryUpdate() {
  terrData.fill(0);
  for (const b of BLD) {
    if (!b.alive || !b.done || !b.def.terr) continue;
    const r = b.def.terr + b.def.w / 2, ix = Math.floor(b.x + HALF), iz = Math.floor(b.z + HALF), R2 = r * r;
    for (let dz = -Math.ceil(r); dz <= r; dz++) for (let dx = -Math.ceil(r); dx <= r; dx++) {
      if (dx * dx + dz * dz > R2 || !inMap(ix + dx, iz + dz)) continue; terrData[(iz + dz) * N + ix + dx] = 255;
    }
  }
  terrTex.needsUpdate = true;
}

// ---------------------------------------------------------------- damage / destruction
function bDamage(b, dmg) {
  if (!b.alive) return;
  b.hp -= dmg; b.hitT = G.time;
  if (b.def.wall) wallsDirty = true;
  if (R() < 0.35) { fxDust(b.x + (R() - 0.5) * b.def.w, b.z + (R() - 0.5) * b.def.w, 2, 1, 0.5); }
  if (dmg >= 40) { fxDebris(b.x, b.z, 2, 3, 0.1); Snd.thump(0.25); }
  if (b.def.wall && b.def.hp - b.hp > 0) flowDirtySoft = true; // wall cost depends on hp
  if (b.hp <= 0) bDestroy(b);
}
let flowDirtySoft = false;
function bDestroy(b, quiet = false) {
  if (!b.alive) return;
  b.alive = false; b.hp = 0;
  for (const c of b.cells) { gBlock[c] = 0; gBld[c] = -1; }
  siteDirty = true;
  for (const c of b.trees) if (gClaim[c] === b.id) gClaim[c] = -1;
  b.trees = [];
  if (b.group) { scene.remove(b.group); b.group.traverse(o => { if (o.isMesh && o.geometry) o.geometry.dispose(); }); }
  if (b.fire) b.fire = null;
  if (b.def.wall) wallsDirty = true;
  flowDirty = true;
  if (b.done && b.def.terr) territoryUpdate();
  G.dirtyEco = true;
  if (sel.b === b) selectNone();
  if (quiet) return;
  const big = b.def.w >= 3;
  fxDebris(b.x, b.z, big ? 22 : 6, big ? 7 : 4, big ? 0.25 : 0.12); fxDust(b.x, b.z, big ? 40 : 10, big ? 3 : 1.8, big ? 1.6 : 0.8, 2.2);
  if (big) { fxShock(b.x, b.z, b.def.w * 2.2, false); fxFlash(b.x, 2, b.z, 40); }
  Snd.crash(); if (inView(b.x, 1, b.z, 4)) camShake(big ? 0.35 : 0.1);
  if (b.def.key === 'house') {
    for (let k = 0; k < 4; k++) zSpawn(0, b.x + (R() - 0.5) * 2.4, b.z + (R() - 0.5) * 2.4, true);
    G.infected += 4; msg(`民居被攻破，涌出 4 只行尸！`, 'warn');
  } else if (b.def.key === 'cc') { gameOver(false); }
  else if (!b.def.wall) msg(`${b.def.name}被摧毁`, 'warn');
}

// ---------------------------------------------------------------- per-frame update
const _tgtV = new V3();
function bUpdate(dt) {
  for (const b of BLD) {
    if (!b.alive) continue;
    const def = b.def;
    if (!b.done) {
      b.prog = Math.min(1, b.prog + dt / def.bt); b.hp = Math.min(def.hp, b.hp + def.hp * 0.9 * dt / def.bt);
      if (b.group) b.group.position.y = -def.h * (1 - b.prog) * 0.85;
      if (def.wall) wallsDirty = true;
      if (!def.wall && R() < dt * 6) fxDust(b.x + (R() - 0.5) * def.w, b.z + (R() - 0.5) * def.w, 1, 0.6, 0.6);
      if (b.prog >= 1) { b.hpAtDone = b.hp / def.hp; onBuildingDone(b); }
      continue;
    }
    // weapons
    if (def.range) {
      b.cd -= dt;
      if (b.cd <= 0) {
        const zi = zNearest(b.x, b.z, def.range);
        if (zi >= 0) {
          b.cd = def.rate;
          if (def.key === 'tower') fireProj(b.x, 5.4, b.z, zi, def.dmg, { spd: 40 });
          else { b.aimYaw = Math.atan2(Z.x[zi] - b.x, Z.z[zi] - b.z); fireProj(b.x + Math.sin(b.aimYaw) * 1.3, 2.1, b.z + Math.cos(b.aimYaw) * 1.3, zi, def.dmg, { spd: 30, splash: def.splash, scale: 2.4, arc: 1.2 }); b.recoil = 1; }
        } else b.cd = 0.15;
      }
      if (b.top) { b.top.rotation.y += angDiff(b.top.rotation.y, b.aimYaw) * Math.min(1, dt * 6); b.recoil = Math.max(0, (b.recoil || 0) - dt * 3); b.top.position.z = 0; b.top.position.y = 1.1 - 0.05 * b.recoil; }
    }
    // smoke and fire when damaged
    const f = b.hp / def.hp;
    if (!def.wall && f < 0.6) {
      b.smokeT -= dt; if (b.smokeT <= 0) { b.smokeT = 0.12 + f * 0.4; emit(FX.smoke, b.x + (R() - 0.5) * def.w * 0.6, def.h * 0.6, b.z + (R() - 0.5) * def.w * 0.6, (R() - 0.5) * 0.3, 1.2 + R(), (R() - 0.5) * 0.3, 3 + R() * 2, 1.2 + R()); }
      if (f < 0.3 && !b.fire) b.fire = addFlame(b.group, (R() - 0.5) * def.w * 0.4, def.h * 0.45, (R() - 0.5) * def.w * 0.4, 0.9 + def.w * 0.15);
    }
  }
  if (flowDirtySoft) { flowSoftT = (flowSoftT || 0) + dt; if (flowSoftT > 2) { flowSoftT = 0; flowDirtySoft = false; flowDirty = true; } }
  if (wallsDirty) wallsRebuild();
  if (siteDirty) { siteDirty = false; siteUpdate(BLD); }
}
let siteDirty = true;
let flowSoftT = 0;
function bRenderBars() {
  for (const b of BLD) {
    if (!b.alive) continue;
    if ((b.hp < b.def.hp && (G.time - b.hitT < 5 || !b.done)) || sel.b === b) hpPush(b.x, b.def.h + 0.6, b.z, Math.min(3, 0.8 + b.def.w * 0.45), b.hp / b.def.hp);
  }
}
// wall cells along a 4-connected line from a to b (cells)
function wallLine(ax, az, bx, bz) {
  const out = [[ax, az]], dx = Math.abs(bx - ax), dz = Math.abs(bz - az), sx = Math.sign(bx - ax), sz = Math.sign(bz - az);
  let x = ax, z = az, ix = 0, iz = 0;
  while ((ix < dx || iz < dz) && out.length < 200) {
    if (iz >= dz || (ix < dx && (0.5 + ix) / dx < (0.5 + iz) / dz)) { x += sx; ix++; } else { z += sz; iz++; }
    out.push([x, z]);
  }
  return out;
}
