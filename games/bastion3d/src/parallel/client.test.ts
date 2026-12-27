// The host clock stays on the main realm. Control the port so pause, double buffering, cancellation
// and failure during a command have a deterministic order, including replies queued in a previous match.
import { createStepLoop } from '@wc3dev/core';
import { afterEach, expect, it, vi } from 'vitest';
import { WATCH } from '../data/settings.ts';
import { stateHash } from '../save/state-hash.ts';
import { CMD, command, routeInput } from '../sim/commands.ts';
import { newGame } from '../sim/game.ts';
import { G } from '../sim/game-state.ts';
import { SIM_HZ, simStep } from '../sim/sim.ts';
import { SOL } from '../units/units.ts';
import { Authority } from './authority.ts';
import { captureCheckpoint } from './checkpoint.ts';
import { BattleClient } from './client.ts';
import { BattleWriter } from './frame.ts';
import type { BattleReply, BattleRequest, Turn } from './protocol.ts';

class Port {
  pending: BattleRequest[] = [];
  terminated = false;
  onmessage?: (e: { data: BattleReply }) => void;
  onmessageerror?: () => void;
  postMessage(message: BattleRequest, transfer: Transferable[] = []) {
    this.pending.push(structuredClone(message, { transfer }));
  }
  emit(data: BattleReply) {
    this.onmessage?.({ data });
  }
  turn(): Turn {
    const t = this.pending.shift();
    if (t?.type !== 'turn') throw Error('Missing turn');
    return t;
  }
  terminate() {
    this.terminated = true;
  }
}
function session(paused?: () => boolean) {
  newGame(1, 8123);
  const port = new Port();
  const loop = createStepLoop(SIM_HZ);
  const hooks = {
    paused,
    recovered: vi.fn(),
    present: vi.fn(),
    changed: vi.fn(),
    refuse: vi.fn(),
    local: vi.fn(simStep),
  };
  const client = new BattleClient(hooks, port as unknown as Worker);
  expect(port.pending.shift()?.type).toBe('prepare');
  port.emit({ type: 'prepared' });
  expect(port.pending.shift()?.type).toBe('start');
  expect(client.phase).toBe('switching');
  const ready = (hash = stateHash()) => port.emit({ type: 'ready', step: G.step, logged: CMD.log.length, hash });
  return { client, port, loop, hooks, ready };
}
afterEach(() => {
  routeInput();
  vi.restoreAllMocks();
});

it('takes clicks while switching, confirms only accepted ones and cancels requests on leaving', async () => {
  const { port, client, hooks, ready } = session();
  const accepted = vi.fn();
  const refused = vi.fn();
  const c = { t: 'halt' as const, ids: [SOL[0].id], kind: 'hold' as const };
  expect(command(c, accepted)).toBe('');
  expect(command({ ...c }, refused)).toBe('');
  const save = client.save();
  const replay = client.replay();
  expect(port.pending).toHaveLength(0);
  ready();
  expect(port.pending.map((p) => p.type)).toEqual(['turn', 'save', 'replay']);
  const turn = port.turn();
  expect(turn.step).toBe(false);
  expect(turn.commands).toEqual([c, c]);
  expect(accepted).not.toHaveBeenCalled();
  const writer = new BattleWriter();
  port.emit({
    type: 'picture',
    step: false,
    frame: structuredClone(writer.write()),
    log: [{ cmd: c, step: G.step }],
    errors: [{ index: 1, reason: 'busy' }],
  });
  expect(accepted).toHaveBeenCalledOnce();
  expect(refused).not.toHaveBeenCalled();
  expect(hooks.refuse).toHaveBeenCalledWith('busy');
  expect(CMD.log).toHaveLength(1);
  const late = port.onmessage;
  client.close();
  expect(await save).toBeNull();
  expect(await replay).toBeNull();
  expect(port.terminated).toBe(true);
  late?.({ data: { type: 'prepared' } });
  expect(client.phase).toBe('closed');
});

it.each([1, 3])('keeps two buffers and bounds in-flight work with a backlog at %dx', (speed) => {
  const { client, port, loop, ready } = session();
  ready();
  const writer = new BattleWriter();
  client.tick(loop, 0.25, speed);
  const returned: ArrayBuffer[] = [];
  for (let i = 0; i < 5; i++) {
    const two = speed === 1 ? i < 3 : i < 4;
    expect(port.pending).toHaveLength(two ? 2 : 1);
    const { step, reuse } = port.turn();
    expect(step).toBe(true);
    expect(!!reuse).toBe(i >= 2);
    if (i >= 2) expect(returned[i - 2].byteLength).toBe(0);
    G.step++;
    const p = structuredClone(writer.write(reuse));
    returned.push(p.bytes);
    port.emit({ type: 'picture', step, frame: p, log: [], errors: [] });
  }
  expect(port.pending).toHaveLength(0);
  expect(client.stats.frames).toBe(5);
  client.close();
});

it.each(['tick', 'focus'])('pauses catch-up on %s, keeping files and clicks in issue order', async (pause) => {
  let stopped = false;
  const { port, client, loop, ready } = session(() => stopped);
  ready();
  const writer = new BattleWriter();
  client.tick(loop, 0.25, 3);
  if (pause === 'tick') client.tick(loop, 0, 0);
  else stopped = true; // A hidden tab can stop drawing frames altogether.
  const c = { t: 'halt' as const, ids: [SOL[0].id], kind: 'hold' as const };
  const ack = vi.fn();
  expect(command(c, ack)).toBe('');
  const save = client.save();
  const d = { ...c, ids: [...c.ids] };
  expect(command(d, ack)).toBe('');
  const replay = client.replay();
  expect(port.pending.map((p) => p.type)).toEqual(['turn', 'turn']);
  for (let i = 0; i < 4; i++) {
    const { step, reuse, commands } = port.turn();
    expect(step).toBe(i < 2);
    expect(commands).toEqual(step ? [] : [c]);
    if (step) G.step++;
    else expect(port.pending.shift()?.type).toBe(i === 2 ? 'save' : 'replay');
    port.emit({ type: 'picture', step, frame: structuredClone(writer.write(reuse)), errors: [], log: [] });
  }
  expect(ack).toHaveBeenCalledTimes(2);
  expect(client.stats.steps).toBe(2);
  expect(client.stats.prefetches).toBe(1);
  expect(port.pending).toHaveLength(0);
  client.close();
  expect(await save).toBeNull();
  expect(await replay).toBeNull();
});

it('accepts a terminal turn once even with a second turn in flight', () => {
  const { port, client, loop, ready } = session();
  ready();
  const writer = new BattleWriter();
  client.tick(loop, 0.25, 3);
  const worker = new Authority();
  const first = port.turn();
  const frame = structuredClone(writer.write(first.reuse));
  frame.world.step++;
  frame.world.over = true;
  port.emit({ type: 'picture', step: true, frame, errors: [], log: [] });
  expect(G.over).toBe(true);
  const final = worker.dispatch(port.turn());
  expect(final.type === 'picture' && !final.step).toBe(true);
  port.emit(structuredClone(final));
  expect(client.phase).toBe('running');
  expect(client.stats.steps).toBe(1);
  expect(port.pending).toHaveLength(0);
  client.close();
});

it('keeps acknowledgements when a callback captures the following order', async () => {
  const { port, client, ready } = session();
  ready();
  const c = { t: 'halt' as const, ids: [SOL[0].id], kind: 'hold' as const };
  const ack = vi.fn();
  expect(
    command(c, () => {
      command(c, ack);
      void client.save();
    }),
  ).toBe('');
  await Promise.resolve();
  const writer = new BattleWriter();
  for (let i = 0; i < 2; i++) {
    const { step, reuse, commands } = port.turn();
    expect(commands).toEqual([c]);
    expect(ack).not.toHaveBeenCalled();
    port.emit({ type: 'picture', step, frame: structuredClone(writer.write(reuse)), errors: [], log: [] });
  }
  expect(port.pending.map((p) => p.type)).toEqual(['save']);
  expect(ack).toHaveBeenCalledOnce();
  client.close();
});

it('does not mistake outstanding turns or command-only replies for completed steps at 5x', async () => {
  const { port, client, ready, loop } = session();
  ready();
  command({ t: 'halt', ids: [SOL[0].id], kind: 'hold' });
  await Promise.resolve();
  const writer = new BattleWriter();
  const turn = port.turn();
  expect(turn.step).toBe(false);
  client.tick(loop, loop.dt * WATCH.windowSteps, WATCH.fast);
  port.emit({ type: 'picture', step: false, frame: structuredClone(writer.write()), errors: [], log: [] });
  expect(port.pending).toHaveLength(2);
  client.tick(loop, loop.dt, WATCH.fast);
  expect(client.progress).toBe(0);
  client.tick(loop, loop.dt, WATCH.normal);
  expect(client.progress).toBe(1);
  client.close();
});

it('keeps the last acknowledged checkpoint across a bad cursor, late packets and unsent input', () => {
  const { client, port, loop, ready } = session();
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  ready();
  const writer = new BattleWriter();
  const old = captureCheckpoint();
  const read = vi.fn();
  for (let i = 0; i < 2; i++) {
    client.tick(loop, loop.dt, 1);
    const { step, reuse } = port.turn();
    simStep(loop.dt);
    port.emit({ type: 'picture', step, frame: structuredClone(writer.write(reuse)), errors: [], log: [] });
    const save = captureCheckpoint();
    port.emit({ type: 'checkpoint-header', step: save.g.step, logged: i });
    port.onmessage?.({
      get data(): BattleReply {
        read(i);
        return { type: 'checkpoint', save, god: false, logged: i };
      },
    });
  }
  port.emit({ type: 'checkpoint-header', step: old.g.step, logged: 0 });
  port.emit({ type: 'checkpoint', save: old, god: false, logged: 0 });
  // The final transfer never finished.
  port.emit({ type: 'checkpoint-header', step: G.step, logged: 0 });
  expect(read).not.toHaveBeenCalled();
  expect(client.stats.checkpoints).toBe(1);
  expect(client.stats.checkpointStep).toBe(1);
  const done = vi.fn();
  command({ t: 'halt', ids: [SOL[0].id], kind: 'hold' }, done);
  port.onmessageerror?.();
  expect(client.stats.recoverySteps).toBe(1);
  expect(read).toHaveBeenCalledExactlyOnceWith(0);
  expect(G.step).toBe(2);
  expect(done).toHaveBeenCalledOnce();
  expect(CMD.log.map((e) => e.step)).toEqual([2]);
});

it('ignores a hidden-tab time jump but restores the battle after an unresponsive worker', () => {
  const now = vi.spyOn(performance, 'now');
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const { client, loop, ready, hooks } = session();
  ready();
  client.tick(loop, 0.05, 1);
  let clock = performance.now() + 60000;
  now.mockImplementation(() => clock);
  client.tick(loop, 0, 0);
  expect(client.phase).toBe('running');
  for (let i = 0; i < 30 && client.phase === 'running'; i++) {
    clock += 1000;
    client.tick(loop, 0, 0);
  }
  expect(client.phase).toBe('failed');
  expect(warn).toHaveBeenCalledOnce();
  expect(hooks.recovered).toHaveBeenCalledOnce();
});

it.each(['switch', 'running'])('recovers once after losing the %s port, including unsent commands', async (when) => {
  const { port, client, ready, hooks } = session();
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const before = stateHash();
  const ids = [SOL[0].id];
  const ack = vi.fn();
  if (when === 'running') ready();
  const c = { t: 'order' as const, kind: 'move' as const, x: 8, z: -4, ids };
  expect(command(c, ack)).toBe('');
  await Promise.resolve();
  expect(command({ ...c, x: 3, queued: true }, ack)).toBe('');
  expect(stateHash()).toBe(before);
  if (when === 'switch') ready('bad');
  else port.onmessageerror?.();
  expect(warn).toHaveBeenCalledOnce();
  expect(hooks.recovered).toHaveBeenCalledTimes(when === 'running' ? 1 : 0);
  expect(client.phase).toBe('failed');
  expect(ack).toHaveBeenCalledTimes(2);
  expect(CMD.log.map((e) => e.step)).toEqual([0, 0]);
  expect(SOL[0].qn).toBe(1);
  expect(command({ t: 'halt', kind: 'hold', ids })).toBe('');
  expect(CMD.log).toHaveLength(3);
});
