// The iron guard's 修补光环: sparkles over the damaged buildings it reaches.

import { hypot } from '@wc3dev/core';
import { BLD } from '../buildings/buildings.ts';
import { GUARD_FX } from '../data/skill-fx.ts';
import { SKILL } from '../data/skills.ts';
import { onFxStep } from '../fx/fx.ts';
import { fxSparks } from '../fx/particles.ts';
import { HUMAN, isAlly } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { groundY } from '../world/heights.ts';
import { heroUnit } from './hero.ts';
import { auraRadius } from './hero-area.ts';

let mendAcc = 0;

function mendSparkle(x: number, z: number): void {
  const M = GUARD_FX.mend;
  const r = auraRadius(SKILL.mend.r);
  for (const b of BLD) {
    if (!b?.alive || !b.done || b.hp >= b.mhp || !isAlly(HUMAN, b.f) || hypot(b.x - x, b.z - z) > r) continue;
    fxSparks(b.x, groundY(b.x, b.z) + M.y, b.z, M.n, M.spd);
  }
}

onFxStep((dt) => {
  mendAcc += dt;
  if (mendAcc < GUARD_FX.mend.every) return;
  mendAcc = 0;
  const s = heroUnit();
  if (s && G.hero.skills.mend) mendSparkle(s.x, s.z);
});
