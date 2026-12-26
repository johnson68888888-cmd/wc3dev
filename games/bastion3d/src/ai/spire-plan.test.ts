// The deputy raises the arcane towers once it holds their college: a spring first, the line within its reach.
import { beforeEach, expect, test } from 'vitest';
import { BLD, type Building, placeBuilding } from '../buildings/buildings.ts';
import { SPIRE } from '../data/arcane-lab.ts';
import { MAP_PRESETS } from '../data/map-presets.ts';
import { SPIRE_PLAN } from '../data/spire-plan.ts';
import { freeNearFp, runSim } from '../dev/test-fixtures.ts';
import { LAYER } from '../scenario/layer-gen.ts';
import { command } from '../sim/commands.ts';
import { HUMAN } from '../sim/faction.ts';
import { newGame } from '../sim/game.ts';
import { G, wallet } from '../sim/game-state.ts';
import { foundBaseAt } from '../world/found-base.ts';
import { CAMP } from '../world/grid.ts';
import { vExplored, vVisible } from '../world/vision.ts';
import { city, countBuildings } from './city-verbs.ts';
import { playerDeputy } from './control-state.ts';
import { DEPUTY_BRAIN } from './deputy.ts';
import { raiseSpires } from './spire-plan.ts';

const spires = (): Building[] => BLD.filter((b) => b.alive && b.def.spire);
const line = (): Building[] => spires().filter((b) => (SPIRE_PLAN.line as readonly string[]).includes(b.def.key));

beforeEach(() => {
  newGame(1, 4, { ...MAP_PRESETS.find((p) => p.id === 'endless_plains')?.map, fog: 'off' } as never);
  foundBaseAt(CAMP.x, CAMP.z, false);
  expect(command({ t: 'deputy', level: 4, on: true })).toBe('');
  for (let k = 0; k < SPIRE_PLAN.towers; k++)
    placeBuilding('tower', ...freeNearFp('tower', CAMP.x + (k % 2 ? 7 : -7), CAMP.z + (k < 2 ? 7 : -7)), true);
  placeBuilding('barracks', ...freeNearFp('barracks', CAMP.x, CAMP.z + 12), true);
});
/** Lets the deputy think `n` times with a full purse; what it orders is finished at once. */
function think(n: number, college: boolean): void {
  const a = playerDeputy().army;
  if (!a) throw Error('no commander');
  const at = LAYER.doc?.sites.findIndex((s) => s.appearance === 'arcane-college') ?? -1;
  for (let k = 0; k < n; k++) {
    wallet(HUMAN).gold = wallet(HUMAN).wood = 5000;
    a.city.gold = a.city.wood = 5000;
    playerDeputy().cursor = k;
    vVisible.fill(1);
    vExplored.fill(1);
    if (college) G.scn.own[at] = 1; // its guards would take it back
    DEPUTY_BRAIN.sense();
    countBuildings(true);
    city.recover = false; // no mill stands here
    raiseSpires();
    for (const b of spires()) if (!b.done) Object.assign(b, { prog: 1, done: true, hp: b.mhp });
    runSim(0.1);
  }
}
test('without the college it raises none', () => {
  think(30, false);
  expect(spires()).toHaveLength(0);
});
test('with the college it sets a spring among its towers, and the towers in its reach', () => {
  think(120, true);
  expect(line().length).toBeGreaterThanOrEqual(SPIRE_PLAN.spires[0]);
  const wells = spires().filter((b) => b.def.key === 'arcane-well');
  expect(wells).toHaveLength(1);
  const near = line().filter((b) => Math.hypot(b.x - wells[0].x, b.z - wells[0].z) <= SPIRE.T01.range);
  expect(near.length).toBeGreaterThanOrEqual(1);
  expect(spires().some((b) => b.def.key === 'doom-obelisk')).toBe(false);
});
