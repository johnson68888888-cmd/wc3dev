// Landmark crews: one soldier for an unguarded landmark, a force that outguns the guards of a great hall.
import { expect, test } from 'vitest';
import { MAP_PRESETS } from '../data/map-presets.ts';
import { CLAIM } from '../data/recon.ts';
import { UDEF } from '../data/units.ts';
import { openGround, runSim } from '../dev/test-fixtures.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { stateHash } from '../save/state-hash.ts';
import { LAYER } from '../scenario/layer-gen.ts';
import { command } from '../sim/commands.ts';
import { CAMP_F, HUMAN } from '../sim/faction.ts';
import { newGame } from '../sim/game.ts';
import { G } from '../sim/game-state.ts';
import { SOL, uSpawn } from '../units/units.ts';
import { foundBaseAt } from '../world/found-base.ts';
import { CAMP } from '../world/grid.ts';
import { vVisible } from '../world/vision.ts';
import { Z, zRowOf } from '../zombies/zombies.ts';
import type { ArmyState } from './army-state.ts';
import { campPower } from './camp-power.ts';
import { claimSite, planClaim, raided } from './claim.ts';
import { playerDeputy } from './control-state.ts';

const hive = (): number => LAYER.doc?.sites.findIndex((s) => s.appearance === 'sky-hive') ?? -1;
const camp = () => G.camps.find((c) => c.hall === 'sky-hive') ?? (G.camps[-1] as never);
/** A city by day with `n` riflemen of its own; the hive is the one landmark it has found a way to. */
function start(n: number, wave = CLAIM.wave as number): ArmyState {
  newGame(1, 4, { ...MAP_PRESETS.find((p) => p.id === 'endless_plains')?.map, fog: 'off' } as never);
  foundBaseAt(CAMP.x, CAMP.z, false);
  expect(command({ t: 'deputy', on: true, level: 4 })).toBe('');
  const a = playerDeputy().army;
  if (!a) throw Error('no commander');
  G.wave = wave;
  G.nextWave = G.time + 600;
  G.popCap[HUMAN] += n * UDEF.ranger.pop;
  for (const s of SOL) if (!s.def.hero) s.alive = false;
  for (let k = 0; k < n; k++) uSpawn('ranger', (k % 8) - 4, 6 + Math.floor(k / 8));
  Object.assign(a.claim, { wave, ways: LAYER.sites.map((_, k) => (k === hive() ? 60 : 9999)) });
  return a;
}
const crew = (a: ArmyState) => SOL.filter((s) => a.claim.ids.includes(s.id));

test('a hall is rated by the guards that really keep it, and a thin army leaves it alone', () => {
  expect(start(4).claim.site).toBe(-1);
  const plain = { ...camp(), hall: undefined };
  expect(campPower(camp())).toBeGreaterThan(campPower(plain));
  const a = start(4);
  planClaim(a);
  expect(a.claim.site).toBe(-1);
});
test('once its guards are gone one soldier goes, unless too few are home', () => {
  const a = start(CLAIM.home + 2);
  camp().left = 0;
  planClaim(a);
  expect(a.claim).toMatchObject({ site: hive(), raid: false });
  expect(a.claim.ids).toHaveLength(1);
  const b = start(CLAIM.home);
  camp().left = 0;
  planClaim(b);
  expect(b.claim.site).toBe(-1);
});
test('nobody leaves the growing town in the first waves', () => {
  const a = start(CLAIM.home + 2, CLAIM.wave - 1);
  camp().left = 0;
  planClaim(a);
  expect(a.claim.site).toBe(-1);
});
test('a landmark of ours needs nobody', () => {
  const a = start(CLAIM.home + 2);
  camp().left = 0;
  planClaim(a);
  G.scn.own[hive()] = 1;
  planClaim(a);
  expect(a.claim.ids).toHaveLength(0);
});
test('a strong army raids from its wave on, keeps its share home and turns back at a breach', () => {
  const early = start(90, CLAIM.wave - 1);
  planClaim(early);
  expect(early.claim.site).toBe(-1);
  const a = start(90);
  planClaim(a);
  expect(a.claim).toMatchObject({ site: hive(), raid: true });
  expect(raided(a)).toBe(G.camps.indexOf(camp()));
  expect(a.claim.ids.length).toBeLessThanOrEqual(90 * (1 - CLAIM.keep) + 1);
  a.breach = 0;
  planClaim(a);
  expect(a.claim.ids).toHaveLength(0);
});
test('a gathered raid shoots at a sleeping guard by name', () => {
  const a = start(90);
  planClaim(a);
  const { x, z } = LAYER.sites[hive()];
  openGround(x, z, 6);
  for (const s of crew(a)) Object.assign(s, { x, z: z + 5 });
  a.claim.met = true;
  vVisible.fill(1);
  planClaim(a);
  const row = zRowOf(a.claim.foe, -1);
  expect(Z.f[row]).toBe(CAMP_F);
  const [s] = crew(a);
  expect(claimSite(a, s)).toBe(true);
  expect(s.order).toMatchObject({ kind: 'target', target: a.claim.foe });
});
test('a raid under way goes on from a save', () => {
  const a = start(90);
  planClaim(a);
  expect(a.claim.raid).toBe(true);
  runSim(4);
  const save = saveGame();
  runSim(6);
  const hash = stateHash();
  loadGame(save);
  runSim(6);
  expect(stateHash()).toBe(hash);
});
