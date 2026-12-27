// Tests: commands validate, apply at flush, get recorded and replay to the same state.
import { expect, it } from 'vitest';
import { type CommandTable, createCommands, replayer } from './commands.ts';

type W = { gold: number; built: string[] };
type C = { t: 'build'; key: string; cost: number } | { t: 'earn'; n: number };
const TABLE: CommandTable<W, C> = {
  build: {
    validate: (w, c) => (w.gold < c.cost ? 'not enough gold' : null),
    apply: (w, c) => {
      w.gold -= c.cost;
      w.built.push(c.key);
    },
  },
  earn: {
    apply: (w, c) => {
      w.gold += c.n;
    },
  },
};

it('applies valid commands at flush, rejects invalid ones with a reason', () => {
  const rejected: string[] = [];
  const cmds = createCommands(TABLE, (_c, why) => rejected.push(why));
  const w: W = { gold: 10, built: [] };
  cmds.push({ t: 'build', key: 'tower', cost: 8 });
  cmds.push({ t: 'build', key: 'wall', cost: 5 });
  expect(w.built).toEqual([]);
  cmds.flush(w, 0);
  expect(w).toEqual({ gold: 2, built: ['tower'] });
  expect(rejected).toEqual(['not enough gold']);
  expect(cmds.check(w, { t: 'earn', n: 1 })).toBe(null);
  expect(cmds.log).toHaveLength(1);
});

it('a recorded log replays to the same state', () => {
  const run = (feed: (step: number, push: (c: C) => void) => void) => {
    const cmds = createCommands(TABLE);
    const w: W = { gold: 0, built: [] };
    for (let s = 0; s < 10; s++) {
      feed(s, (c) => cmds.push(c));
      cmds.flush(w, s);
    }
    return { w, log: cmds.log };
  };
  const a = run((s, push) => {
    if (s % 3 === 0) push({ t: 'earn', n: 4 });
    if (s === 5) push({ t: 'build', key: 'house', cost: 7 });
  });
  const b = run(replayer(a.log));
  expect(b.w).toEqual(a.w);
  expect(b.log).toEqual(a.log);
});

it('run applies immediately, returns the reason and logs like flush', () => {
  const cmds = createCommands(TABLE);
  const w: W = { gold: 5, built: [] };
  expect(cmds.run(w, 3, { t: 'build', key: 'tower', cost: 8 })).toBe('not enough gold');
  expect(cmds.run(w, 3, { t: 'build', key: 'wall', cost: 5 })).toBe(null);
  expect(w).toEqual({ gold: 0, built: ['wall'] });
  expect(cmds.log).toEqual([{ step: 3, cmd: { t: 'build', key: 'wall', cost: 5 } }]);
});

it('exec applies immediately and returns the reason, without logging', () => {
  const cmds = createCommands(TABLE);
  const w: W = { gold: 5, built: [] };
  expect(cmds.exec(w, { t: 'build', key: 'tower', cost: 8 })).toBe('not enough gold');
  expect(cmds.exec(w, { t: 'build', key: 'wall', cost: 5 })).toBe(null);
  expect(w).toEqual({ gold: 0, built: ['wall'] });
  expect(cmds.log).toEqual([]);
});

it('restore replaces the log and drops queued commands', () => {
  const cmds = createCommands(TABLE);
  const w: W = { gold: 0, built: [] };
  cmds.run(w, 1, { t: 'earn', n: 5 });
  cmds.push({ t: 'earn', n: 9 });
  cmds.restore([{ step: 7, cmd: { t: 'earn', n: 2 } }]);
  cmds.flush(w, 8);
  expect(w.gold).toBe(5);
  expect(cmds.log).toEqual([{ step: 7, cmd: { t: 'earn', n: 2 } }]);
});

it('rewinds only the suffix and clears pending input without copying the prefix', () => {
  const cmds = createCommands(TABLE);
  const w: W = { gold: 0, built: [] };
  cmds.run(w, 4, { t: 'earn', n: 3 });
  const first = cmds.log[0];
  cmds.run(w, 4, { t: 'earn', n: 2 });
  cmds.push({ t: 'earn', n: 9 });
  cmds.rewind(1);
  cmds.flush(w, 5);
  expect(cmds.log).toHaveLength(1);
  expect(cmds.log[0]).toBe(first);
  expect(w.gold).toBe(5);
  for (const cursor of [-1, 0.5, 2]) expect(() => cmds.rewind(cursor)).toThrow(RangeError);
  expect(cmds.log).toHaveLength(1);
});

it('restore takes a log longer than the engine argument limit', () => {
  const cmds = createCommands(TABLE);
  const long = Array.from({ length: 300_000 }, (_, i) => ({ step: i, cmd: { t: 'earn' as const, n: 1 } }));
  cmds.restore(long);
  expect(cmds.log.length).toBe(300_000);
});
