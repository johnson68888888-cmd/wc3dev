// Soldier view: instanced crowds (with LOD 1 shadow proxies), smooth view-side pose blending, selection rings.

import { lerp, lerpAngle, TAU } from '@wc3dev/core';
import { Crowd } from '@wc3dev/figure';
import { setInstance, showInstances } from '@wc3dev/render';
import * as THREE from 'three/webgpu';
import { ANIM, HERO_ANIM } from './anim-mode.ts';
import { blobPush, hpPush } from './bars.ts';
import { BLADE_RIG, bladeGeo, bladeLo } from './blade-model.ts';
import { bladePose, bladeSwing } from './blade-pose.ts';
import type { Building } from './buildings.ts';
import { CAM } from './camera.ts';
import { POSE_BLEND, SOL_FLINCH, SOL_STYLE } from './data/pose.ts';
import { PERK_VAL } from './data/skills.ts';
import type { UnitKey } from './data/units.ts';
import { UNIT_VIEW } from './data/view-units.ts';
import { ZT } from './data/zombies.ts';
import { firebearerGeo, firebearerLo } from './firebearer-model.ts';
import { fireThrowPhase } from './firebearer-pose.ts';
import { footstep, footstepsFrame } from './footstep-view.ts';
import { G } from './game-state.ts';
import { garrisonRender } from './garrison-view.ts';
import { GHOUL_RIG, ghoulGeo, ghoulLo } from './ghoul-model.ts';
import { ghoulPose } from './ghoul-pose.ts';
import { GUARD_RIG, guardGeo, guardLo } from './guard-model.ts';
import { guardPose, guardSwing } from './guard-pose.ts';
import { guardsmanGeo, guardsmanLo } from './guardsman-model.ts';
import { groundY } from './heights.ts';
import { heroGlbs, importHero } from './hero-import.ts';
import { BCOL, GHCOL, LCOL } from './hero-look.ts';
import { bladeWindU, type HeroLook, heroGlowU, heroMats } from './hero-mat.ts';
import { HERO_RIG, heroGeo, heroLo } from './hero-model.ts';
import { hasPerk } from './hero-perks.ts';
import { heroPose } from './hero-pose.ts';
import { heroCastMode, heroCastStep, heroCastTime, heroGlow } from './hero-view.ts';
import { inView } from './in-view.ts';
import { LICH_RIG, lichGeo, lichLo } from './lich-model.ts';
import { lichPose, lichSwing } from './lich-pose.ts';
import { nightLook } from './night-view.ts';
import { markerStep, queueLines } from './order-marker.ts';
import { PREFS } from './prefs.ts';
import { rallyFlags } from './rally-view.ts';
import { scene } from './render.ts';
import { sel, selZombieRow } from './selection.ts';
import { SIM_HZ } from './sim.ts';
import { soldierMat } from './soldier-mat.ts';
import { rangerGeo, rangerLo, sniperGeo, sniperLo } from './soldier-models.ts';
import { torchFrame } from './soldier-torch.ts';
import { SOL, type Soldier } from './units.ts';
import { wyrmRender } from './wyrm-view.ts';
import { Z } from './zombies.ts';

const { ring: RING } = UNIT_VIEW;
const solMat = soldierMat();
const LOOKS = {
  hero: { pose: heroPose, piv: HERO_RIG.piv },
  guard: { pose: guardPose, piv: GUARD_RIG.piv },
  blade: { pose: bladePose, piv: BLADE_RIG.piv, glowCol: BCOL.flame, rim: [0.11, 0.065, 0.045], stealthU: bladeWindU },
  lich: { pose: lichPose, piv: LICH_RIG.piv, glowCol: LCOL.frost, rim: [0.055, 0.135, 0.22] },
  ghoul: { pose: ghoulPose, piv: GHOUL_RIG.piv, glowCol: GHCOL.frost, rim: [0.04, 0.06, 0.08] },
} satisfies Record<string, HeroLook>;
const HM = heroMats(LOOKS);
const solCrowds: Record<UnitKey, Crowd> = {
  ranger: new Crowd(rangerGeo, solMat, UNIT_VIEW.crowd, { shadow: rangerLo }),
  sniper: new Crowd(sniperGeo, solMat, UNIT_VIEW.crowd, { shadow: sniperLo }),
  hero: new Crowd(heroGeo, HM.hero, 1, { shadow: heroLo }),
  iron: new Crowd(guardGeo, HM.guard, 1, { shadow: guardLo }),
  blademaster: new Crowd(bladeGeo, HM.blade, 1, { shadow: bladeLo }),
  lichking: new Crowd(lichGeo, HM.lich, 1, { shadow: lichLo }),
  ghoul: new Crowd(ghoulGeo, HM.ghoul, 16, { shadow: ghoulLo }),
  guardsman: new Crowd(guardsmanGeo, HM.guard, UNIT_VIEW.crowd, { shadow: guardsmanLo }),
  firebearer: new Crowd(firebearerGeo, solMat, UNIT_VIEW.crowd, { shadow: firebearerLo }),
};
const allSolCrowds = Object.values(solCrowds);
for (const c of allSolCrowds) scene.add(c.group);

/** Hero look each imported model takes its pose and glow from. */
const IMPORT_LOOK: Partial<Record<UnitKey, keyof typeof LOOKS>> = {
  hero: 'hero',
  iron: 'guard',
  blademaster: 'blade',
  lichking: 'lich',
};
// imported GLB heroes swap in when ready (same pose dispatch, textured surface); failures keep the procedural one
for (const [key, url] of heroGlbs()) {
  const look = IMPORT_LOOK[key];
  if (!look) continue;
  const old = solCrowds[key];
  old.geo.computeBoundingBox();
  const h = old.geo.boundingBox?.max.y ?? 1.8;
  importHero(url, h)
    .then((r) => {
      const mat = heroMats({ ...LOOKS, [look]: { ...LOOKS[look], piv: r.piv, tex: r.maps } })[look];
      const c = new Crowd(r.geo, mat, 1, { shadow: r.lo });
      scene.remove(old.group);
      scene.add(c.group);
      solCrowds[key] = c;
      allSolCrowds[allSolCrowds.indexOf(old)] = c;
    })
    .catch((e: unknown) => console.warn(`imported ${key} model failed, keeping the procedural one`, e));
}

const STYLE_BY_KEY: Record<UnitKey, number> = {
  ranger: SOL_STYLE.crossbow,
  sniper: SOL_STYLE.rifle,
  hero: SOL_STYLE.hero,
  iron: SOL_STYLE.hero,
  blademaster: SOL_STYLE.hero,
  lichking: SOL_STYLE.hero,
  ghoul: SOL_STYLE.guardsman,
  guardsman: SOL_STYLE.guardsman,
  firebearer: SOL_STYLE.firebearer,
};

// Preallocated per-slot view blend state (zero per-frame heap allocation; sim state stays untouched)
let blendCap = 64;
let bId = new Int32Array(blendCap);
let bWalk = new Float32Array(blendCap);
let bAtk = new Float32Array(blendCap);

function ensureBlend(slot: number): void {
  if (slot < blendCap) return;
  while (blendCap <= slot) blendCap *= 2;
  const nId = new Int32Array(blendCap);
  const nWalk = new Float32Array(blendCap);
  const nAtk = new Float32Array(blendCap);
  nId.set(bId);
  nWalk.set(bWalk);
  nAtk.set(bAtk);
  bId = nId;
  bWalk = nWalk;
  bAtk = nAtk;
}

/** Updates smooth walk / attack blend weights for `s` and computes its current shot recoil impulse (0..1). */
function updateBlend(s: Soldier, dt: number, lag: number): number {
  const k = s.slot;
  ensureBlend(k);
  const wantW = s.mode === ANIM.move ? 1 : 0;
  const wantA = s.mode === ANIM.attack ? 1 : 0;
  if (bId[k] !== s.id) {
    bId[k] = s.id;
    bWalk[k] = wantW;
    bAtk[k] = wantA;
  } else if (dt > 0) {
    const rw = wantW > bWalk[k] ? POSE_BLEND.walkIn : POSE_BLEND.walkOut;
    const ra = wantA > bAtk[k] ? POSE_BLEND.atkIn : POSE_BLEND.atkOut;
    bWalk[k] += (wantW - bWalk[k]) * (1 - Math.exp(-dt * rw));
    bAtk[k] += (wantA - bAtk[k]) * (1 - Math.exp(-dt * ra));
  }
  const st = Math.max(0, s.shotT - lag);
  if (st > 1.2) return 0;
  const rise = Math.min(1, st / POSE_BLEND.recoilRise);
  const decay = s.def.key === 'sniper' ? POSE_BLEND.recoilRifle : POSE_BLEND.recoilCrossbow;
  return rise * Math.exp(-Math.max(0, st - POSE_BLEND.recoilRise) * decay);
}

const RING_MAX = RING.max;
const ringMesh = new THREE.InstancedMesh(
  new THREE.RingGeometry(RING.inner, RING.outer, 32).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({
    color: new THREE.Color(...RING.color),
    transparent: true,
    opacity: RING.opacity,
    depthWrite: false,
  }),
  RING_MAX,
);
ringMesh.frustumCulled = false;
showInstances(ringMesh, 0);
ringMesh.renderOrder = 3;
scene.add(ringMesh);
// one-instance InstancedMesh: same shader as the selection rings, so no pipeline of its own
const enemyRing = new THREE.InstancedMesh(
  ringMesh.geometry,
  new THREE.MeshBasicMaterial({
    color: new THREE.Color(...RING.color).setRGB(...UNIT_VIEW.enemyRing.color),
    transparent: true,
    opacity: RING.opacity,
    depthWrite: false,
  }),
  1,
);
enemyRing.renderOrder = 3;
enemyRing.visible = false;
scene.add(enemyRing);
/** The red ring follows the selected zombie. */
function enemyRingUpdate(a: number): void {
  const i = sel.z ? selZombieRow(sel.z) : -1;
  enemyRing.visible = i >= 0;
  if (i < 0) return;
  const x = lerp(Z.px[i], Z.x[i], a);
  const z = lerp(Z.pz[i], Z.z[i], a);
  enemyRing.position.set(x, groundY(x, z) + RING.y, z);
  enemyRing.scale.setScalar(ZT[Z.type[i]].rad * Z.sc[i] * UNIT_VIEW.enemyRing.perRad);
}
let ringN = 0;
/** Selection ring of radius scale `r` at (x, z), while the pool has room. */
function ring(x: number, z: number, r: number): void {
  if (ringN >= RING_MAX) return;
  setInstance(ringMesh, ringN++, x, groundY(x, z) + RING.y, z, 0, r);
}

function buildingRing(b: Building): void {
  if (b.alive) ring(b.x, b.z, b.def.w * UNIT_VIEW.ringPerW + UNIT_VIEW.ringPad);
}

/** Per display frame (dt real seconds, gdt game seconds, a = loop.alpha): soldier crowds, rings, markers. */
export function uRender(dt: number, gdt: number, a: number): void {
  const lag = (1 - a) / SIM_HZ;
  markerStep(dt);
  heroCastStep(dt);
  heroGlowU.value = G.hero.st.bladestorm > 0 ? Math.max(heroGlow(), 2.2) : heroGlow();
  const wantWind = G.hero.st.windwalk > 0 ? 1 : 0;
  bladeWindU.value += (wantWind - bladeWindU.value) * (dt > 0 ? Math.min(1, dt * 10) : 1);
  for (const c of allSolCrowds) c.begin();
  ringN = 0;
  footstepsFrame();
  for (const s of SOL) if (s.alive || s.dying) uDraw(s, dt, a, lag);
  wyrmRender(dt, a);
  garrisonRender(solCrowds, STYLE_BY_KEY, gdt);
  if (sel.bs.size) sel.bs.forEach(buildingRing);
  showInstances(ringMesh, ringN);
  torchFrame(SOL, a, CAM.tx, CAM.tz, nightLook());
  enemyRingUpdate(a);
  queueLines(sel.units);
  rallyFlags(sel.bs);
  for (const c of allSolCrowds) c.end();
}

function applyHeroFx(m: Crowd['next']): void {
  if (G.hero.st.unbowed > 0 && hasPerk('avatar')) m.s *= PERK_VAL.avatar.scale;
  if (G.hero.st.windwalk > 0) {
    m.r *= 0.62;
    m.g *= 0.88;
    m.b *= 1.38;
  }
  if (G.hero.st.bladestorm > 0) {
    m.mode = HERO_ANIM.bladestorm;
    m.mt = G.time;
    m.yaw = (G.time * 22) % TAU;
    return;
  }
  if (heroCastMode() >= 0) {
    m.mode = heroCastMode();
    m.mt = heroCastTime();
  }
}

function attackBlend(s: Soldier, st: number, recoil: number): number {
  if (s.def.key === 'blademaster') return bladeSwing(st, s.cd, s.def.rate);
  if (s.def.key === 'lichking') return lichSwing(st, s.cd, s.def.rate);
  if (s.def.melee) return guardSwing(st, s.cd);
  return s.def.key === 'firebearer' ? fireThrowPhase(st, s.cd) : recoil;
}

function uDraw(s: Soldier, dt: number, a: number, lag: number): void {
  const recoil = updateBlend(s, dt, lag);
  const x = lerp(s.px, s.x, a);
  const z = lerp(s.pz, s.z, a);
  if (!inView(x, z, UNIT_VIEW.seen)) return;
  const t = s.def.tint;
  const mt = Math.max(0, s.mt - lag);
  const y = groundY(x, z);
  blobPush(x, y, z, UNIT_VIEW.blob);
  const cr = solCrowds[s.def.key];
  const m = cr.next;
  m.x = x;
  m.y = y;
  m.z = z;
  m.yaw = lerpAngle(s.pyaw, s.yaw, a);
  m.s = s.def.sc;
  m.ph = lerp(s.pph, s.ph, a);
  m.mode = s.mode;
  m.mt = mt;
  m.vr = s.vr;
  m.r = t[0];
  m.g = t[1];
  m.b = t[2];
  m.b0 = bWalk[s.slot];
  m.b1 = bAtk[s.slot];
  m.b2 = attackBlend(s, Math.max(0, s.shotT - lag), recoil);
  const hit = s.alive ? Math.max(0, 1 - (G.time - lag - s.hitT) / SOL_FLINCH.time) : 0;
  m.b3 = STYLE_BY_KEY[s.def.key] + Math.min(hit, 0.999) * SOL_FLINCH.encode;
  if (s.def.hero && s.alive) applyHeroFx(m);
  cr.add();
  if (!s.alive) return;
  footstep(s, x, z);
  if (PREFS.hpBars === 'always' || (PREFS.hpBars === 'hero' ? s.def.hero : s.hp < s.def.hp))
    hpPush(x, y + UNIT_VIEW.barY, z, UNIT_VIEW.barW, s.hp / s.def.hp);
  if (sel.units.has(s)) ring(x, z, 1);
}
