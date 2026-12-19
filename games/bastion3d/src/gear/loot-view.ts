// Gear on the ground (ARPG / Legend-of-Mir style): instanced ground rune circles, flared swirling sky pillars with
// tinted cores, mythic relic crystals, starburst glints and periodic rising embers on Epic / Set / Legendary.
import { setInstance, showInstances, uploadFirst } from '@wc3dev/render';
import * as THREE from 'three/webgpu';
import { LOOT_PEEK, lootShown, PREFS } from '../app/prefs.ts';
import { QUALITY } from '../data/quality.ts';
import { RUNE_DEF, RUNE_RULE } from '../data/runes.ts';
import { SET_DROP } from '../data/sets.ts';
import { LOOT_VIEW as V } from '../data/view.ts';
import { fxEmbers } from '../fx/particles.ts';
import { input } from '../render/camera.ts';
import { gradeColour, SET_GRADE } from '../render/palette.ts';
import { prop } from '../render/prop.ts';
import { scene } from '../render/render.ts';
import { GU } from '../render/uniforms.ts';
import { type Drop, G, type Rune } from '../sim/game-state.ts';
import { groundY } from '../world/heights.ts';
import { lootFlareGeo, lootGemMat, lootLightMat, LOOT_STYLE as S } from './loot-geo.ts';

/** Instance rows: every shown drop plus every rune (runes get their own rows, so a full floor never hides them). */
const ROWS = V.max + RUNE_RULE.max;

function colored(geo: THREE.BufferGeometry, mat: THREE.Material): THREE.InstancedMesh {
  const im = new THREE.InstancedMesh(geo, mat, ROWS);
  im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(ROWS * 3).fill(1), 3);
  im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  im.frustumCulled = false;
  showInstances(im, 0);
  scene.add(im);
  return im;
}

const attr3 = (): THREE.InstancedBufferAttribute => new THREE.InstancedBufferAttribute(new Float32Array(ROWS * 3), 3);
const TIER = [0, 0.3, 0.55, 0.85, 1] as const;

/** The drop id under the mouse (loot-hover.ts), -1 when none. */
export const LOOT_SHOW = { hover: -1 };

const beamMeta = attr3();
const coreMeta = attr3();
const ringMeta = attr3();
const gemMeta = attr3();
const beamGeo = new THREE.CylinderGeometry(V.beamR * 0.72, V.beamR * 2.1, 1, 16, 1, true).translate(0, 0.5, 0);
const coreGeo = new THREE.CylinderGeometry(V.beamR * 0.22, V.beamR * 0.52, 1, 10, 1, true).translate(0, 0.5, 0);
const ringGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const beams = colored(beamGeo, lootLightMat(beamMeta, 'beam'));
const stone = prop('soulStone', V.gem * 2);
const gems = colored(stone.geo, lootGemMat(gemMeta, stone.mat.map));
const box = prop('lootChest', V.gem * 1.64, true);
const chests = new THREE.InstancedMesh(
  box.geo.rotateY(-Math.PI / 2),
  new THREE.MeshStandardNodeMaterial({ map: box.mat.map, metalness: 0.28, roughness: 0.58 }),
  V.max,
);
chests.receiveShadow = true;
chests.frustumCulled = false;
showInstances(chests, 0);
scene.add(chests);
const cores = colored(coreGeo, lootLightMat(coreMeta, 'core'));
const rings = colored(ringGeo, lootLightMat(ringMeta, 'ring'));
const flares = colored(lootFlareGeo(S.flare), lootLightMat(gemMeta, 'flare'));

const SIG = { len: -1, last: 0, hover: 0, min: 0, all: false, x: 0, z: 0, palette: '', rLen: -1, rLast: 0 };
const counts = { ng: 0, nb: 0, nc: 0 };

function writeRune(rn: Rune): void {
  const c = RUNE_DEF[rn.kind].color;
  const y = groundY(rn.x, rn.z);
  const ng = counts.ng++;
  const gScale = 1.45;
  setInstance(gems, ng, rn.x, y + V.gemY + 0.35, rn.z, 0, gScale);
  setInstance(flares, ng, rn.x, y + V.gemY + 0.35, rn.z, 0, 1.55);
  gemMeta.setXYZ(ng, 90000 + rn.id, 0.92, gScale);
  gems.instanceColor?.setXYZ(ng, c[0] * 1.4, c[1] * 1.4, c[2] * 1.4);
  flares.instanceColor?.setXYZ(ng, c[0] * 1.4 + 0.3, c[1] * 1.4 + 0.3, c[2] * 1.4 + 0.3);
  setInstance(rings, ng, rn.x, y + S.ringY, rn.z, 0, S.setRingR, 1, S.setRingR);
  ringMeta.setXY(ng, 90000 + rn.id, 0.92);
  rings.instanceColor?.setXYZ(ng, c[0], c[1], c[2]);
  const nb = counts.nb++;
  setInstance(beams, nb, rn.x, y, rn.z, 0, 1.25, S.setBeamH * 0.85, 1.25);
  beamMeta.setXY(nb, 90000 + rn.id, 0.92);
  beams.instanceColor?.setXYZ(nb, c[0], c[1], c[2]);
  const nc = counts.nc++;
  setInstance(cores, nc, rn.x, y, rn.z, 0, 1.25, S.setBeamH * 0.78, 1.25);
  coreMeta.setXY(nc, 90000 + rn.id, 0.92);
  cores.instanceColor?.setXYZ(nc, c[0], c[1], c[2]);
}

function writeDrop(d: Drop): void {
  const q = QUALITY[d.gear.q];
  const isSet = !!d.gear.set;
  const c = isSet ? gradeColour(PREFS.palette, SET_GRADE, SET_DROP.beam) : gradeColour(PREFS.palette, d.gear.q, q.beam);
  const tier = isSet ? 0.95 : (TIER[d.gear.q] ?? 0);
  const y = groundY(d.x, d.z);
  const isHov = d.id === LOOT_SHOW.hover;
  const hov = isHov ? V.hoverScale : 1;
  const ng = counts.ng++;
  const gScale = (0.9 + tier * 0.45) * hov;
  setInstance(gems, ng, d.x, y + V.gemY + 0.38, d.z, 0, gScale);
  setInstance(flares, ng, d.x, y + V.gemY + 0.38, d.z, 0, (0.75 + tier * 0.85) * hov);
  gemMeta.setXYZ(ng, d.id, tier, gScale);
  const gain = 1 + hov * 0.25;
  gems.instanceColor?.setXYZ(ng, c[0] * gain, c[1] * gain, c[2] * gain);
  flares.instanceColor?.setXYZ(ng, c[0] * 1.3 + 0.35, c[1] * 1.3 + 0.35, c[2] * 1.3 + 0.35);
  const rr = (isSet ? S.setRingR : (S.ringR[d.gear.q] ?? 1.1)) * (isHov ? 1.2 : 1);
  setInstance(rings, ng, d.x, y + S.ringY, d.z, 0, rr, 1, rr);
  ringMeta.setXY(ng, d.id, tier);
  rings.instanceColor?.setXYZ(ng, c[0], c[1], c[2]);
  const beamH = isSet ? S.setBeamH : q.beamH * S.beamHScale;
  if (beamH <= 0) return;
  const bw = 0.85 + tier * 0.65;
  const nb = counts.nb++;
  setInstance(beams, nb, d.x, y, d.z, 0, bw, beamH, bw);
  beamMeta.setXY(nb, d.id, tier);
  beams.instanceColor?.setXYZ(nb, c[0], c[1], c[2]);
  if (d.gear.q < 2 && !isSet) return;
  const nc = counts.nc++;
  setInstance(cores, nc, d.x, y, d.z, 0, bw, beamH * 0.92, bw);
  coreMeta.setXY(nc, d.id, tier);
  cores.instanceColor?.setXYZ(nc, c[0], c[1], c[2]);
}

function syncInstances(): void {
  counts.ng = counts.nb = counts.nc = 0;
  const drops = G.loot.drops;
  for (let i = 0; i < drops.length && counts.ng < V.max; i++) {
    const d = drops[i] as Drop;
    if (!lootShown(d.gear.q)) continue;
    setInstance(chests, counts.ng, d.x, groundY(d.x, d.z), d.z, 0, 0.77 + d.gear.q * 0.062);
    writeDrop(d);
  }
  showInstances(chests, counts.ng);
  const runes = G.runes;
  for (let i = 0; i < runes.length && counts.ng < ROWS; i++) writeRune(runes[i] as Rune);
  showInstances(gems, counts.ng);
  showInstances(flares, counts.ng);
  showInstances(rings, counts.ng);
  uploadFirst(gemMeta, counts.ng * gemMeta.itemSize);
  uploadFirst(ringMeta, counts.ng * ringMeta.itemSize);
  showInstances(beams, counts.nb);
  uploadFirst(beamMeta, counts.nb * beamMeta.itemSize);
  showInstances(cores, counts.nc);
  uploadFirst(coreMeta, counts.nc * coreMeta.itemSize);
}

let nextSpark = 0;
let sparkIdx = 0;
/** Emits rising embers inside Epic / Set / Legendary pillars so high-tier loot crackles on the ground. */
function lootAmbientSparks(): void {
  const t = GU.uTime.value;
  if (t < nextSpark) return;
  nextSpark = t + 0.18;
  const drops = G.loot.drops;
  const n = Math.min(drops.length, V.max);
  for (let i = 0; i < n; i++) {
    const d = drops[(sparkIdx + i) % n];
    if (d && (d.gear.q >= 3 || d.gear.set)) {
      sparkIdx = (sparkIdx + i + 1) % n;
      fxEmbers(d.x, d.z, d.gear.q >= 4 ? 2 : 1, 0.55);
      return;
    }
  }
}

/** Per frame: updates all instanced ground loot layers only when drops, hover, filter or palette changed. */
export function lootView(): void {
  LOOT_PEEK.all = input.held('names');
  lootAmbientSparks();
  const drops = G.loot.drops;
  const n = Math.min(drops.length, V.max);
  let sx = 0;
  let sz = 0;
  for (let i = 0; i < n; i++) {
    sx += (drops[i] as Drop).x;
    sz += (drops[i] as Drop).z;
  }
  // ids restart with each match: only the places tell a new match's runes from the last one's
  for (let i = 0; i < G.runes.length; i++) {
    sx += G.runes[i].x;
    sz += G.runes[i].z;
  }
  const last = n > 0 ? (drops[n - 1] as Drop).id : 0;
  const rLen = G.runes.length;
  const rLast = rLen > 0 ? G.runes[rLen - 1].id : 0;
  if (
    SIG.len === drops.length &&
    SIG.last === last &&
    SIG.rLen === rLen &&
    SIG.rLast === rLast &&
    SIG.hover === LOOT_SHOW.hover &&
    SIG.min === PREFS.lootMin &&
    SIG.all === LOOT_PEEK.all &&
    SIG.palette === PREFS.palette &&
    SIG.x === sx &&
    SIG.z === sz
  )
    return;
  Object.assign(SIG, {
    len: drops.length,
    last,
    rLen,
    rLast,
    hover: LOOT_SHOW.hover,
    min: PREFS.lootMin,
    all: LOOT_PEEK.all,
    palette: PREFS.palette,
    x: sx,
    z: sz,
  });
  syncInstances();
}
