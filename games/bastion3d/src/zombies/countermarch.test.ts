// A damaged field boss is a persistent camp member, including across the transition to the wave.
import { expect, test } from 'vitest';
import { playerDeputy } from '../ai/control-state.ts';
import { hunt, planHunt } from '../ai/hunt.ts';
import { MAP_PRESETS } from '../data/map-presets.ts';
import { RECON } from '../data/recon.ts';
import { runSim } from '../dev/test-fixtures.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { stateHash } from '../save/state-hash.ts';
import { command } from '../sim/commands.ts';
import { CAMP_F, FLOW_F, HUMAN } from '../sim/faction.ts';
import { newGame } from '../sim/game.ts';
import { G } from '../sim/game-state.ts';
import { SOL, uSpawn } from '../units/units.ts';
import { findRecommendedBase } from '../world/found-base.ts';
import { vVisible } from '../world/vision.ts';
import { rallyChiefs } from './countermarch.ts';
import { applyWound } from './zombie-damage.ts';
import { Z, zRowOf, zWake } from './zombies.ts';

function chief() {
  const map = MAP_PRESETS.find((m) => m.id === 'iron_canyon')?.map;
  if (!map) throw Error('missing map');
  newGame(1, 4, map);
  const [x, z] = findRecommendedBase();
  expect(command({ t: 'foundBase', x, z })).toBe('');
  const c = G.camps.find((b) => b.chief);
  if (!c?.chief) throw Error('missing chief');
  return c.chief;
}
test('wake alone is harmless, a wounded survivor marches with the next actual wave only once', () => {
  const id = chief();
  const i = zRowOf(id, -1);
  zWake(i, false);
  rallyChiefs(1);
  expect(Z.f[i]).toBe(CAMP_F);
  const hp = Z.hp[i];
  applyWound(i, 100);
  const save = saveGame();
  const first = () => {
    expect(runSim(G.nextWave + 2, () => G.wave === 1)).toBe(true);
    const j = zRowOf(id, -1);
    expect(Z.f[j]).toBe(FLOW_F);
    expect(Z.hp[j]).toBe(hp - 100);
    expect(Z.wave[j]).toBe(1);
    const count = Z.n;
    rallyChiefs(2);
    expect(Z.n).toBe(count);
    expect(Z.wave[j]).toBe(1);
    return stateHash();
  };
  const hash = first();
  loadGame(save);
  expect(first()).toBe(hash);
}, 60000);
test('a slain chief never joins a later wave', () => {
  const i = zRowOf(chief(), -1);
  applyWound(i, Z.hp[i] + 1);
  rallyChiefs(1);
  expect(Z.wave[i]).toBe(0);
  expect(Z.f[i]).toBe(CAMP_F);
});
test('hunting parties reserve the town guard, approach only remembered ground in fog and recall at a breach', () => {
  chief();
  expect(command({ t: 'deputy', level: 4, on: true })).toBe('');
  const a = playerDeputy().army;
  if (!a) throw Error('no commander');
  for (let k = 0; k < RECON.huntTeam; k++) uSpawn('ranger', G.campX + 5, G.campZ + k, HUMAN);
  const t = a.patrol.hunt;
  vVisible.fill(0);
  planHunt(a);
  expect(t.target).toBe(-1);
  vVisible.fill(1);
  planHunt(a);
  expect(t.ids.length).toBeGreaterThanOrEqual(RECON.huntMin);
  expect(SOL.filter((s) => s.ai && s.f === HUMAN && !t.ids.includes(s.id)).length).toBeGreaterThanOrEqual(
    RECON.huntGuard,
  );
  const s = SOL.find((o) => o.id === t.ids[0]);
  if (!s) throw Error('no hunter');
  expect(hunt(a, s)).toBe(true);
  expect(s.order.target).toBe(t.target);
  vVisible.fill(0);
  const x = t.x;
  Z.x[zRowOf(t.target, -1)] += 4;
  planHunt(a);
  expect(hunt(a, s)).toBe(true);
  expect(s.order.kind).toBe('move');
  expect(t.x).toBe(x);
  a.breach = 1;
  planHunt(a);
  expect(t.ids).toHaveLength(0);
});
