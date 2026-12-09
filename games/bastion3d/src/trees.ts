// Forest and rocks per map: instanced fir / dead trees with swaying alpha-card foliage, a distant pine ring, rocks.
import { hypot, rng } from '@wc3dev/core';
import { blobGeo, lumpy } from '@wc3dev/procgeo';
import {
  type Baked,
  type CellLevel,
  type CellPart,
  InstanceCells,
  opaque,
  SHADOW_LAYER,
  showInstances,
  yawMatrix,
} from '@wc3dev/render';
import {
  clamp,
  fwidth,
  log2,
  max,
  mix,
  positionGeometry,
  positionLocal,
  positionWorld,
  smoothstep,
  texture,
  uv,
  vec3,
  vec4,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import { TX } from './bake.ts';
import { viewFrustum } from './camera.ts';
import { FOREST_CELLS, ROCKS, WIND } from './data/terrain.ts';
import { SNOW_LOOK } from './data/weather.ts';
import { fogLight } from './fog-tex.ts';
import { footprintReset } from './footprint-view.ts';
import { farRing, type TreeAt } from './forest-ring.ts';
import { CAMP, CELL, cellIdx, gBlock, HALF, MAP, type Tree, trees } from './grid.ts';
import { groundH } from './ground.ts';
import { groundY } from './heights.ts';
import { M } from './materials.ts';
import { pineDrawn, pineStanding } from './pine-scale.ts';
import { camera, detail, scene, stage } from './render.ts';
import { rubbleViewReset } from './rubble-view.ts';
import { splatAt } from './splat.ts';
import { createFall, fallReset, fallStep, standing } from './tree-fall.ts';
import { fireViewReset } from './tree-fire-view.ts';
import { deadTreeGeo, pineGeos } from './tree-geo.ts';
import { regrowing } from './tree-regrow.ts';
import { regrowViewReset, regrowViewStep } from './tree-regrow-view.ts';
import { GU } from './uniforms.ts';
import { windSway } from './wind.ts';

/** Branches sway above WIND.treeFrom m (after instancing, so the phase also varies over the tree). */
const sway = (): THREE.Node<'vec3'> => {
  const p = positionLocal;
  const h = max(positionGeometry.y.sub(WIND.treeFrom), 0);
  return p.add(windSway(p.x, p.z, h, WIND.tree));
};

/** Leaf colour: darkens toward the stem, adds snow frost on outer branch tips and applies fog of war. */
function leafColor(rgb: THREE.Node<'vec3'>, u: THREE.Node<'float'>): THREE.Node<'vec3'> {
  const leaf = rgb.mul(rgb).mul(mix(0.5, 1.2, smoothstep(0, 0.9, u)));
  const frost = GU.uSnow.mul(SNOW_LOOK.trees).mul(smoothstep(0.2, 0.8, u));
  return mix(leaf, vec3(...SNOW_LOOK.frost), frost).mul(fogLight(positionWorld.xz));
}
const leafEmissive = (rgb: THREE.Node<'vec3'>, u: THREE.Node<'float'>): THREE.Node<'vec3'> =>
  rgb.mul(vec3(0.16, 0.24, 0.16)).mul(smoothstep(0.3, 1, u));

/** Alpha-tested branch cards; alpha sharpened by its screen derivative (crisp at any distance with coverage AA). */
function foliageMat(T: Baked): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, roughness: 0.82, alphaTest: 0.5 });
  m.alphaToCoverage = true;
  const tc = texture(T.alb, uv());
  const u = uv().x;
  const mipK = max(0, log2(max(fwidth(u), fwidth(uv().y)).mul(512)));
  const A = tc.a
    .mul(mipK.mul(0.3).add(1))
    .sub(0.42)
    .div(max(fwidth(tc.a), 0.0001))
    .add(0.5);
  const rgb = leafColor(tc.rgb, u);
  m.colorNode = vec4(rgb, clamp(A, 0, 1));
  m.emissiveNode = leafEmissive(rgb, u);
  m.positionNode = sway();
  return m;
}

/** Foliage beyond FOREST_CELLS.farthestAt: plain alpha test, no sway or sharpening (a few pixels per card). */
function leanFoliageMat(T: Baked): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, roughness: 0.82, alphaTest: 0.5 });
  const tc = texture(T.alb, uv());
  const u = uv().x;
  const rgb = leafColor(tc.rgb, u);
  m.colorNode = vec4(rgb, tc.a);
  m.emissiveNode = leafEmissive(rgb, u);
  return m;
}

/** Fog-lit clone of a shared triplanar material (M.bark / M.rock stay plain for walls and debris). */
function fogged(src: THREE.MeshStandardNodeMaterial): THREE.MeshStandardNodeMaterial {
  const m = src.clone();
  m.colorNode = opaque((src.colorNode as THREE.Node<'vec4'>).rgb.mul(fogLight(positionWorld.xz)));
  return m;
}
const barkFog = fogged(M.bark);
const rockFog = fogged(M.rock);

const _dummy = new THREE.Object3D();
const matrixOf = (t: TreeAt): THREE.Matrix4 => {
  const m = new THREE.Matrix4();
  yawMatrix(m.elements, 0, t.x, groundH(t.x, t.z), t.z, t.rot, t.s);
  return m;
};
const tintOf = (t: TreeAt): THREE.Color => {
  const v = 0.8 + 0.4 * ((t.rot * 7.31) % 1);
  return new THREE.Color(v * (0.9 + 0.25 * ((t.rot * 3.7) % 1)), v, v * 0.9);
};

interface ForestSet {
  /** Detailed part near the eye; omitted: the far part everywhere. */
  near?: CellPart;
  /** Coarse part beyond FOREST_CELLS.farAt; null: nothing (trunks hidden under the canopy at that range). */
  far: CellPart | null;
  /** Flat proxy beyond FOREST_CELLS.farthestAt. */
  farthest?: CellPart;
  /** Per-instance tint colours (foliage). */
  tint?: THREE.Color[];
  size?: number;
}

/** Cells drawn by the main camera only (no shadow casting) and shadow-only casters (moon shadow pass only). */
const mainCells: InstanceCells[] = [];
const shadowOnly: InstanceCells[] = [];
function add(c: InstanceCells, list = mainCells): InstanceCells {
  scene.add(c.group);
  list.push(c);
  return c;
}
/** Visible cells: near / far LOD by distance; they cast no shadows themselves. */
function visibleCells(m: THREE.Matrix4[], f: ForestSet): InstanceCells {
  const far: CellLevel = {
    parts: f.far ? [f.far] : [],
    until: f.farthest ? FOREST_CELLS.farthestAt : Number.POSITIVE_INFINITY,
  };
  const tail = f.farthest ? [far, { parts: [f.farthest], until: Number.POSITIVE_INFINITY }] : [far];
  const levels = f.near ? [{ parts: [f.near], until: FOREST_CELLS.farAt }, ...tail] : tail;
  return add(new InstanceCells(levels, m, f.tint ?? null, { size: f.size ?? FOREST_CELLS.cell, receiveShadow: true }));
}
/** Shadow-only casters: coarse parts on SHADOW_LAYER, on their own grid of `size` m cells; `distant` parts beyond
 *  FOREST_CELLS.farAt (scaled by the detail level's lod, like the visible trees). */
function shadowCells(m: THREE.Matrix4[], parts: CellPart[], distant: CellPart[], size: number): InstanceCells {
  const levels = [
    { parts, until: FOREST_CELLS.farAt, castShadow: true },
    { parts: distant, until: FOREST_CELLS.shadowFarAt, castShadow: true },
    { parts: [], until: Number.POSITIVE_INFINITY },
  ];
  return add(new InstanceCells(levels, m, null, { size, layer: SHADOW_LAYER }), shadowOnly);
}

/** Pine variants near the eye, each drawn for every other pine; the last one's coarse geometry draws every pine
 *  far away and casts every pine's shadow (one set of cells each), scaled to the height of the variant it stands
 *  in for. */
const PINE_VARIANTS = [
  { seed: 11, whorls: 9 },
  { seed: 23, whorls: 8 },
] as const;
/** The distant ring's pine: a shape of its own so the horizon does not repeat the map's pines. */
const RING_PINE = { seed: 37, whorls: 7 } as const;

// shapes and materials shared by every map's forest (built once)
const LAST = PINE_VARIANTS[PINE_VARIANTS.length - 1];
const far = pineGeos(LAST.seed, LAST.whorls, 1);
const distant = pineGeos(LAST.seed, LAST.whorls, 2);
const detailed = PINE_VARIANTS.map((v) => pineGeos(v.seed, v.whorls));
/** Each detailed variant's height over the coarse one's: instances are scaled for the coarse geometry. */
const pineK = detailed.map((g) => g.H / far.H);
for (const g of detailed) for (const geo of [g.fol, g.trunk]) geo.scale(far.H / g.H, far.H / g.H, far.H / g.H);
const DEAD = [deadTreeGeo(), deadTreeGeo(1), deadTreeGeo(2)];
const ringPine = pineGeos(RING_PINE.seed, RING_PINE.whorls, 1);
const folMat = foliageMat(TX.needles);
const leanMat = leanFoliageMat(TX.needles);
createFall([
  ...detailed.map((g) => [
    { geo: g.fol, mat: folMat, tinted: true },
    { geo: g.trunk, mat: barkFog, tinted: false },
  ]),
  [{ geo: DEAD[0], mat: barkFog, tinted: false }],
]);

function pineForest(list: readonly Tree[], fol: THREE.Material): void {
  const d = pineDrawn(list, pineK);
  const { variants } = d;
  const m = list.map((t, j) => matrixOf({ ...t, s: pineStanding(d, j).s }));
  const near = (part: 'fol' | 'trunk', mat: THREE.Material): CellPart[] =>
    detailed.map((g, variant) => ({ geo: g[part], mat, variant }));
  const opts = { size: FOREST_CELLS.cell, receiveShadow: true, variants };
  const fols = [
    { parts: near('fol', fol), until: FOREST_CELLS.farAt },
    { parts: [{ geo: far.fol, mat: fol }], until: FOREST_CELLS.farthestAt },
    { parts: [{ geo: distant.fol, mat: leanMat }], until: Number.POSITIVE_INFINITY },
  ];
  const tints = list.map(tintOf);
  const cells = [add(new InstanceCells(fols, m, tints, opts))];
  // trunks are hidden under the canopy beyond FOREST_CELLS.farAt
  const trunks = [
    { parts: near('trunk', barkFog), until: FOREST_CELLS.farAt },
    { parts: [], until: Number.POSITIVE_INFINITY },
  ];
  cells.push(add(new InstanceCells(trunks, m, null, opts)));
  cells.push(shadowCells(m, [{ geo: far.fol, mat: fol }], [{ geo: distant.fol, mat: fol }], FOREST_CELLS.shadowCell));
  for (let id = 0; id < list.length; id++) {
    const t = list[id];
    standing.set(t.c, { cells, id, x: t.x, z: t.z, ...pineStanding(d, id), rot: t.rot, tint: tints[id] });
  }
}

function forest(): void {
  // stumps and saplings keep their instance (hidden or small) for the tree to come back into
  const stumped = regrowing().map((e): Tree => ({ x: e.x, z: e.z, c: e.c, dead: false, s: e.s, rot: e.rot }));
  pineForest([...trees.filter((t) => !t.dead), ...stumped], folMat);
  const deadList = trees.filter((t) => t.dead);
  const dead = deadList.map(matrixOf);
  const visible = {
    near: { geo: DEAD[0], mat: barkFog },
    far: { geo: DEAD[1], mat: barkFog },
    farthest: { geo: DEAD[2], mat: barkFog },
  };
  const deadCells = [visibleCells(dead, visible)];
  // shadow casters keep the plain material
  deadCells.push(
    shadowCells(dead, [{ geo: DEAD[1], mat: M.bark }], [{ geo: DEAD[2], mat: M.bark }], FOREST_CELLS.deadShadowCell),
  );
  const deadKind = PINE_VARIANTS.length;
  for (let id = 0; id < deadList.length; id++) {
    const t = deadList[id];
    standing.set(t.c, { cells: deadCells, id, x: t.x, z: t.z, kind: deadKind, s: t.s, rot: t.rot, tint: null });
  }
  // outside the map: always coarse foliage only, no shadows
  const ring = farRing();
  const rm = ring.map(matrixOf);
  const size = FOREST_CELLS.ringCell;
  visibleCells(rm, { far: { geo: ringPine.fol, mat: folMat }, tint: ring.map(tintOf), size });
}

const rockShape = lumpy(1, 0.6, 0.9, 0.35, 1.3, 3);
const rockMesh = new THREE.InstancedMesh(blobGeo(rockShape, 12, 8), rockFog, ROCKS.max);
rockMesh.receiveShadow = true;
scene.add(rockMesh);
/** Shadow-only copy on SHADOW_LAYER: a coarser blob (the outline is what counts) sharing the matrices. */
const rockProxy = new THREE.InstancedMesh(blobGeo(rockShape, 7, 5), M.rock, ROCKS.max);
rockProxy.instanceMatrix = rockMesh.instanceMatrix;
rockProxy.castShadow = true;
rockProxy.layers.set(SHADOW_LAYER);
scene.add(rockProxy);
/** Decorative rocks off the roads. */
function rocks(): void {
  const r = rng(MAP.seed + 5);
  const im = rockMesh;
  const span = 2 * (HALF - ROCKS.edge);
  let n = 0;
  for (let i = 0; i < ROCKS.tries && n < ROCKS.max; i++) {
    const x = (r() - 0.5) * span;
    const z = (r() - 0.5) * span;
    const near = hypot(x - CAMP.x, z - CAMP.z) < ROCKS.campR;
    if (near || splatAt(x, z, 2) > ROCKS.road || gBlock[cellIdx(x, z)] !== CELL.free) continue;
    const s = ROCKS.minSize + r() * r() * ROCKS.sizeRange;
    _dummy.position.set(x, groundY(x, z) - s * ROCKS.sink, z);
    _dummy.rotation.set(r(), r() * 6, r());
    _dummy.scale.setScalar(s);
    _dummy.updateMatrix();
    im.setMatrixAt(n++, _dummy.matrix);
  }
  showInstances(im, n);
  im.computeBoundingSphere();
  showInstances(rockProxy, n);
  rockProxy.computeBoundingSphere();
}

/** Plants the forest, the distant ring and the rocks of the map on the grid (after genMap and the splat bake). */
export function forestBuild(): void {
  for (const c of [...mainCells, ...shadowOnly]) c.dispose();
  mainCells.length = 0;
  shadowOnly.length = 0;
  fallReset();
  fireViewReset();
  rubbleViewReset();
  footprintReset();
  forest();
  regrowViewReset();
  rocks();
}

/** Per frame, after the camera and the shadow box moved: each forest cell picks its LOD from the camera distance
 *  and is hidden when its box is outside the only pass that draws it. */
export function treesView(gdt: number): void {
  fallStep(gdt);
  regrowViewStep(gdt);
  for (const c of mainCells) c.update(camera.position, detail.lod, viewFrustum);
  const sf = stage.shadowFrustum();
  for (const c of shadowOnly) c.update(camera.position, detail.lod, sf);
}
