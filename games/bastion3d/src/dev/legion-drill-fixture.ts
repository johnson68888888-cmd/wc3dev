// The horde legion's fighters, each beside the outpost he comes from if he has one, striking a squad of guardsmen.
import { placeBuilding } from '../buildings/buildings.ts';
import { HOST, type HostType } from '../data/legion.ts';
import { ZTYPE } from '../data/zombies.ts';
import { hostStart } from '../legion/combat.ts';
import { enlist } from '../legion/wave.ts';
import { G } from '../sim/game-state.ts';
import { uHalt } from '../units/unit-orders.ts';
import { type Soldier, uClear, uSpawn } from '../units/units.ts';
import { Z, zClear, zIndex, zSpawn } from '../zombies/zombies.ts';
import { type Drill, SPOT } from './drill-fixture.ts';

const SQUAD = [0, -1.6, 1.6, -3, 3];
const TOUGH = 1e6;

function drill(unit: HostType, slot: number): Drill {
  let target: Soldier;
  let row = -1;
  let begun = false;
  // where a match has them stand: a blow by hand is struck from the edge of its reach
  const from = (range: number) => (range < 5 ? range - 0.1 : range * 0.92);
  let reach = from(unit.range);
  const far = Math.max(reach, ...unit.moves.map((m) => from(m.range ?? 0)));
  return {
    name: unit.name,
    moves: unit.moves.map((m) => ({ name: m.skill.name, seconds: m.duration + 1.4 })),
    view: [8 + unit.height * 2.4 + (far - reach) * 0.4, unit.height * 0.42, 0.5, 0.36, far * 0.45],
    enter() {
      if (!unit.site) return;
      const post = placeBuilding(unit.boss ? 'nest' : 'pool', SPOT.x - (unit.boss ? 11.5 : 6.5), SPOT.z - 7.5, true);
      post.host = slot;
      post.seen = true;
    },
    play(k) {
      reach = from(unit.moves[k].range ?? unit.range);
      zClear();
      uClear();
      const men = SQUAD.map((dz) => uSpawn('guardsman', SPOT.x + reach + Math.abs(dz) * 0.3, SPOT.z + dz));
      uHalt(men, 'hold');
      for (const s of men) {
        s.ai = false;
        s.yaw = s.pyaw = -Math.PI / 2;
      }
      target = men[0];
      row = zSpawn(unit.height >= 3 ? ZTYPE.fat : ZTYPE.walker, SPOT.x, SPOT.z);
      enlist(row, slot);
      Z.hp[row] = Z.mhp[row] = TOUGH;
      Z.yaw[row] = Z.pyaw[row] = Math.PI / 2;
      G.cohorts[Z.id[row]].ready = unit.moves.map((_, j) => (j <= k ? 0 : Number.MAX_VALUE));
      zIndex();
      begun = false;
      this.step?.();
    },
    step() {
      if (begun) return;
      hostStart(row, target, null);
      begun = G.cohorts[Z.id[row]].move >= 0;
    },
  };
}

export const legionDrills = (): Drill[] => HOST.map((unit, i) => drill(unit, i + 1));
