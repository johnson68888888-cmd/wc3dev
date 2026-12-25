// Forest per map: instanced Hunyuan firs (fir-glb.ts) / dead trees, alpha-card pines far away and in the distant ring.
import {
  type Baked,
  type CellLevel,
  type CellPart,
  casterFrustum,
  InstanceCells,
  SHADOW_LAYER,
  yawMatrix,
} from '@wc3dev/render';
import { clamp, fwidth, log2, max, mix, positionWorld, smoothstep, texture, uv, vec3, vec4 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { FOREST } from '../data/map.ts';
import { FOREST_CELLS } from '../data/terrain.ts';
import { SNOW_LOOK } from '../data/weather.ts';
import { fireViewReset } from '../fire/tree-fire-view.ts';
import { TX } from '../render/bake.ts';
import { IN_VIEW, viewFrustum } from '../render/camera.ts';
import { M } from '../render/materials.ts';
import { MatteMaterial } from '../render/matte-mat.ts';
import { camera, detail, moon, scene, stage } from '../render/render.ts';
import { GU } from '../render/uniforms.ts';
import { footprintReset } from '../units/footprint-view.ts';
import { dressCells } from '../world/dress-view.ts';
import { foggedMat, fogLight } from '../world/fog-tex.ts';
import { type Tree, trees } from '../world/grid.ts';
import { groundH } from '../world/ground.ts';
import { RELIEF_SPAN } from '../world/heights.ts';
import { rocksBuild } from '../world/rocks-view.ts';
import { firFar, firNear, firSkin, sway } from './fir-glb.ts';
import { farRing, type TreeAt } from './forest-ring.ts';
import { createFall, fallReset, fallStep, standing } from './tree-fall.ts';
import { deadTreeGeo, pineGeos } from './tree-geo.ts';
import { regrowing } from './tree-regrow.ts';
import { regrowViewReset, regrowViewStep } from './tree-regrow-view.ts';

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
  const m = new MatteMaterial({ side: THREE.DoubleSide, roughness: 0.82, alphaTest: 0.5 });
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

const barkFog = foggedMat(M.bark);

const matrixOf = (t: TreeAt): THREE.Matrix4 => {
  const m = new THREE.Matrix4();
  yawMatrix(m.elements, 0, t.x, groundH(t.x, t.z), t.z, t.rot, t.s);
  return m;
};
const tintOf = (t: TreeAt): THREE.Color => {
  const warm = 0.5 + 0.25 * Math.sin(t.x * 0.19 - t.z * 0.29) + 0.25 * Math.cos(t.x * 0.31 + t.z * 0.09);
  const v = 0.76 + 0.38 * ((t.rot * 7.31) % 1) + 0.28 * (1 - t.s);
  return new THREE.Color(v * (0.72 + warm * 0.73), v, v * (1.21 - warm * 0.58));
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
  const grid = f.size ? { size: f.size } : { size: FOREST_CELLS.cell, farSize: FOREST_CELLS.farCell };
  return add(new InstanceCells(levels, m, f.tint ?? null, { ...grid, receiveShadow: true }));
}
/** Shadow-only casters: coarse parts on SHADOW_LAYER, on their own grid of `size` m cells; `distant` parts beyond
 *  FOREST_CELLS.farAt (scaled by the detail level's lod, like the visible trees), picked per `levelSize` m square. */
function shadowCells(
  m: THREE.Matrix4[],
  parts: CellPart[],
  distant: CellPart[],
  { size, levelSize }: { size: number; levelSize: number },
): InstanceCells {
  const levels = [
    { parts, until: FOREST_CELLS.farAt, castShadow: true },
    { parts: distant, until: FOREST_CELLS.shadowFarAt, castShadow: true },
    { parts: [], until: Number.POSITIVE_INFINITY },
  ];
  return add(new InstanceCells(levels, m, null, { size, levelSize, layer: SHADOW_LAYER }), shadowOnly);
}

const PINE_SHADOWS = { size: FOREST_CELLS.shadowCell, levelSize: FOREST_CELLS.shadowLevel };
const DEAD_SHADOWS = { size: FOREST_CELLS.deadShadowCell, levelSize: FOREST_CELLS.deadShadowLevel };

/** The procedural pine drawn beyond FOREST_CELLS.farthestAt and as every pine's shadow; the Hunyuan fir (fir-glb.ts)
 *  is baked to its height and drawn nearer. */
const PINE = { seed: 23, whorls: 8 } as const;
/** The distant ring's pine: a shape of its own so the horizon does not repeat the map's pines. */
const RING_PINE = { seed: 37, whorls: 7 } as const;

// shapes and materials shared by every map's forest (built once)
const far = pineGeos(PINE.seed, PINE.whorls, 1);
const distant = pineGeos(PINE.seed, PINE.whorls, 2);
const DEAD = [deadTreeGeo(), deadTreeGeo(1), deadTreeGeo(2)];
const ringPine = pineGeos(RING_PINE.seed, RING_PINE.whorls, 1);
const folMat = foliageMat(TX.needles);
/** Pine height: the fir GLB is baked to it (fir-glb.ts loadFir) so one instance matrix fits both. */
export const PINE_H = far.H;
createFall([[{ geo: firNear, mat: firSkin, tinted: true }], [{ geo: DEAD[0], mat: barkFog, tinted: false }]]);

function pineForest(list: readonly Tree[], fol: THREE.Material): void {
  const m = list.map(matrixOf);
  const opts = { size: FOREST_CELLS.cell, farSize: FOREST_CELLS.farCell, receiveShadow: true };
  const fols = [
    { parts: [{ geo: firNear, mat: firSkin }], until: FOREST_CELLS.farAt },
    { parts: [{ geo: firFar, mat: firSkin }], until: FOREST_CELLS.farthestAt },
    { parts: [{ geo: distant.fol, mat: fol }], until: Number.POSITIVE_INFINITY },
  ];
  const tints = list.map(tintOf);
  const cells = [add(new InstanceCells(fols, m, tints, opts))];
  cells.push(shadowCells(m, [{ geo: far.fol, mat: fol }], [{ geo: distant.fol, mat: fol }], PINE_SHADOWS));
  for (let id = 0; id < list.length; id++) {
    const t = list[id];
    standing.set(t.c, { cells, id, x: t.x, z: t.z, kind: 0, s: t.s, rot: t.rot, tint: tints[id] });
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
  deadCells.push(shadowCells(dead, [{ geo: DEAD[1], mat: M.bark }], [{ geo: DEAD[2], mat: M.bark }], DEAD_SHADOWS));
  const deadKind = 1;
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

/** Plants the forest, the distant ring and the rocks of the map on the grid (after genMap and the splat bake). */
export function forestBuild(): void {
  for (const c of [...mainCells, ...shadowOnly]) c.dispose();
  mainCells.length = 0;
  shadowOnly.length = 0;
  fallReset();
  fireViewReset();
  footprintReset();
  forest();
  regrowViewReset();
  rocksBuild();
  const dress = dressCells();
  for (const c of dress.seen) add(c);
  for (const c of dress.cast) add(c, shadowOnly);
}

function topOf(g: THREE.BufferGeometry): number {
  g.computeBoundingBox();
  return g.boundingBox?.max.y ?? 0;
}
const crownHeights = [PINE_H, topOf(DEAD[0])];
/** Height of the tallest tree that can stand on a map, m. */
const treeTop = Math.max(...crownHeights) * (FOREST.minScale + FOREST.scaleRange);
/** Crown above the terrain at this tree's actual scale. */
export function crownHeight(cell: number): number {
  const tree = standing.get(cell);
  return tree ? crownHeights[tree.kind] * tree.s : treeTop;
}
const castersInView = new THREE.Frustum();
/** Only trees in the shadow box whose shadow can reach the view. */
const CASTERS = [moon.shadow.getFrustum(), castersInView];
/** Per frame, after the camera and the shadow box moved: each forest cell picks its LOD from the camera distance
 *  and is hidden when its box is outside the only pass that draws it. */
export function treesView(gdt: number): void {
  fallStep(gdt);
  regrowViewStep(gdt);
  for (const c of mainCells) c.update(camera.position, detail.lod, IN_VIEW, detail.ultra ? 1 : undefined);
  stage.shadowFrustum();
  casterFrustum(viewFrustum, stage.moonDir, RELIEF_SPAN.hi - RELIEF_SPAN.lo + treeTop, castersInView);
  for (const c of shadowOnly) c.update(camera.position, detail.lod, CASTERS);
}
