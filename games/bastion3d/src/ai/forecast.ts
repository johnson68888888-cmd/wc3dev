// Wave foresight: the waves come on a known clock and size, so the deputy can weigh its firepower against the next
// one before it arrives (an RTS AI facing a player only learns of an attack when it lands).
import { BLD } from '../buildings/buildings.ts';
import { ARMY } from '../data/army.ts';
import { ZT, ZTYPE } from '../data/zombies.ts';
import { HUMAN } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { SOL } from '../units/units.ts';
import { waveSize } from '../zombies/waves.ts';
import { waveHp } from '../zombies/zombie-power.ts';

/** Our sustained damage per second: finished guns and every living soldier, the hero included. */
export function ownFire(): number {
  let f = 0;
  for (let i = 0; i < BLD.length; i++) {
    const b = BLD[i];
    const st = b.st;
    if (b.alive && b.done && b.f === HUMAN && st.range && st.dmg && st.rate) f += (st.dmg * (st.multi ?? 1)) / st.rate;
  }
  for (let i = 0; i < SOL.length; i++) {
    const s = SOL[i];
    if (s.alive && s.f === HUMAN) f += s.def.dmg / s.def.rate;
  }
  return f;
}

/** Seconds our fire needs to cut down the next wave's health, counted as walkers. */
export function killSeconds(): number {
  const k = G.wave + 1;
  return (waveSize(k) * ZT[ZTYPE.walker].hp * waveHp(k)) / Math.max(1, ownFire());
}

/** The next wave would outlast our fire: arming comes before growth. */
export const underArmed = (): boolean => killSeconds() > ARMY.forecast;
