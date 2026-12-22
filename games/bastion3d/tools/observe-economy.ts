// Campaign-only snapshots of paid expansion and replacements. Never imported by the commanders.
import { HORDE_F as H } from '../src/ai/horde-state.ts';
import { BLD } from '../src/buildings/buildings.ts';
import { CITY } from '../src/data/ai.ts';
import { IN, RS, RUN } from '../src/meta/run-stats.ts';
import { HUMAN } from '../src/sim/faction.ts';
import { G } from '../src/sim/game-state.ts';
import { SOL } from '../src/units/units.ts';

function district() {
  const homes = BLD.filter((b) => b.f === HUMAN && b.def.key === 'house');
  const built = homes.filter((b) => b.alive && b.done);
  const radii = built.map((b) => Math.max(Math.abs(b.x - G.campX), Math.abs(b.z - G.campZ)));
  return {
    homes: built.length,
    stone: built.filter((b) => b.lv > 1).length,
    started: homes.filter((b) => b.alive && !b.done).length,
    lost: homes.filter((b) => !b.alive).length,
    inner: radii.filter((r) => r < CITY.front).length,
    field: radii.filter((r) => r > CITY.outer).length,
  };
}
export function productionSample(): ReturnType<typeof district> & {
  wave: number;
  mills: number;
  army: number;
  guns: number;
  frost: number;
  farms: number[];
  colonyGuns: number;
  income: number;
  earned: number;
  spent: number;
  eco: number;
} {
  const town = BLD.filter((b) => b.f === HUMAN && b.alive && b.done);
  const colony = BLD.filter((b) => b.f === H && b.alive && b.done);
  const troops = SOL.filter((u) => u.alive && !u.dying && u.f === HUMAN && !u.def.hero && !u.def.summon).length;
  return {
    wave: G.wave,
    ...district(),
    mills: town.filter((b) => b.def.key === 'saw').length,
    army: troops + town.reduce((n, b) => n + b.garN, 0),
    guns: town.filter((b) => b.def.range).length,
    frost: town.filter((b) => b.def.key === 'frost').length,
    farms: ['R01', 'R02', 'R03'].map((key) => colony.filter((b) => b.def.key === key).length),
    colonyGuns: colony.filter((b) => b.def.range).length,
    income: G.income[HUMAN].gold,
    earned: RUN[RS.goldIn],
    spent: RUN[RS.goldOut],
    eco: RUN[RS.goldBy + IN.eco],
  };
}
