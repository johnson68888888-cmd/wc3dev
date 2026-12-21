// Ghoul and 魂火 effects: the chilling claw, the frost burst of a fallen Ghoul, the soul-stack flare on the knight, and
// cold motes off every Ghoul that thicken with the stacks (data/summon-growth.ts SOUL_LOOK).
import { burst } from '@wc3dev/render';
import { BURSTS } from '../data/fx.ts';
import { FROST_LIGHT } from '../data/summon-fx.ts';
import { SOUL_LOOK, SUMMON_GROWTH } from '../data/summon-growth.ts';
import { fxFlash, fxShock, onFxStep } from '../fx/fx.ts';
import { FX, fxDust } from '../fx/particles.ts';
import { msg } from '../hud/state.ts';
import { t } from '../i18n/t.ts';
import { inView } from '../render/in-view.ts';
import { SOL } from '../units/units.ts';
import { groundY } from '../world/heights.ts';
import { fxFrostWisps, fxIceBurst, fxIceRing, fxIceShards } from './lich-ice-fx.ts';
import { soulStacks } from './summon-souls.ts';

const fxMul = (): number => 1 + soulStacks() * SOUL_LOOK.fx;

/** A Ghoul's claw raked the zombie at (x, z): a few ice chips and a cold puff. */
export function fxGhoulClaw(x: number, z: number): void {
  if (!inView(x, z, 2)) return;
  const k = fxMul();
  const y = groundY(x, z) + 0.9;
  fxIceShards(x, y, z, Math.round(4 * k), 2.6 * k, 1.4);
  fxFrostWisps(x, y - 0.3, z, 2, 0.5);
}

/** A Ghoul fell or ran out at (x, z): frost burst of radius r, larger and brighter with more stacks. */
export function fxGhoulBurst(x: number, z: number, r: number): void {
  const k = fxMul();
  const y = groundY(x, z);
  fxIceBurst(x, z, 0.62 * k, false);
  fxIceRing(x, z, r * 0.8, 6, 0.62 * k, 0.95);
  fxIceShards(x, y + 0.6, z, Math.round(16 * k), 4.2 * k, 2.6);
  fxFrostWisps(x, y + 0.3, z, 6, r * 0.5);
  fxFlash(x, y + 1, z, 16 * k, FROST_LIGHT.flash);
  fxShock(x, z, r, false);
  fxDust(x, z, 6, 1.6, 0.7, 0.8);
}

/** The knight reached `n` soul stacks at (x, z). */
export function fxSoulStack(x: number, z: number, n: number): void {
  const y = groundY(x, z);
  fxIceRing(x, z, 2.2, 6, 0.5, 1.1);
  fxFrostWisps(x, y + 0.6, z, 14, 1.4);
  fxFlash(x, y + 1.6, z, 22, FROST_LIGHT.flash);
  const pct = Math.round(n * SUMMON_GROWTH.souls.step * 100);
  msg(t`魂火 ${n} 层：食尸鬼与冰霜巨龙 +${pct}%`, 'good');
}

let motes = 0;
onFxStep((dt) => {
  const st = soulStacks();
  if (!st) return;
  motes += dt * st * SOUL_LOOK.motes;
  const n = Math.floor(motes);
  if (!n) return;
  motes -= n;
  for (let i = 0; i < SOL.length; i++) {
    const s = SOL[i];
    if (!s.alive || s.def.key !== 'ghoul') continue;
    burst(FX.souls, s.x, groundY(s.x, s.z) + 0.5, s.z, n, BURSTS.motes);
  }
});
