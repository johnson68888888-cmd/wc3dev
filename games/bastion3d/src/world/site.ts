// Per-cell ground textures: site map (trampled ground, contact AO, forest floor) and territory, updated on the CPU.
import { clamp } from '@wc3dev/core';
import * as THREE from 'three/webgpu';
import type { Building } from '../buildings/buildings.ts';
import type { BuildingDef } from '../data/buildings.ts';
import { MAP_SIZES } from '../data/map.ts';
import { SITE } from '../data/terrain.ts';
import { GU } from '../render/uniforms.ts';
import { HUMAN, terrBit } from '../sim/faction.ts';
import type { BuildingId } from '../sim/ids.ts';
import { CELL, gBlock, HALF, N, NN, terrData } from './grid.ts';

/** Texels per texture edge: the largest map's cells; a smaller map uses the top-left N × N texels. */
const TEX_N = Math.max(...Object.values(MAP_SIZES));
const TEX_NN = TEX_N * TEX_N;

function dataTex(data: Uint8Array, format: THREE.PixelFormat): THREE.DataTexture {
  const t = new THREE.DataTexture(data, TEX_N, TEX_N, format, THREE.UnsignedByteType);
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

const siteData = new Uint8Array(TEX_NN * 4);
const terrPix = new Uint8Array(TEX_NN);
/** Texture coordinate of world `xz` in the per-cell textures below (one texel per grid cell). */
export const mapUV = (xz: THREE.Node<'vec2'>): THREE.Node<'vec2'> => xz.add(GU.uMapHalf).div(TEX_N);

/** r trampled ground around buildings, g contact AO (buildings + trees), b forest floor; sample at mapUV. */
export const siteTex = dataTex(siteData, THREE.RGBAFormat);
/** Territory (1 texel per cell, R8); refresh with terrUpdate. */
export const terrTex = dataTex(terrPix, THREE.RedFormat);

/** Cell rect [x0, x1) × [z0, z1) of the map. */
interface Rect {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
}
const fullRect = (): Rect => ({ x0: 0, z0: 0, x1: N, z1: N });
const grown = (r: Rect, g: number): Rect => ({
  x0: Math.max(0, r.x0 - g),
  z0: Math.max(0, r.z0 - g),
  x1: Math.min(N, r.x1 + g),
  z1: Math.min(N, r.z1 + g),
});

// scratch, sized for the largest map; the map's cells use stride N
const _sB = new Float32Array(TEX_NN);
const trampSrc = new Float32Array(TEX_NN);
const contactSrc = new Float32Array(TEX_NN);
const forestSrc = new Float32Array(TEX_NN);
const tramp = new Float32Array(TEX_NN);
const contact = new Float32Array(TEX_NN);
const forest = new Float32Array(TEX_NN);

/** Cells written by the last siteMap / siteUpdate blur (one source layer's output rect). */
export const siteStats = { cells: 0 };

/** Separable box blur of `src` into `dst`, radius r cells, edges clamped, over the output rect `o` only. */
function blurRect(src: Float32Array, dst: Float32Array, r: number, o: Rect): void {
  const zA = Math.max(0, o.z0 - r);
  const zB = Math.min(N, o.z1 + r);
  const k = 2 * r + 1;
  for (let z = zA; z < zB; z++)
    for (let x = o.x0; x < o.x1; x++) {
      let acc = 0;
      for (let d = -r; d <= r; d++) acc += src[z * N + clamp(x + d, 0, N - 1)];
      _sB[z * N + x] = acc / k;
    }
  for (let z = o.z0; z < o.z1; z++)
    for (let x = o.x0; x < o.x1; x++) {
      let acc = 0;
      for (let d = -r; d <= r; d++) acc += _sB[clamp(z + d, 0, N - 1) * N + x];
      dst[z * N + x] = acc / k;
    }
}

/** Footprint rect of `b` and its trampled ring (walls have none). */
function ringRect(b: Pick<Building, 'x' | 'z' | 'def'>): Rect {
  const r = b.def.wall ? 0 : SITE.ring;
  const w = b.def.w;
  const d = b.def.depth ?? w;
  const x0 = Math.floor(b.x + HALF - w / 2) - r;
  const z0 = Math.floor(b.z + HALF - d / 2) - r;
  return { x0, z0, x1: x0 + w + 2 * r, z1: z0 + d + 2 * r };
}

/** Stamps building cells at 1 and a ring around non-wall buildings at SITE.ringWear into `trampSrc`, inside `o`. */
function stamp(b: Building, o: Rect): void {
  const r = b.def.wall ? 0 : SITE.ring;
  const w = b.def.w;
  const d = b.def.depth ?? w;
  const ix0 = Math.floor(b.x + HALF - w / 2);
  const iz0 = Math.floor(b.z + HALF - d / 2);
  for (let z = Math.max(o.z0, iz0 - r); z < Math.min(o.z1, iz0 + d + r); z++)
    for (let x = Math.max(o.x0, ix0 - r); x < Math.min(o.x1, ix0 + w + r); x++) {
      const v = x >= ix0 && z >= iz0 && x < ix0 + w && z < iz0 + d ? 1 : SITE.ringWear;
      trampSrc[z * N + x] = Math.max(trampSrc[z * N + x], v);
    }
}

/** Forest floor of the map on the grid (trees never change during a game); after a new map, before siteUpdate. */
export function siteMap(): void {
  siteData.fill(0);
  terrPix.fill(0);
  for (let c = 0; c < NN; c++) forestSrc[c] = gBlock[c] === CELL.tree ? 1 : 0;
  blurRect(forestSrc, forest, SITE.blur.forest, fullRect());
  seen.clear();
  fresh = true;
  terrUpdate();
}

/** The buildings as last stamped (by id); `fresh` after siteMap makes the next siteUpdate a full pass. */
interface Stamped {
  x: number;
  z: number;
  alive: boolean;
  def: BuildingDef;
}
const seen = new Map<BuildingId, Stamped>();
const seenIds = new Set<BuildingId>();
let fresh = true;

const union = (a: Rect | null, r: Rect): Rect =>
  a ? { x0: Math.min(a.x0, r.x0), z0: Math.min(a.z0, r.z0), x1: Math.max(a.x1, r.x1), z1: Math.max(a.z1, r.z1) } : r;
const same = (o: Stamped, b: Building): boolean => o.alive === b.alive && o.x === b.x && o.z === b.z && o.def === b.def;

/** Bounding rect of the buildings that differ from `seen` (old and new rings), null when none; refreshes `seen`. */
function dirtyRect(blds: readonly Building[]): Rect | null {
  let d: Rect | null = null;
  seenIds.clear();
  for (const b of blds) {
    seenIds.add(b.id);
    const o = seen.get(b.id);
    if (o && same(o, b)) continue;
    if (o?.alive) d = union(d, ringRect(o));
    if (b.alive) d = union(d, ringRect(b));
    seen.set(b.id, { x: b.x, z: b.z, alive: b.alive, def: b.def });
  }
  for (const [id, o] of seen) {
    if (seenIds.has(id)) continue;
    if (o.alive) d = union(d, ringRect(o));
    seen.delete(id);
  }
  return d;
}

/** Recomputes tramp / contact and the siteData texels from `blds` and gBlock: only the changed buildings' rect once
 *  a previous call stamped the others, the whole map after siteMap. */
export function siteUpdate(blds: readonly Building[] = []): void {
  const d = fresh ? fullRect() : dirtyRect(blds);
  if (fresh) dirtyRect(blds);
  fresh = false;
  if (!d) return;
  const src = grown(d, 0);
  for (let z = src.z0; z < src.z1; z++) trampSrc.fill(0, z * N + src.x0, z * N + src.x1);
  for (const b of blds) if (b.alive) stamp(b, src);
  for (let z = src.z0; z < src.z1; z++)
    for (let x = src.x0; x < src.x1; x++) {
      const g = gBlock[z * N + x];
      contactSrc[z * N + x] = g === CELL.tree || g === CELL.building ? 1 : 0;
    }
  const o = grown(d, Math.max(SITE.blur.wear, SITE.blur.contact));
  blurRect(trampSrc, tramp, SITE.blur.wear, o);
  blurRect(contactSrc, contact, SITE.blur.contact, o);
  siteStats.cells = (o.x1 - o.x0) * (o.z1 - o.z0);
  pack(o);
  siteTex.needsUpdate = true;
}

function pack(o: Rect): void {
  const { gain } = SITE;
  for (let z = o.z0; z < o.z1; z++)
    for (let x = o.x0; x < o.x1; x++) {
      const c = z * N + x;
      const k = (z * TEX_N + x) * 4;
      siteData[k] = Math.min(255, tramp[c] * gain.wear);
      siteData[k + 1] = Math.min(255, contact[c] * gain.contact);
      siteData[k + 2] = Math.min(255, forest[c] * gain.forest);
      siteData[k + 3] = 255;
    }
}

/** Copies the player's territory into its texture (255 where they hold the cell). */
export function terrUpdate(): void {
  const bit = terrBit(HUMAN);
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) terrPix[z * TEX_N + x] = terrData[z * N + x] & bit ? 255 : 0;
  terrTex.needsUpdate = true;
}
