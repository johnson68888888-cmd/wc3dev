// Iron guard lasting effects, read from the sim each frame: the 盾墙 ward dome and the 不屈 golden aura round the hero,
// sparkles over the damaged buildings the 修补光环 reaches. Meshes join the scene at import so warmUp compiles them.

import { hypot } from '@wc3dev/core';
import { uniform } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { BLD } from '../buildings/buildings.ts';
import { GUARD_FX } from '../data/skill-fx.ts';
import { SKILL } from '../data/skills.ts';
import { onFxStep } from '../fx/fx.ts';
import { fxSparks } from '../fx/particles.ts';
import { armory } from '../fx/ritual-heroes.ts';
import { scene } from '../render/render.ts';
import { HUMAN, isAlly } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { groundY } from '../world/heights.ts';
import { heroUnit } from './hero.ts';
import { auraRadius } from './hero-area.ts';
import { auraMat, discGeo, domeGeo, wardMat } from './skill-mats.ts';

const wardK = uniform(0);
const auraK = uniform(0);
const ward = new THREE.Mesh(domeGeo(), wardMat(wardK));
const aura = new THREE.Mesh(discGeo(), auraMat(auraK));
/** The two lasting-effect meshes (`__dbg.guardFx`: the smoke test checks they show). */
export const guardFx = { ward, aura };
ward.scale.set(GUARD_FX.ward.r, GUARD_FX.ward.h, GUARD_FX.ward.r);
aura.scale.setScalar(GUARD_FX.aura.r);
aura.renderOrder = 1;
for (const m of [ward, aura]) {
  m.visible = false;
  m.frustumCulled = false;
  scene.add(m);
}
let mendAcc = 0;

/** Eases k toward on (1) or off (0) over `ease` s; shows the mesh while k > 0, at the hero's feet. */
function ease(
  m: THREE.Mesh,
  k: { value: number },
  on: boolean,
  dt: number,
  s: number,
  x: number,
  y: number,
  z: number,
) {
  k.value = Math.min(1, Math.max(0, k.value + (on ? dt : -dt) / s));
  m.visible = k.value > 0;
  if (m.visible) m.position.set(x, y, z);
}

function mendSparkle(x: number, z: number): void {
  const M = GUARD_FX.mend;
  const r = auraRadius(SKILL.mend.r);
  for (const b of BLD) {
    if (!b?.alive || !b.done || b.hp >= b.mhp || !isAlly(HUMAN, b.f) || hypot(b.x - x, b.z - z) > r) continue;
    fxSparks(b.x, groundY(b.x, b.z) + M.y, b.z, M.n, M.spd);
  }
}

onFxStep((dt) => {
  const s = heroUnit();
  const x = s?.x ?? 0;
  const z = s?.z ?? 0;
  const y = s ? groundY(x, z) : 0;
  if (s && (G.hero.st.unbowed > 0 || G.hero.st.bulwark > 0)) armory(x, y, z);
  ease(ward, wardK, !!s && G.hero.st.bulwark > 0, dt, GUARD_FX.ward.ease, x, y, z);
  ease(aura, auraK, !!s && G.hero.st.unbowed > 0, dt, GUARD_FX.aura.ease, x, y + GUARD_FX.aura.y, z);
  mendAcc += dt;
  if (mendAcc < GUARD_FX.mend.every) return;
  mendAcc = 0;
  if (s && G.hero.skills.mend) mendSparkle(x, z);
});
