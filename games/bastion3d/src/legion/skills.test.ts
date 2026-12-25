// The elites' and troops' own skills: whom they reach and what they leave.
import { beforeEach, expect, test } from 'vitest';
import { ELITE_PASSIVE } from '../data/host-skills.ts';
import { HOST } from '../data/legion.ts';
import { ZTYPE } from '../data/zombies.ts';
import { freshGame } from '../dev/test-fixtures.ts';
import { castCheck } from '../heroes/hero-skills.ts';
import { G } from '../sim/game-state.ts';
import { simStep } from '../sim/sim.ts';
import { solIndex } from '../units/soldier-grid.ts';
import { type Soldier, uSpawn } from '../units/units.ts';
import { woundStep } from '../units/wounds.ts';
import { CELL, gBlock } from '../world/grid.ts';
import { applyWound } from '../zombies/zombie-damage.ts';
import { Z, zSpawn } from '../zombies/zombies.ts';
import { hostStart, hostStep } from './combat.ts';
import { paceOf } from './pace.ts';
import { criesStep, hostReach, leapEnd } from './skills.ts';
import { enlist } from './wave.ts';

const DT = 1 / 30;
const slotOf = (id: string): number => HOST.findIndex((u) => u.id === id) + 1;
let row = -1;
function field(): void {
  freshGame(true);
  // open ground everywhere: the command centre stands where the actor does
  gBlock.fill(CELL.free);
}
beforeEach(field);

function actor(id: string): number {
  row = zSpawn(ZTYPE.walker, 0, 0, true, 6);
  enlist(row, slotOf(id));
  return row;
}
function man(x: number, z: number): Soldier {
  const s = uSpawn('guardsman', x, z);
  s.hp = 400;
  solIndex();
  return s;
}
/** Row casts the skill named, and only it, at s; every second of it runs. */
function play(name: string, s: Soldier): void {
  const unit = HOST[Z.host[row] - 1];
  const k = unit.moves.findIndex((m) => m.skill.name === name);
  const state = G.cohorts[Z.id[row]];
  state.ready = unit.moves.map((_, j) => (j === k ? 0 : 1e9));
  hostStart(row, s, null);
  expect(state.move, name).toBe(k);
  for (let t = 0; t < unit.moves[k].duration + DT; t += DT) {
    G.time += DT;
    hostStep(row, DT, false);
  }
  expect(state.move).toBe(-1);
}

test('the chain reaches past the axe and drags one man in', () => {
  actor('E02');
  const [far, beside] = [man(0, 8), man(1, 8.3)];
  expect(hostReach(row)).toBe(9);
  play('铆链拖行', far);
  expect(far.shoveZ).toBeLessThan(0);
  expect(far.daze).toBeGreaterThan(0);
  expect(beside.hp).toBe(400);
});
test('the beheading strikes a dying man twice as hard', () => {
  const lost = [1, 0.3].map((share) => {
    field();
    actor('E02');
    const s = man(0, 3.5);
    s.def = { ...s.def, hp: 4000 };
    const was = share * 4000;
    s.hp = was;
    play('断头斩', s);
    return was - s.hp;
  });
  expect(lost[1]).toBeCloseTo(lost[0] * 2, 3);
});
test('the pounce lands beside the farthest man in reach and opens a wound', () => {
  actor('E04');
  const [near, far] = [man(0, 4), man(3, 7)];
  play('血影扑袭', near);
  expect(Math.hypot(Z.x[row] - far.x, Z.z[row] - far.z)).toBeCloseTo(leapEnd(HOST[slotOf('E04') - 1], far), 2);
  expect(far.bleed).toBeGreaterThan(0);
  const hp = far.hp;
  for (let t = 0; t < 1; t += DT) woundStep(far, DT);
  expect(far.hp).toBeLessThan(hp);
  Z.tgt[row] = far.slot;
  expect(paceOf(row, 1)).toBeCloseTo(HOST[Z.host[row] - 1].speed * ELITE_PASSIVE.scent, 5);
});
test('the howl drives runners on, not walkers', () => {
  actor('E04');
  const [runner, walker] = [ZTYPE.runner, ZTYPE.walker].map((k) => zSpawn(k, 3, -3, true, 6));
  play('猎嚎', man(0, 2));
  expect(paceOf(runner, 2)).toBeCloseTo(2 * ELITE_PASSIVE.howl.pace, 5);
  expect(paceOf(walker, 2)).toBe(2);
});
test('the wail covers the fan before her, not her back', () => {
  actor('E06');
  const [front, back] = [man(0, 6), man(0, -3)];
  play('裂音哀嚎', front);
  expect(front.hp).toBeLessThan(400);
  expect(front.bind).toBeGreaterThan(0);
  expect(back.hp).toBe(400);
});
test('three blades of sound pass through a whole file of men', () => {
  actor('E06');
  const file = [man(0, 3), man(0, 5), man(0, 7)];
  play('碎魂音刃', file[1]);
  const lost = file.map((s) => 400 - s.hp);
  expect(lost[0]).toBeGreaterThan(0);
  expect(lost[2]).toBeCloseTo(lost[0], 5);
});
test('the dirge silences the hero', () => {
  actor('E06');
  const hero = uSpawn('hero', 2, 2);
  G.hero.slot = hero.slot;
  solIndex();
  play('寂灭之歌', hero);
  expect(hero.hush).toBeGreaterThan(0);
  expect(castCheck('pierce', 0, 5)).not.toBe('');
});
test('the siren dies with a cry; the guard hardens as it bleeds', () => {
  actor('E06');
  const s = man(0, 3);
  applyWound(row, 1e6);
  criesStep();
  expect(s.hp).toBeLessThan(400);
  actor('E02');
  Z.hp[row] = Z.mhp[row] / 2;
  const was = Z.hp[row];
  applyWound(row, 10);
  expect(was - Z.hp[row]).toBeCloseTo(10 * (1 - ELITE_PASSIVE.hide / 2), 3);
});
test.each([
  ['U01', '负城震击', (s: Soldier) => s.shoveZ > 0],
  ['U04', '裂土合钳', (s: Soldier) => s.daze > 0 && Math.hypot(Z.x[row] - s.x, Z.z[row] - s.z) < 1.9],
  ['U05', '绯月缝魂', (s: Soldier) => s.daze > 0],
  ['S02', '错臂撕扯', (s: Soldier) => s.sunderBy === 6],
  ['S04', '追猎扑咬', (s: Soldier) => s.daze > 0],
  ['S06', '左右连击', (s: Soldier) => s.daze > 0],
] as const)('%s leaves its mark: %s', (id, name, marked) => {
  actor(id);
  const s = man(0, Math.min(5, HOST[slotOf(id) - 1].moves[1].range ?? HOST[slotOf(id) - 1].range));
  play(name, s);
  expect(marked(s)).toBe(true);
});
test.each([
  ['U02', '腐液轰击'],
  ['U06', '引魂召火'],
])('%s leaves danger on the ground', (id, name) => {
  actor(id);
  const s = man(0, 5);
  play(name, s);
  const hp = s.hp;
  for (let t = 0; t < 4; t += DT) {
    G.time += DT;
    hostStep(row, DT, false);
  }
  expect(s.hp).toBeLessThan(hp);
  expect(G.cohorts[Z.id[row]].after).toHaveLength(0);
});
test('a dying cast in a running game ends without trace', () => {
  actor('U02');
  G.cohorts[Z.id[row]].after.push({ x: 0, z: 0, time: G.time + 1, r: 2, amount: 5 });
  applyWound(row, 1e6);
  simStep(DT);
  expect(G.cohorts[Z.id[row]]).toBeUndefined();
});
