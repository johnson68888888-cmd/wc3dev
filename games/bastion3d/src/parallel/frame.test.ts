// Check both sides of a transfer. Decode into the older world after the worker has
// finished, so that matching fields cannot be an accidental read of worker state.
import { expect, test } from 'vitest';
import { SPIRES } from '../arcane/spires.ts';
import { BLD, placeBuilding } from '../buildings/buildings.ts';
import { kindred } from '../calamity/war-mind.ts';
import { lateSiege, lateStep } from '../dev/late-siege-fixture.ts';
import { freeNearFp, freshGame } from '../dev/test-fixtures.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { stateHash } from '../save/state-hash.ts';
import { CMD, type Cmd, command } from '../sim/commands.ts';
import { E, EV } from '../sim/events.ts';
import { newGame, sawDeplete } from '../sim/game.ts';
import { G } from '../sim/game-state.ts';
import { SIM_HZ, simStep } from '../sim/sim.ts';
import { TOWERS } from '../sky/roster.ts';
import { P } from '../units/proj-store.ts';
import { battleOf } from '../units/troop-state.ts';
import { SOL, soldierById, uSpawn } from '../units/units.ts';
import { fellTree, gBld, gCut, trees } from '../world/grid.ts';
import { Z, zRowOf } from '../zombies/zombies.ts';
import { Authority, followLog } from './authority.ts';
import { captureCheckpoint } from './checkpoint.ts';
import { BattleWriter, receiveFrame } from './frame.ts';
import type { BattleReply, Picture } from './protocol.ts';

function move(reply: BattleReply): Picture {
  if (reply.type !== 'picture') throw Error('Expected a picture');
  const bytes = reply.frame.bytes;
  const copy = structuredClone(reply, { transfer: [bytes] });
  expect(bytes.byteLength).toBe(0);
  return copy;
}
function data() {
  const live = (s: (typeof SOL)[number]) => ({ ...s, path: null, queue: s.queue.slice(0, s.qn) });
  return structuredClone({
    step: G.step,
    defences: BLD.map((b) => [b.id, b.hp, b.alive, b.aimYaw, b.hitT, b.garN]),
    siege: TOWERS.map((t) => [t.own, t.yaw, t.t, t.shots]),
    magic: SPIRES.map((t) => [t.id, t.t, t.charge, t.aim]),
    bosses: kindred().map((m) => [m.who, m.clip, m.x, m.z, m.hp]),
    troops: [live(SOL[0]), live(SOL[1]), live(SOL[SOL.length - 1])],
    warnings: G.troopWar.queue.filter((p) => p.type === 'burst' && p.seconds),
    horde: [Z.n, Z.x[0], Z.hp[11], Z.yaw[Z.n - 1], Z.px[15]],
    shots: P.save(),
  });
}
function start(a: Authority) {
  const before = stateHash();
  const checkpoint = captureCheckpoint();
  const start = a.dispatch({ type: 'start', save: checkpoint, lang: 'zh', god: false });
  expect(start.type === 'ready' && start.hash).toBe(before);
}
test('a busy worker and the original siege agree on hits, powers and the complete state', { timeout: 60000 }, () => {
  lateSiege({ enemies: 10000, soldiers: 1200, district: 'mixed', rows: 3, five: true, counter: true, wide: true });
  for (let k = 0; k < 55; k++) lateStep();
  EV.clear();
  const initial = saveGame();
  const ref: { events: Uint16Array; data: ReturnType<typeof data> }[] = [];
  for (let k = 0; k < 4; k++) {
    simStep(1 / SIM_HZ);
    ref.push({ events: EV.kind.slice(0, EV.n), data: data() });
    EV.clear();
  }
  const expected = stateHash();
  loadGame(initial);
  const authority = new Authority();
  start(authority);
  const pictures = ref.map(() => move(authority.dispatch({ type: 'turn', commands: [], step: true })));
  expect(stateHash()).toBe(expected);
  const save = authority.dispatch({ type: 'save', id: 1 });
  loadGame(initial);
  const first = SOL[0];
  const b = BLD[5];
  const tower = TOWERS[4];
  const spire = SPIRES[1];
  for (const [i, p] of pictures.entries()) {
    receiveFrame(p.frame);
    expect(data()).toEqual(ref[i].data);
    expect(EV.kind.slice(0, EV.n)).toEqual(ref[i].events);
    expect(SOL[0]).toBe(first);
    expect(BLD[5]).toBe(b);
    expect(TOWERS[4]).toBe(tower);
    expect(SPIRES[1]).toBe(spire);
    expect(zRowOf(Z.id[22], -1)).toBe(22);
    expect(soldierById(first.id)).toBe(first);
    EV.clear();
  }
  if (save.type !== 'save') throw Error('Missing save');
  loadGame(save.save);
  expect(stateHash()).toBe(expected);
});

test('recovery includes the last command at a paused step and logs only accepted input', () => {
  newGame(1, 777);
  const seed = captureCheckpoint();
  const ids = SOL.map((s) => s.id);
  const moveTo: Cmd = { t: 'order', kind: 'move', x: 5, z: 7, ids };
  const hold: Cmd = { t: 'halt', kind: 'hold', ids };
  expect(command(moveTo)).toBe('');
  simStep(1 / SIM_HZ);
  expect(command(hold)).toBe('');
  const hash = stateHash();
  const log = structuredClone([...CMD.log]);
  const a = new Authority();
  a.dispatch({ type: 'start', save: seed, lang: 'zh', god: false });
  followLog(1, log);
  expect(stateHash()).toBe(hash);
  expect(CMD.log).toHaveLength(2);
  const reply = move(
    a.dispatch({ type: 'turn', step: false, commands: [{ ...hold, ids: [] }, moveTo, { ...moveTo, queued: true }] }),
  );
  expect(reply.log.map((x) => x.step)).toEqual([1, 1]);
  expect(reply.errors).toHaveLength(1);
  expect(G.step).toBe(1);
  const file = a.dispatch({ type: 'replay', id: 2 });
  expect(file.type === 'replay' && file.file.log).toEqual([...log, ...reply.log]);
  const after = data();
  receiveFrame(reply.frame);
  expect(data()).toEqual(after);
});

test('new structures, soldiers, shields, felling and an event burst survive a buffer round trip', () => {
  newGame(1, 774);
  const start = saveGame();
  const writer = new BattleWriter();
  const tree = trees[4];
  fellTree(tree.c);
  const b = placeBuilding('wall', 0, 10, true);
  const s = uSpawn('ranger', 1, 8);
  const ward = battleOf(s);
  ward.shield = 42;
  ward.stacks = 3;
  for (let i = 0; i < 5000; i++) EV.emit(E.soldierHit, i, 2, -i, 41, s.id);
  const packet = writer.write(new ArrayBuffer(24));
  const p = structuredClone(packet, { transfer: [packet.bytes] });
  const live = EV.n;
  loadGame(start);
  receiveFrame(p);
  expect(EV.n).toBe(live);
  expect(EV.z[live - 1]).toBe(-4999);
  expect(EV.id[live - 1]).toBe(s.id);
  expect(soldierById(s.id)?.battle).toEqual(ward);
  expect(BLD[b.id].def.key).toBe('wall');
  expect(gBld[b.cells[0]]).toBe(b.id);
  expect(trees.some((t) => t.c === tree.c)).toBe(false);
});

test('the wood preview crosses the port only when the forest stock changes', () => {
  freshGame();
  G.rules = { ...G.rules, woodPerTree: 60 };
  const mill = placeBuilding('saw', ...freeNearFp('saw', 14, 10), true);
  expect(mill.woodRate).toBeGreaterThan(0);
  const first = mill.trees[0];
  const writer = new BattleWriter();
  const start = writer.write();
  expect(start.ground.harvest).toBe(true);
  const steady = writer.write();
  expect(steady.ground.harvest).toBe(false);
  sawDeplete();
  const after = writer.write();
  expect(after.ground.grid).toBe(false);
  expect(after.ground.harvest).toBe(true);
  expect(after.used - steady.used).toBe(gCut.byteLength);
  gCut[first] = 0;
  receiveFrame(after);
  expect(gCut[first]).toBe(mill.woodRate);
});
