// The deputy raises the forge's machines only as far as its grid feeds them, and starts overloaders in a fight.
import { beforeEach, expect, test } from 'vitest';
import { BLD, type Building, placeBuilding } from '../buildings/buildings.ts';
import { BATTERY } from '../data/batteries.ts';
import { MAP_PRESETS } from '../data/map-presets.ts';
import { MECH_PLAN } from '../data/mech-plan.ts';
import { GUN_KEYS } from '../data/sky-grid.ts';
import { ZTYPE } from '../data/zombies.ts';
import { freeNearFp, runSim } from '../dev/test-fixtures.ts';
import { LAYER } from '../scenario/layer-gen.ts';
import { command } from '../sim/commands.ts';
import { HUMAN } from '../sim/faction.ts';
import { newGame } from '../sim/game.ts';
import { G, wallet } from '../sim/game-state.ts';
import { gridNow, worksOf } from '../sky/grid.ts';
import { foundBaseAt } from '../world/found-base.ts';
import { CAMP } from '../world/grid.ts';
import { vExplored, vVisible } from '../world/vision.ts';
import { zIndex, zSpawn } from '../zombies/zombies.ts';
import { city, countBuildings, counts } from './city-verbs.ts';
import { playerDeputy } from './control-state.ts';
import { DEPUTY_BRAIN } from './deputy.ts';
import { raiseMachines } from './mech-plan.ts';
import { OWN } from './own-view.ts';

const guns = (): Building[] => BLD.filter((b) => b.alive && (GUN_KEYS as readonly string[]).includes(b.def.key));
function hold(site: string): void {
  G.scn.own[LAYER.doc?.sites.findIndex((s) => s.appearance === site) ?? -1] = 1;
}
beforeEach(() => {
  newGame(1, 4, { ...MAP_PRESETS.find((p) => p.id === 'endless_plains')?.map, fog: 'off' } as never);
  foundBaseAt(CAMP.x, CAMP.z, false);
  expect(command({ t: 'deputy', level: 4, on: true })).toBe('');
  for (let k = 0; k < MECH_PLAN.towers; k++)
    placeBuilding('tower', ...freeNearFp('tower', CAMP.x + (k % 2 ? 7 : -7), CAMP.z + (k < 2 ? 7 : -7)), true);
  placeBuilding('barracks', ...freeNearFp('barracks', CAMP.x, CAMP.z + 12), true);
  vVisible.fill(1);
  vExplored.fill(1);
});
/** Lets the deputy think `n` times with a full purse; what it orders is finished at once. */
function think(n: number, held: readonly string[] = []): void {
  const a = playerDeputy().army;
  if (!a) throw Error('no commander');
  for (let k = 0; k < n; k++) {
    wallet(HUMAN).gold = wallet(HUMAN).wood = 5000;
    a.city.gold = a.city.wood = 5000;
    playerDeputy().cursor = k;
    vVisible.fill(1);
    held.forEach(hold); // their guards would take them back
    DEPUTY_BRAIN.sense();
    countBuildings(true);
    city.recover = false; // no mill stands here
    raiseMachines();
    for (const b of BLD) if (b.def.mech && !b.done) Object.assign(b, { prog: 1, done: true, hp: b.mhp });
    runSim(0.1);
  }
}
test('without the workshop it raises none', () => {
  think(30);
  expect(BLD.some((b) => b.def.mech)).toBe(false);
});
test('with all rights it feeds the grid first, and everything it raised runs', () => {
  G.scn.emperorFell = 1;
  think(150, ['sky-works', 'sky-shrine']);
  expect(guns().length).toBeGreaterThanOrEqual(4);
  const { made, asked, cut } = gridNow();
  expect(asked).toBeLessThanOrEqual(made);
  expect(cut).toBe(0);
  expect(BLD.some((b) => b.def.key === 'aegis-spire')).toBe(true);
});
test('it puts money by for the next machine only once the ordinary guns are complete', () => {
  const purse = (towers: number): number => {
    hold('sky-works');
    countBuildings(true);
    counts.tower = towers;
    city.recover = false;
    playerDeputy().cursor = 1; // no order this think
    Object.assign(OWN, { gold: 150, wood: 500 });
    raiseMachines();
    return OWN.gold;
  };
  G.wave = 9;
  expect(purse(MECH_PLAN.towers)).toBe(150);
  expect(purse(BATTERY.human[4])).toBe(0);
});
test('it starts an overloader when the towers round it fight', () => {
  for (const s of ['sky-works', 'sky-shrine']) hold(s);
  const over = placeBuilding('overloader', ...freeNearFp('overloader', CAMP.x + 14, CAMP.z), true);
  const [p, q] = [-6, 6].map((dz) =>
    placeBuilding('thunder-spire', ...freeNearFp('thunder-spire', over.x - 1, over.z + dz * 1.5), true),
  );
  placeBuilding('storm-reactor', ...freeNearFp('storm-reactor', CAMP.x - 14, CAMP.z), true);
  runSim(0.5);
  DEPUTY_BRAIN.sense();
  expect(worksOf(over)?.rush).toBe(0);
  for (let k = 0; k < 8; k++) zSpawn(ZTYPE.fat, (p.x + q.x) / 2 + k / 4, (p.z + q.z) / 2);
  zIndex();
  for (let k = 0; k < 60 && !worksOf(over)?.rush; k++) {
    vVisible.fill(1);
    runSim(0.1);
    DEPUTY_BRAIN.sense();
  }
  expect(worksOf(over)?.rush).toBeGreaterThan(0);
});
