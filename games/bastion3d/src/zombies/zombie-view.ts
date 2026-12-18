// Zombie view: instanced crowds (near / far / distant / farthest LOD), blob shadows and health bars.
import { lerp, lerpAngle } from '@wc3dev/core';
import { Crowd, type CrowdOpts, FIG_PIV } from '@wc3dev/figure';
import { setInstance, showInstances } from '@wc3dev/render';
import * as THREE from 'three/webgpu';
import { PREFS } from '../app/prefs.ts';
import { drawRemains } from '../buildings/remains-view.ts';
import { BREAKER } from '../data/breaker.ts';
import { crowdVariant } from '../data/crowd-variants.ts';
import { HORDE_DUST } from '../data/horde-dust.ts';
import { Z_TRACK_ID, Z_TRACKS } from '../data/motion/tracks.ts';
import { CORPSE_SINK, CROWD_LOD, ZOMBIE_VIEW } from '../data/view.ts';
import { impactWeight, statusPose, ZSTYLE } from '../data/zombie-pose.ts';
import { guardOffset, guardReach, ZOMBIE, ZRANK, ZT, ZTYPE } from '../data/zombies.ts';
import { blobPush, hpPush } from '../fx/bars.ts';
import { drawVerses } from '../fx/father-rites.ts';
import { awaitingRound } from '../fx/line-impact.ts';
import { fxDust, R } from '../fx/particles.ts';
import { sunfall } from '../fx/ritual-motion.ts';
import { Silk } from '../fx/silk.ts';
import { venomBolt } from '../fx/tracers.ts';
import { FATHER_SOCKETS } from '../render/father-pose.ts';
import { inView } from '../render/in-view.ts';
import { camera, detail, scene } from '../render/render.ts';
import { timeLens } from '../render/time-grade.ts';
import { ANIM } from '../sim/anim-mode.ts';
import { G } from '../sim/game-state.ts';
import { SIM_HZ } from '../sim/sim.ts';
import { SOL } from '../units/units.ts';
import { MAP } from '../world/grid.ts';
import { groundY } from '../world/heights.ts';
import { zFogFrame, zHiddenByFogFast } from '../world/vision.ts';
import { loadCrowdModels } from './crowd-glb.ts';
import { crowdMat } from './crowd-mat.ts';
import { ZGEO } from './crowd-models.ts';
import { farCapacity, spareCrowd } from './crowd-size.ts';
import { poseFather } from './father-view.ts';
import { FPIV } from './fatty-model.ts';
import { dustChance, dustSize, dustWeather } from './horde-dust.ts';
import { Z, ZSTATE } from './zombies.ts';

const ZV = ZOMBIE_VIEW;
const silk = new Silk();
scene.add(silk.mesh);
const { camY: CAM_Y, seen: SEEN, blob: BLOB, barT: BAR_T, barY, barW } = ZV;
const { after: SINK_AFTER, fat: SINK } = CORPSE_SINK;
/** Per type (walker, runner, fat): the full material, the flat one of the far LODs, the unlit one of the farthest. */
const zombieMats = (flat: boolean, unlit: boolean): THREE.MeshStandardNodeMaterial[] => [
  crowdMat({
    kind: 'zombie',
    piv: FIG_PIV,
    atk: ZT[ZTYPE.walker].atk,
    ns: 7,
    bump: 0.008,
    rim: [0.06, 0.1, 0.045],
    flash: ZV.flash,
    flat,
    unlit,
  }),
  crowdMat({
    kind: 'runner',
    piv: FIG_PIV,
    atk: ZT[ZTYPE.runner].atk,
    ns: 7,
    bump: 0.008,
    rim: [0.1, 0.065, 0.04],
    flash: ZV.flash,
    flat,
    unlit,
  }),
  crowdMat({
    kind: 'zombie',
    piv: FPIV,
    atk: ZT[ZTYPE.fat].atk,
    ns: 4,
    bump: 0.012,
    rim: [0.06, 0.11, 0.04],
    flash: ZV.flash,
    flat,
    unlit,
  }),
];
const zMats = { full: zombieMats(false, false), flat: zombieMats(true, false), unlit: zombieMats(true, true) };
const crowd = (
  geo: THREE.BufferGeometry,
  t: number,
  max: number,
  opts: CrowdOpts,
  look: keyof typeof zMats = 'full',
): Crowd => {
  const c = new Crowd(geo, zMats[look][t], max, opts);
  scene.add(c.group);
  return c;
};
// near zombies cast shadows with the far LOD geometry
const zCrowds = ZGEO.map((vs, t) => vs.map((v) => crowd(v.hi, t, ZV.near[t], { shadow: v.lo })));
const winged = crowd(ZGEO[ZTYPE.fat][0].hi, ZTYPE.fat, 1, { shadow: ZGEO[ZTYPE.fat][0].lo });
export const loadZombieModels = (): Promise<void> => loadCrowdModels(zCrowds, winged);
// far, distant and farthest LODs: low-poly, no shadow casting
const lo = (key: 'lo' | 'lo2' | 'lo3'): Crowd[][] =>
  ZGEO.map((vs, t) =>
    vs.map((v, i) => crowd(v[key], t, farCapacity(t, i), { shadow: false }, key === 'lo3' ? 'unlit' : 'flat')),
  );
const zCrowdsLo = lo('lo');
const zCrowdsLo2 = lo('lo2');
const zCrowdsLo3 = lo('lo3');
const allCrowds = [winged, zCrowds, zCrowdsLo, zCrowdsLo2, zCrowdsLo3].flat(2);
/** Per-frame view numbers shared by the per-zombie draw (no closure per frame). */
const fv = { fog: false, a: 1, lag: 0, near2: 0, far2: 0, far3: 0, cx: 0, cy2: 0, cz: 0 };
/** `a` = loop.alpha: 0 shows the previous step, 1 the current one; timers lag by the same amount. */
const sacs = new THREE.InstancedMesh(
  new THREE.IcosahedronGeometry(1, 1),
  new THREE.MeshStandardNodeMaterial({ color: 0x751626, emissive: 0x921608, roughness: 0.35, flatShading: true }),
  BREAKER.max * 3,
);
sacs.frustumCulled = false;
scene.add(sacs);
let sacCount = 0;
export function zRender(a: number): void {
  sacCount = 0;
  timeLens.value.z = timeLens.value.w = 0;
  fv.a = a;
  fv.fog = zFogFrame();
  fv.lag = (1 - a) / SIM_HZ;
  // LOD radii shrink with the detail level, like the forest LOD
  fv.near2 = (CROWD_LOD.zombieNear * detail.lod) ** 2;
  fv.far2 = (CROWD_LOD.zombieFar * detail.lod) ** 2;
  fv.far3 = (CROWD_LOD.zombieFarthest * detail.lod) ** 2;
  fv.cx = camera.position.x;
  fv.cy2 = camera.position.y ** 2 * CAM_Y;
  fv.cz = camera.position.z;
  for (const c of allCrowds) c.begin();
  for (let i = 0; i < Z.n; i++) if (Z.type[i] !== ZTYPE.boss) zDraw(i);
  drawRemains(zCrowdsLo[ZTYPE.walker][0]);
  for (const c of allCrowds) c.end();
  silk.end();
  showInstances(sacs, sacCount);
  drawVerses(a);
  hordeDust();
}
const HD = HORDE_DUST;
let dustFrom = 0;
let dustClock = 0;
/** Zombie i is awake, moved this step, and is within `range` m of the camera and on screen. */
function dustCandidate(i: number): boolean {
  if (Z.state[i] !== ZSTATE.active || Z.type[i] === ZTYPE.boss || (Z.x[i] === Z.px[i] && Z.z[i] === Z.pz[i]))
    return false;
  const cx = Z.x[i] - fv.cx;
  const cz = Z.z[i] - fv.cz;
  return cx * cx + cz * cz <= HD.range * HD.range && inView(Z.x[i], Z.z[i], SEEN);
}
/** Dust under up to `cap` awake, moving zombies near the camera; the start index rotates so all get a turn. */
function hordeDust(): void {
  const now = performance.now();
  const dt = dustClock > 0 ? Math.min(0.1, (now - dustClock) / 1000) : HD.refDt;
  dustClock = now;
  const weather = dustWeather(MAP.biome, MAP.weather);
  if (weather === 'rain' || weather === 'snow') return;
  const n = Z.n;
  let left = HD.cap;
  let i = n > 0 ? dustFrom % n : 0;
  for (let k = 0; k < n && left > 0; k++, i = i + 1 < n ? i + 1 : 0) {
    if (!dustCandidate(i)) continue;
    left--;
    const rad = ZT[Z.type[i]].rad * Z.sc[i];
    const speed = Math.hypot(Z.x[i] - Z.px[i], Z.z[i] - Z.pz[i]) * SIM_HZ;
    if (R() < dustChance(speed, weather, rad, dt)) fxDust(Z.x[i], Z.z[i], 1, 1, dustSize(rad));
  }
  dustFrom = i;
}
/** Near crowd while it has room, then far, distant and farthest, by (height-weighted) distance to the camera. */
function pickCrowd(type: number, v: number, d2: number): Crowd {
  const near = zCrowds[type][v];
  if (d2 <= fv.near2 && near.n < near.max) return near;
  const lo = zCrowdsLo[type][v];
  const mid = zCrowdsLo2[type][v];
  const far = zCrowdsLo3[type][v];
  const pick = d2 > fv.far3 ? far : d2 > fv.far2 ? mid : lo;
  return spareCrowd(pick, lo, mid, far, zCrowdsLo3[type][0]);
}
function armed(rank: number): boolean {
  return rank !== ZRANK.none && rank !== ZRANK.bloat && rank !== ZRANK.breaker;
}
/** Motion style (ZSTYLE) packed into aBlend.y so each zombie archetype walks and attacks distinctly. */
function zombieStyle(type: number, rank: number): number {
  if (rank === ZRANK.ram) return ZSTYLE.ram;
  if (rank === ZRANK.bloat) return ZSTYLE.bloat;
  if (type === ZTYPE.fat || rank === ZRANK.leader) return ZSTYLE.heavy;
  if (type === ZTYPE.runner) return ZSTYLE.runner;
  return ZSTYLE.walker;
}
function zResponse(i: number, dead: boolean, m: Crowd['next']): void {
  const age = G.time - Z.hitT[i];
  const waiting = age < 0.01 && awaitingRound(Z.id[i], fv.a);
  m.b0 = dead || waiting ? 0 : impactWeight(Z.rank[i], (age - fv.lag) / ZV.flashT, m.mode === ANIM.attack);
  m.b2 = dead ? 0 : statusPose(Z.rank[i], Z.burn[i] > 0, Z.stun[i] > 0);
  tint(i, dead, m);
}
function tint(i: number, dead: boolean, m: Crowd['next']): void {
  const k = i * 3;
  const frozen = !dead && Z.stun[i] > 0 && Z.slow[i] > 0;
  const chilled = !dead && !frozen && Z.slow[i] > 0;
  m.r = Z.tint[k] * (frozen ? 0.55 : chilled ? 0.84 : 1);
  m.g = Z.tint[k + 1] * (frozen ? 1.22 : chilled ? 0.98 : 1);
  m.b = Z.tint[k + 2] * (frozen ? 1.95 : chilled ? 1.32 : 1);
}
function zDraw(i: number): void {
  const a = fv.a;
  const type = Z.type[i];
  const x = lerp(Z.px[i], Z.x[i], a);
  const z = lerp(Z.pz[i], Z.z[i], a);
  if (!inView(x, z, SEEN) || (fv.fog && zHiddenByFogFast(i))) return;
  const mt = Math.max(0, Z.mt[i] - fv.lag);
  const dead = Z.state[i] === ZSTATE.dying;
  // big corpses sink into the ground after lying a while
  const g = groundY(x, z);
  const y = g - (dead && type === ZTYPE.fat ? Math.max(0, mt - SINK_AFTER) * SINK : 0);
  const d2 = (x - fv.cx) ** 2 + fv.cy2 + (z - fv.cz) ** 2;
  const variant = crowdVariant(type, Z.rank[i], Z.vr[i]);
  const track = Z_TRACK_ID[type][variant];
  const father = Z.rank[i] === ZRANK.father;
  const cr = father ? winged : pickCrowd(type, variant, d2);
  if (!dead || mt < SINK_AFTER) blobPush(x, g, z, ZT[type].rad * BLOB * Z.sc[i]);
  const m = cr.next;
  m.x = x;
  m.y = y;
  m.z = z;
  m.yaw = lerpAngle(Z.pyaw[i], Z.yaw[i], a);
  m.s = Z.sc[i];
  drawSacs(i, m, dead);
  m.ph = lerp(Z.pph[i], Z.ph[i], a);
  m.mode = Z.mode[i];
  m.mt = Z.mode[i] === ANIM.idle ? 1 / Z_TRACKS[track].seconds : mt;
  m.b3 = track;
  m.vr = Z.vr[i];
  if (m.mode === ANIM.attack && armed(Z.rank[i])) {
    m.mt = Z.mt[i] + fv.a / SIM_HZ;
    m.vr = guardOffset(Z.rank[i], m.vr);
  }
  zResponse(i, dead, m);
  m.b1 = zombieStyle(type, Z.rank[i]);
  renderSpecial(i, m, d2, track, father);
  cr.add();
  if (!dead && barShown(i)) {
    const top = father ? FATHER_SOCKETS[2].y + 1.38 * m.s : g + barY[type] * m.s;
    hpPush(x, top, z, barW[type], Z.hp[i] / Z.mhp[i]);
  }
}
function renderSpecial(i: number, m: Crowd['next'], d2: number, track: number, father: boolean): void {
  if (father) {
    m.b0 *= 0.29;
    poseFather(i, m, fv.a);
  } else if (m.mode === ANIM.attack && d2 < fv.far2) ranged(i, m.x, m.y, m.z, m.yaw, m.mt, track);
}
function ranged(i: number, x: number, y: number, z: number, yaw: number, mt: number, track: number): void {
  if (track !== 8 && Z.rank[i] !== ZRANK.champion) return;
  const type = ZT[Z.type[i]];
  const target = SOL[Z.tgt[i]];
  const phase = (mt / type.atk + guardOffset(Z.rank[i], Z.vr[i])) % 1;
  const reach = guardReach(Z.rank[i], Z.sc[i], type.rad);
  const close = target?.alive && (target.x - x) ** 2 + (target.z - z) ** 2 < (reach + 0.2) ** 2;
  if (!close) return;
  const tx = lerp(target.px, target.x, fv.a);
  const tz = lerp(target.pz, target.z, fv.a);
  if (Z.rank[i] === ZRANK.champion) {
    if (phase < ZOMBIE.hitAt) sunfall(tx, tz, phase);
    return;
  }
  silk.cast(phase, x, y, z, yaw, Z.sc[i], tx, groundY(tx, tz) + target.def.sc, tz, type.atk);
  if (silk.tip.t > 0 && silk.tip.t < 1) venomBolt(silk.tip, yaw, Z.sc[i]);
}
/** Health bar setting: all zombies, recently hit hurt ones, or none (hero only). */
function barShown(i: number): boolean {
  if (PREFS.hpBars === 'always') return true;
  return PREFS.hpBars === 'hurt' && Z.hp[i] < Z.mhp[i] && G.time - Z.hitT[i] < BAR_T;
}
function drawSacs(i: number, m: Crowd['next'], dead: boolean): void {
  const { x, y, z } = m;
  if (Z.rank[i] === ZRANK.breaker && !dead && sacCount + 3 <= sacs.instanceMatrix.count) {
    for (let k = -1; k <= 1; k++) {
      const t = m.yaw + Math.PI + k * 0.98;
      setInstance(
        sacs,
        sacCount++,
        x + 0.54 * Math.sin(t),
        y + 1.77 - Math.abs(k) * 0.16,
        z + 0.54 * Math.cos(t),
        t,
        k ? 0.15 : 0.24,
        k ? 0.21 : 0.3,
        k ? 0.14 : 0.19,
      );
    }
  }
}
