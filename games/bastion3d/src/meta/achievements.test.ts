// Achievements: each unlocks from its facts, only once, persists in the legacy record via settleRun, toasts.
import { expect, test } from 'vitest';
import { ACHIEVEMENTS } from '../data/achievements.ts';
import { DIFFICULTIES } from '../data/game.ts';
import { Q } from '../data/quality.ts';
import { HUD } from '../data/view.ts';
import { freshGame } from '../dev/test-fixtures.ts';
import { toasts } from '../hud/toast.ts';
import { G } from '../sim/game-state.ts';
import { achName, check, type RunFacts, runFacts } from './achievements.ts';
import { legacy, settleRun } from './legacy.ts';
import { RS, RUN } from './run-stats.ts';

const base: RunFacts = { win: false, diff: DIFFICULTIES[0].v, kills: 0, lost: 1, legendary: 0, finale: false };
const need = (id: string): { kind: string; n: number } => ACHIEVEMENTS.find((a) => a.id === id) as never;

test('each achievement unlocks from its facts and not below', () => {
  expect(check(base, [])).toEqual([]);
  const hell = DIFFICULTIES[need('hell').n].v;
  expect(check({ ...base, win: true, diff: hell, finale: true }, [])).toEqual(['firstWin', 'nightmare', 'hell']);
  expect(check({ ...base, win: true, diff: hell }, [])).toEqual(['firstWin', 'nightmare']);
  expect(check({ ...base, diff: hell }, [])).toEqual([]);
  const top = DIFFICULTIES[need('nightmare').n].v;
  expect(check({ ...base, win: true, diff: top }, [])).toEqual(['firstWin', 'nightmare']);
  expect(check({ ...base, win: true, diff: DIFFICULTIES[need('nightmare').n - 1].v }, [])).toEqual(['firstWin']);
  expect(check({ ...base, kills: need('slayer').n }, [])).toEqual(['slayer']);
  expect(check({ ...base, kills: need('slayer').n - 1 }, [])).toEqual([]);
  expect(check({ ...base, win: true, lost: 0 }, [])).toEqual(['firstWin', 'intact']);
  expect(check({ ...base, lost: 0 }, [])).toEqual([]);
  expect(check({ ...base, legendary: need('legend').n }, [])).toEqual(['legend']);
});

test('already unlocked ids are not reported again', () => {
  expect(check({ ...base, win: true, lost: 0 }, ['firstWin'])).toEqual(['intact']);
});

test('settleRun reads the run, persists the unlocks once and toasts them', () => {
  freshGame();
  toasts.value = [];
  legacy.value = { v: 1, shards: 0, vault: [], tree: {}, trial: 0, codex: [], paid: [], ach: [] };
  G.kills = need('slayer').n;
  RUN[RS.lost] = 0;
  RUN[RS.item + Q.orange] = need('legend').n;
  expect(runFacts(true)).toMatchObject({ win: true, kills: G.kills, lost: 0, legendary: need('legend').n });
  settleRun(true);
  expect(legacy.value.ach).toEqual(['firstWin', 'slayer', 'intact', 'legend']);
  // the queue shows at most HUD.toastMax
  expect(toasts.value.map((t) => t.text)).toEqual(
    legacy.value.ach.slice(-HUD.toastMax).map((id) => `成就解锁：${achName(id)}`),
  );
  settleRun(true);
  expect(legacy.value.ach).toHaveLength(4);
  expect(toasts.value).toHaveLength(HUD.toastMax);
});
