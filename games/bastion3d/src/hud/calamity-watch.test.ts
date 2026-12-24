// @vitest-environment happy-dom
// 灾厄苏醒 and the boss bars: the hour shown is the hour it comes, on through a save; what each row says of its
// calamity; no nest is given away before its last seconds; what the player is told, and that it is told once.
import { h, render } from 'preact';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { BLD, bDestroy, placeBuilding } from '../buildings/buildings.ts';
import { BREED } from '../data/calamity-war.ts';
import { cradle, elapse, fiendOf, hasten, openGame, pass, sealGame } from '../dev/seal-fixture.ts';
import { CALAMITY_ON } from '../fx/present-calamity.ts';
import { camFocus } from '../render/camera.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { EV } from '../sim/events.ts';
import { HUMAN } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { SIM_HZ, simStep } from '../sim/sim.ts';
import { breed } from '../unsealed/breed.ts';
import { before, breakSeal, calamitiesFree, siteOf } from '../unsealed/seal.ts';
import { CalamityWatch, FiendBars } from './calamity-panel.tsx';
import { chapterChip, fiendBars, knownNest, watchRows } from './calamity-watch.ts';
import { logAt, msgLogClear, msgLogSize, refresh } from './state.ts';

vi.mock('../fx/fx-play.ts', () => ({ play: vi.fn() }));
vi.mock('./actions.ts', () => ({ focusGame: () => {}, report: () => {} }));
vi.mock('../render/camera.ts', () => ({ camFocus: vi.fn(), input: { pointer: {} }, CAM: {}, camShake: vi.fn() }));

const rowOf = (kind: string) => {
  const r = watchRows().find((o) => o.kind === kind);
  if (!r) throw Error(`no row ${kind}`);
  return r;
};
const on = new Map(CALAMITY_ON);
/** Shows what happened, as the game does after its steps. */
function presentEvents(): void {
  for (let i = 0; i < EV.n; i++) on.get(EV.kind[i])?.(EV.x[i], EV.y[i], EV.z[i], EV.v[i], EV.id[i]);
  EV.clear();
}
/** Everything said so far, oldest first. */
const said = (): string[] => Array.from({ length: msgLogSize() }, (_, i) => logAt(i).text);
/** Steps on and shows what happens, as the game does. */
function live(seconds: number, until?: () => boolean): void {
  for (let k = 0; k < seconds * SIM_HZ && !until?.(); k++) {
    BLD[0].hp = BLD[0].mhp;
    simStep(1 / SIM_HZ);
    presentEvents();
  }
}
const quiet = (): void => {
  G.unsealed.fund = [0, 0, 0];
  for (const c of G.unsealed.cradles) c.until = 1e9;
};
function show(): HTMLElement {
  const at = document.createElement('div');
  refresh();
  render([h(CalamityWatch, {}), h(FiendBars, {})], at);
  return at;
}

beforeEach(() => msgLogClear());

describe('the rows', () => {
  test('are none before the seal breaks and five after', () => {
    sealGame();
    expect(watchRows()).toEqual([]);
    expect(show().textContent).toBe('');
    breakSeal('emperor');
    expect(calamitiesFree()).toBe(true);
    expect(watchRows()).toHaveLength(5);
  });
  test('count down to the very step it comes out, on through a save', () => {
    openGame();
    pass(2);
    const c = G.unsealed.cradles.find((o) => o.due);
    if (!c) throw Error('nobody is bred');
    const { left, fate } = rowOf(c.kind);
    expect([fate, left]).toEqual(['grows', Math.ceil(c.due - G.time - 1e-6)]);
    hasten(c, 14);
    pass(4);
    expect(rowOf(c.kind)).toMatchObject({ left: 10, soon: true });
    loadGame(saveGame());
    expect(rowOf(c.kind)).toMatchObject({ left: 10, soon: true });
    const from = G.time;
    pass(20, () => rowOf(c.kind).fate === 'out');
    expect(G.time - from).toBeCloseTo(10, 0);
  });
  test('say who sleeps, who is saved for, who is walled in, whose nest is gone and who is dead', () => {
    openGame();
    quiet();
    const [a, b, c, d] = G.unsealed.cradles;
    G.unsealed.gift = true;
    for (const o of G.unsealed.cradles) o.start = o.due = 0;
    a.until = 0;
    expect(rowOf(a.kind).fate).toBe('saves');
    expect(rowOf(b.kind).fate).toBe('sleeps');
    const site = siteOf(c);
    if (site) bDestroy(site);
    pass(0.2);
    expect(rowOf(c.kind).fate).toBe('razed');
    d.dead = 1;
    expect(rowOf(d.kind).fate).toBe('dead');
    G.unsealed.fund = [1e4, 1e4, 1e4];
    expect(breed(a)).toBe('');
    hasten(a);
    const door = before(a, 3);
    const wall = placeBuilding('wall', door.x, door.z, true, HUMAN);
    wall.hp = wall.mhp = 1e9;
    pass(12);
    expect(rowOf(a.kind)).toMatchObject({ fate: 'barred', left: 0 });
  });
});

describe('where a nest stands', () => {
  test('is told once it was scouted, or in the last seconds, and not before', () => {
    openGame(1.5, 3, { fog: 'on' });
    quiet();
    const c = cradle('K24');
    const site = siteOf(c);
    if (!site) throw Error('no nest');
    site.seen = false;
    for (const o of G.unsealed.cradles) o.due = 0;
    expect(knownNest(c)).toBeUndefined();
    hasten(c, BREED.shown + 5);
    expect(rowOf('K24').at).toBeUndefined();
    show().querySelector<HTMLButtonElement>('[data-kind="K24"]')?.click();
    expect(camFocus).not.toHaveBeenCalled();
    hasten(c, BREED.shown);
    expect(knownNest(c)).toEqual({ x: site.x, z: site.z });
    c.due = 0;
    site.seen = true;
    expect(knownNest(c)).toEqual({ x: site.x, z: site.z });
    show().querySelector<HTMLButtonElement>('[data-kind="K24"]')?.click();
    expect(camFocus).toHaveBeenCalledWith(site.x, site.z);
  });
});

describe('who is out', () => {
  test('has a bar with its form, its life and how many strengthen it', () => {
    openGame();
    quiet();
    for (const k of ['K24', 'N01'] as const) hasten(cradle(k), 5);
    pass(30, () => fiendBars().length === 2 && fiendBars()[1].bond > 0);
    const m = fiendOf(cradle('N01'));
    m.hp = m.full / 2;
    expect(fiendBars().map((b) => [b.form, b.bond, b.woken])).toEqual([
      ['K24', 1, false],
      ['N01', 1, false],
    ]);
    expect(fiendBars()[1].share).toBeCloseTo(0.5);
    m.form = 'N02';
    expect(fiendBars()[1]).toMatchObject({ name: '蚀星之神', woken: true });
    const at = show();
    expect(at.querySelectorAll('.fb')).toHaveLength(2);
    expect(at.querySelector('.fb i')?.textContent).toBe('1');
  });
});

describe('what is told', () => {
  test('the seal, then 60, 30 and 10 seconds, one word for those that come together, and each birth', () => {
    openGame();
    quiet();
    presentEvents();
    expect(said().slice(-2)).toEqual([
      '苍翼龙皇：「锁……断了。你们不知道自己放出了什么。」',
      '苍翼龙皇陨落，五大灾厄的封印已断',
    ]);
    for (const c of G.unsealed.cradles) c.start = c.due = c.told = 0;
    hasten(cradle('K24'), 64);
    hasten(cradle('M33'), 67);
    msgLogClear();
    live(75);
    const hours = said().filter((s) => /秒/.test(s));
    expect(hours).toEqual([60, 30, 10].map((s) => `垂骨帝君、裂冕渊母即将接连出世，首位还有 ${s} 秒`));
    expect(said()).toContain('垂骨帝君冲出万尸铸城！');
    expect(said()).toContain('裂冕渊母冲出地渊母巢！');
  });
  test('the plaque names the last chapter until the last of the five is gone', () => {
    openGame();
    pass(0.2);
    expect(chapterChip()).toBeUndefined();
    G.unsealed.rewound = G.time;
    expect(chapterChip()).toEqual({ label: '终章', value: '5 灾', alarm: true });
    for (const c of G.unsealed.cradles) {
      const b = siteOf(c);
      if (b) bDestroy(b);
    }
    elapse(0.2);
    expect(chapterChip()).toBeUndefined();
  });
});
