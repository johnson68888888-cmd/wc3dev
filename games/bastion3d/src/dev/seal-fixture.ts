// A quiet match with the seal of the five calamities broken: no waves, no sleepers, one tough city. For rule tests.
import { BLD } from '../buildings/buildings.ts';
import type { Calamity } from '../calamity/calamity.ts';
import { through, worldX, worldZ } from '../calamity/lens.ts';
import { HUNTERS } from '../calamity/roll.ts';
import type { CalamityKind } from '../data/calamity-nests.ts';
import { DEFAULT_MAP, type MapSpec } from '../data/map.ts';
import { DEFAULT_RULES } from '../data/rules.ts';
import { EV } from '../sim/events.ts';
import { newGame } from '../sim/game.ts';
import { G } from '../sim/game-state.ts';
import { SIM_HZ, simStep } from '../sim/sim.ts';
import { releaseSoldier, SOL } from '../units/units.ts';
import { breakSeal } from '../unsealed/seal.ts';
import type { Cradle } from '../unsealed/state.ts';
import { computeFlow } from '../world/flow.ts';
import { foundBaseAt } from '../world/found-base.ts';
import { CAMP } from '../world/grid.ts';
import { Z } from '../zombies/zombies.ts';

export function sealGame(diff = 1.5, seed = 3, map: Partial<MapSpec> = {}): void {
  newGame(diff, seed, { ...DEFAULT_MAP, fog: 'off', ...map }, { ...DEFAULT_RULES, horde: 'off' });
  if (!G.founded) foundBaseAt(CAMP.x, CAMP.z, false);
  Z.n = 0;
  G.nextWave = 1e9;
  for (const s of SOL) releaseSoldier(s);
  computeFlow();
}
export function openGame(diff = 1.5, seed = 3, map: Partial<MapSpec> = {}): void {
  sealGame(diff, seed, map);
  breakSeal('emperor');
}
/** Steps on for so long or until `until`. */
export function elapse(seconds: number, until?: () => boolean): boolean {
  for (let k = 0; k < seconds * SIM_HZ; k++) {
    simStep(1 / SIM_HZ);
    EV.clear();
    if (until?.()) return true;
  }
  return !!until?.();
}
/** The same, and the city never falls. */
export function pass(seconds: number, until?: () => boolean): boolean {
  const mend = (): void => {
    BLD[0].hp = BLD[0].mhp;
  };
  mend();
  return elapse(seconds, () => {
    mend();
    return !!until?.();
  });
}
export function cradle(kind: CalamityKind): Cradle {
  const c = G.unsealed.cradles.find((o) => o.kind === kind);
  if (!c) throw Error(`no ${kind}`);
  return c;
}
export function fiendOf(c: Cradle): Calamity {
  const m = HUNTERS.find((o) => o.who === c.who);
  if (!m) throw Error(`${c.kind} is not there`);
  return m;
}
export const placeOf = (m: Calamity): [x: number, z: number] => through(m.hand.lens, () => [worldX(m.x), worldZ(m.z)]);
/** Has c's creature stand at its door in a moment. */
export function hasten(c: Cradle, within = 6): void {
  G.unsealed.gift = true;
  c.start = G.time - 100;
  c.due = G.time + within;
}
