// Ownership and command routing, including unit coverage under the future scope without enabling a unit brain.
import { expect, test } from 'vitest';
import { BLD, bDestroy, placeBuilding } from '../buildings/buildings.ts';
import { repairCost } from '../buildings/repair.ts';
import { DEPUTY, IDLE_SECONDS } from '../data/ai.ts';
import { FACTION } from '../data/factions.ts';
import { POT0 } from '../data/hero.ts';
import { WALL_UP } from '../data/upgrades.ts';
import { dummy, findSpot, freshGame, runSim, withHero } from '../dev/test-fixtures.ts';
import { groupRecall, groupStore, groupsClear, sel, selClear, subCycle } from '../input/selection.ts';
import { armySoldiers } from '../input/selection-quick.ts';
import { stateHash } from '../save/state-hash.ts';
import { CMD, type Cmd, command } from '../sim/commands.ts';
import { E, EV } from '../sim/events.ts';
import { HUMAN } from '../sim/faction.ts';
import { G, wallet } from '../sim/game-state.ts';
import { SIM_HZ } from '../sim/sim.ts';
import { SOL, uSpawn } from '../units/units.ts';
import { zId } from '../zombies/zombies.ts';
import { playerDeputy } from './control-state.ts';
import { issue } from './issue.ts';

function full(): void {
  playerDeputy().scope = 'all';
  expect(command({ t: 'deputy', on: true })).toBe('');
}
const giveBack = (): void => {
  expect(command({ t: 'ctl', ids: 'all', ai: true })).toBe('');
};

test('deputy off: normal commands work, no takeover or timers, and turning on then off restores the hash', () => {
  freshGame();
  const b = placeBuilding('barracks', ...findSpot('barracks'), true);
  expect(command({ t: 'rally', id: b.id, x: 2, z: 3 })).toBe('');
  expect(command({ t: 'halt', ids: [SOL[0].id], kind: 'hold' })).toBe('');
  expect(playerDeputy()).toMatchObject({ held: [], announced: false });
  expect(command({ t: 'ctl', ids: 'all', ai: true })).toBe('noControl');
  const off = stateHash();
  command({ t: 'deputy', on: true });
  expect(BLD.every((o) => o.ai)).toBe(true);
  expect(SOL.every((s) => !s.ai)).toBe(true);
  expect(command({ t: 'ctl', ids: { units: [SOL[0].id] }, ai: true })).toBe('noControl');
  command({ t: 'deputy', on: false });
  expect(stateHash()).toBe(off);
  expect(SOL[0].order.kind).toBe('hold');
});

test('new entities follow scope, foreign buildings stay out and changing settings never steals a takeover', () => {
  freshGame();
  const foreign = placeBuilding('wall', ...findSpot('wall'), true, FACTION.horde);
  command({ t: 'deputy', on: true });
  const b = placeBuilding('tower', ...findSpot('tower'), true);
  expect([foreign.ai, b.ai, uSpawn('ranger', 1, 2).ai]).toEqual([false, true, false]);
  expect(command({ t: 'ctl', ids: { buildings: [foreign.id] }, ai: true })).toBe('noControl');
  expect(command({ t: 'ctl', ids: { buildings: [b.id] }, ai: false })).toBe('');
  command({ t: 'deputy', on: true, keep: 0 });
  expect(b.ai).toBe(false);
  command({ t: 'deputy', on: false });
  expect(playerDeputy().held).toHaveLength(0);
  expect(BLD.some((x) => x.ai)).toBe(false);
});

test('the AI cannot command player buildings, soldiers, or change control; a mixed order fails atomically', () => {
  freshGame();
  const b = placeBuilding('barracks', ...findSpot('barracks'), true);
  const rally: Cmd = { t: 'rally', id: b.id, x: 3, z: 4 };
  expect(issue(rally)).toBe('playerControl');
  full();
  expect(issue(rally)).toBe('');
  expect(command(rally)).toBe('');
  const s = uSpawn('ranger', 3, 3);
  expect(s.ai).toBe(true);
  command({ t: 'halt', ids: [s.id], kind: 'stop' });
  const before = stateHash();
  expect(issue({ t: 'train', id: b.id, unit: 'ranger' })).toBe('playerControl');
  expect(issue({ t: 'halt', ids: [SOL[0].id, s.id], kind: 'hold' })).toBe('playerControl');
  expect(issue({ t: 'ctl', ids: 'all', ai: true })).toBe('playerControl');
  expect(issue({ t: 'deputy', on: false })).toBe('playerControl');
  expect(stateHash()).toBe(before);
});

test('selection, F2, groups and Tab never take control; group orders take all named units and announce once', () => {
  freshGame();
  full();
  const extra = uSpawn('sniper', 6, 4);
  const before = stateHash();
  selClear();
  for (const s of armySoldiers()) sel.units.add(s);
  expect(groupStore(0, false)).toBe(true);
  selClear();
  expect(groupRecall(0)).toBe(true);
  expect(subCycle(1)).toBe(true);
  expect(stateHash()).toBe(before);
  const ids = [...sel.units].map((s) => s.id);
  selClear();
  groupsClear();
  const other = uSpawn('ranger', 7, 7);
  const zid = zId(dummy(12, 10));
  const orders: Cmd[] = [
    { t: 'order', kind: 'move', ids, x: 8, z: 7 },
    { t: 'order', kind: 'attack', ids, x: 8, z: 7 },
    { t: 'order', kind: 'patrol', ids, x: 8, z: 7 },
    { t: 'attack', ids, zid },
    { t: 'halt', kind: 'stop', ids },
    { t: 'halt', kind: 'hold', ids },
  ];
  EV.clear();
  for (const c of orders) {
    expect(command(c)).toBe('');
    expect(SOL.filter((s) => s.ai)).toEqual([other]);
    expect(extra.ai).toBe(false);
    giveBack();
  }
  expect(Array.from(EV.kind.slice(0, EV.n)).filter((k) => k === E.takeover)).toHaveLength(1);
  expect(SOL[0].order.kind).toBe('hold');
});

test('manual takeover stops a moving unit and clears its queue; returning it leaves the current order alone', () => {
  freshGame();
  full();
  const s = SOL[0];
  const units = [s.id];
  const move: Cmd = { t: 'order', kind: 'move', x: 15, z: 10, ids: units };
  expect(issue(move)).toBe('');
  expect(issue({ ...move, queued: true })).toBe('');
  expect(s.qn).toBe(1);
  expect(command({ t: 'ctl', ids: { units }, ai: false })).toBe('');
  expect([s.ai, s.order.kind, s.qn, s.path, playerDeputy().announced]).toEqual([false, 'stop', 0, null, false]);
  expect(command(move)).toBe('');
  giveBack();
  expect([s.ai, s.order.kind]).toEqual([true, 'move']);
  expect(CMD.log.at(-1)?.cmd.t).toBe('ctl');
});

test('hero learning, casting, buying, taking off, equipping and selling address the hero implicitly', () => {
  const { hero, shop } = withHero();
  wallet(HUMAN).gold = 1500;
  full();
  const cast: Cmd = { t: 'cast', skill: 'pierce', x: hero.x + 5, z: hero.z };
  expect(command(cast)).toBe('notLearned');
  expect(hero.ai).toBe(true);
  const orders: Cmd[] = [
    { t: 'learn', skill: 'pierce' },
    cast,
    { t: 'buy', item: 'potion' },
    { t: 'moveItem', from: POT0, to: POT0 + 1 },
    { t: 'moveItem', from: POT0 + 1, to: POT0 },
    { t: 'sell', slot: POT0 },
  ];
  for (const c of orders) {
    expect(command(c)).toBe('');
    expect([hero.ai, shop.ai]).toEqual([false, true]);
    expect(issue(c)).toBe('playerControl');
    giveBack();
  }
});

test('garrison only takes over the building and soldiers that can enter, unloading takes over the building', () => {
  const { hero } = withHero();
  full();
  const b = BLD[0];
  const s = SOL[0];
  const enter: Cmd = { t: 'garrison', id: b.id, ids: [hero.id, s.id] };
  expect(command(enter)).toBe('');
  expect([b.ai, s.ai, hero.ai]).toEqual([false, false, true]);
  expect(issue(enter)).toBe('playerControl');
  expect(runSim(12, () => b.garN > 0)).toBe(true);
  giveBack();
  expect(command({ t: 'unload', id: b.id })).toBe('');
  expect(b.ai).toBe(false);
});

test('a building lost under player control leaves no rebuild request or live timer', () => {
  freshGame();
  command({ t: 'deputy', on: true });
  const b = placeBuilding('tower', ...findSpot('tower'), true);
  command({ t: 'ctl', ids: { buildings: [b.id] }, ai: false });
  bDestroy(b);
  runSim(1 / SIM_HZ);
  expect(playerDeputy()).toMatchObject({ held: [], ruins: [] });
});

test('train, cancel and rally take over only the building, preserving queued recruits', () => {
  freshGame(true);
  full();
  const b = placeBuilding('barracks', ...findSpot('barracks'), true);
  const id = b.id;
  const train: Cmd = { t: 'train', id, unit: 'ranger' };
  expect(issue(train)).toBe('');
  expect(command(train)).toBe('');
  expect(b.ai).toBe(false);
  giveBack();
  expect(command({ t: 'cancelTrain', id, index: 1 })).toBe('');
  expect(b.ai).toBe(false);
  giveBack();
  const s = uSpawn('ranger', 6, 7);
  expect(command({ t: 'rally', id, x: 1, z: 1, unit: s.id })).toBe('');
  expect([b.ai, s.ai, b.queue]).toEqual([false, true, ['ranger']]);
  expect(command({ t: 'demolish', id })).toBe('');
  expect([b.ai, b.alive]).toEqual([false, false]);
});

test('demolition takes over before removal; a wall upgrade protects every paid segment and AI checks the run', () => {
  freshGame();
  full();
  const walls = [0, 1, 2].map((i) => placeBuilding('wall', 6.5 + i, -12.5, true));
  const upgrade: Cmd = { t: 'upgrade', id: walls[0].id };
  command({ t: 'ctl', ids: { buildings: [walls[1].id] }, ai: false });
  expect(issue(upgrade)).toBe('playerControl');
  giveBack();
  wallet(HUMAN).gold = WALL_UP.gold * 2;
  expect(command(upgrade)).toBe('');
  expect(walls.map((w) => w.ai)).toEqual([false, false, true]);
  expect(command({ t: 'demolish', id: walls[2].id })).toBe('');
  expect(walls[2].ai).toBe(false);
});

test('repair-all borrows only paid buildings until done, even with auto-return disabled', () => {
  freshGame();
  command({ t: 'deputy', on: true, delay: 'never' });
  const houses = [0, 1].map(() => placeBuilding('house', ...findSpot('house'), true));
  const [a, b] = houses;
  a.hp *= 0.2;
  b.hp *= 0.4;
  wallet(HUMAN).wood = repairCost(a)?.wood ?? 0;
  expect(command({ t: 'repair', all: true, ids: [b.id, a.id] })).toBe('');
  expect([a.ai, b.ai, b.rep]).toEqual([false, true, 0]);
  expect(a.rep).toBeGreaterThan(0);
  expect(runSim(30, () => !a.rep)).toBe(true);
  expect(a.ai).toBe(true);
});

test('repair-all does not force a return of a building held before or taken over again during repair', () => {
  freshGame();
  command({ t: 'deputy', on: true, delay: 'never' });
  const a = placeBuilding('house', ...findSpot('house'), true);
  const b = placeBuilding('barracks', ...findSpot('barracks'), true);
  a.hp *= 0.5;
  b.hp *= 0.5;
  command({ t: 'ctl', ids: { buildings: [a.id] }, ai: false });
  expect(command({ t: 'repair', all: true, ids: [a.id, b.id] })).toBe('');
  expect(command({ t: 'rally', id: b.id, x: 1, z: 1 })).toBe('');
  expect(runSim(30, () => !a.rep && !b.rep)).toBe(true);
  expect([a.ai, b.ai]).toEqual([false, false]);
});

test('a second hit after a manual repair stays with the player through the entire idle delay', () => {
  freshGame();
  command({ t: 'deputy', on: true, keep: 0 });
  const b = placeBuilding('tower', ...findSpot('tower'), true);
  b.hp *= 0.2;
  expect(command({ t: 'repair', ids: [b.id] })).toBe('');
  expect(b.ai).toBe(false);
  expect(runSim(30, () => !b.rep)).toBe(true);
  b.hp *= 0.2;
  const start = G.step;
  expect(runSim(IDLE_SECONDS.building + 1, () => b.ai)).toBe(true);
  expect(G.step - start).toBe(IDLE_SECONDS.building * SIM_HZ);
  expect(b.rep).toBe(0);
  runSim(DEPUTY.think + 0.1);
  expect(b.rep).toBeGreaterThan(0);
});
