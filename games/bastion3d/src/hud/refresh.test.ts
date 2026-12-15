// @vitest-environment happy-dom
// Idle HUD ticks re-render nothing; a gold change re-renders the top bar within one tick; a direct refresh never leaves
// a stale screen; the settings pane exists only while the game menu's settings page is open.
import { options, type VNode } from 'preact';
import { afterAll, beforeAll, expect, test, vi } from 'vitest';
import { BLD } from '../buildings/buildings.ts';
import { BOON_KEYS, BOONS } from '../data/boons.ts';
import { HERO_KINDS, HEROES } from '../data/hero.ts';
import { UDEF } from '../data/units.ts';
import { HUD } from '../data/view.ts';
import { freshGame } from '../dev/test-fixtures.ts';
import { sel, selClear } from '../input/selection.ts';
import { CMD, command } from '../sim/commands.ts';
import { E, EV } from '../sim/events.ts';
import { HUMAN } from '../sim/faction.ts';
import { G, heroKindDef, wallet } from '../sim/game-state.ts';
import { hudUpdate, mountHud } from './hud.tsx';
import { hudSignature } from './signature.ts';
import { gameMenu, logAt, msgLogClear, msgLogSize, refresh, SESSION } from './state.ts';

vi.mock('../minimap/minimap.ts', () => ({ minimapInit: () => {}, minimapUpdate: () => {}, minimapDirty: () => {} }));
vi.mock('./map-preview.ts', () => ({ previewMap: () => {}, getCachedPreview: () => null, paintMapPreview: () => {} }));
vi.mock('../render/camera.ts', () => ({
  input: { pointer: {}, locked: false, unlock: () => {} },
  camFocus: () => {},
  CAM: { yaw: 0 },
}));
// render.ts awaits a WebGPU renderer at import: stand in no-op objects for everything it exports
vi.mock('../render/render.ts', () => {
  const noop: object = new Proxy(() => noop, {
    get: (_, k) => (k === 'then' ? undefined : k === Symbol.toPrimitive ? () => 0 : noop),
  });
  return {
    canvas: document.createElement('canvas'),
    renderer: noop,
    stage: noop,
    scene: noop,
    camera: noop,
    moon: noop,
    post: noop,
    scale: noop,
    detail: { level: 0, lod: 1 },
    onDetail: () => {},
    applyDetail: () => {},
    setGfx: () => {},
  };
});

const WATCHED = ['TopBar', 'SelPanel', 'GroupBar', 'CommandCard', 'SettingsPane'] as const;
const renders: Record<string, number> = {};
const oldDiffed = options.diffed;

beforeAll(() => {
  options.diffed = (v: VNode) => {
    if (typeof v.type === 'function' && WATCHED.includes(v.type.name as (typeof WATCHED)[number])) {
      renders[v.type.name] = (renders[v.type.name] ?? 0) + 1;
    }
    oldDiffed?.(v);
  };
  const root = document.createElement('div');
  document.body.append(root);
  mountHud(root);
});
afterAll(() => {
  options.diffed = oldDiffed;
});

const settle = (): Promise<void> => new Promise((r) => setTimeout(r, 0));
async function ticks(n: number): Promise<void> {
  for (let i = 0; i < n; i++) {
    hudUpdate(HUD.refreshS);
    await settle();
  }
}
const total = (): number => WATCHED.reduce((a, k) => a + (renders[k] ?? 0), 0);
const reset = (): void => {
  for (const k of WATCHED) renders[k] = 0;
};

test('100 idle ticks re-render none of the polled components', async () => {
  await ticks(2); // the first tick sees the initial signature
  await settle();
  reset();
  await ticks(100);
  console.log(`idle renders per 100 ticks: ${total()} ${JSON.stringify(renders)}`);
  expect(total()).toBe(0);
});

test('a gold change re-renders the top bar within one tick', async () => {
  reset();
  wallet(HUMAN).gold += 50;
  await ticks(1);
  expect(renders.TopBar).toBeGreaterThanOrEqual(1);
  expect(document.querySelector('#c-gold b')?.textContent).toBe(String(Math.floor(wallet(HUMAN).gold)));
});

test('a boon stack alone (stats the panels show) re-renders the polled HUD', async () => {
  await ticks(1);
  reset();
  G.boons = { ...G.boons, heroPower: (G.boons.heroPower ?? 0) + 1 };
  await ticks(1);
  expect(total()).toBeGreaterThan(0);
});

test('a change shown by a direct refresh and undone before the next sample is re-rendered back', async () => {
  await ticks(1);
  wallet(HUMAN).gold += 7; // shown at once by an action's refresh(), not by a sample
  refresh();
  await settle();
  expect(document.querySelector('#c-gold b')?.textContent).toBe(String(Math.floor(wallet(HUMAN).gold)));
  wallet(HUMAN).gold -= 7; // back to the last sampled signature
  await ticks(1);
  expect(document.querySelector('#c-gold b')?.textContent).toBe(String(Math.floor(wallet(HUMAN).gold)));
});

test('the settings pane renders only while the settings page is open', async () => {
  const menu = document.querySelector('#game-menu') as HTMLElement;
  reset();
  wallet(HUMAN).gold += 1;
  await ticks(3);
  expect(renders.SettingsPane ?? 0).toBe(0);
  expect(menu.querySelector('.pane')).toBeNull();

  gameMenu.value = 'settings';
  await settle();
  expect(menu.querySelector('.pane')).not.toBeNull();
  reset();
  wallet(HUMAN).gold += 1;
  await ticks(1);
  expect(renders.SettingsPane).toBeGreaterThanOrEqual(1);

  gameMenu.value = '';
  await settle();
  expect(menu.querySelector('.pane')).toBeNull();
  reset();
  wallet(HUMAN).gold += 1;
  await ticks(3);
  expect(renders.SettingsPane ?? 0).toBe(0);
});

test('deputy settings alone refresh a player-controlled command center during replay', () => {
  freshGame();
  sel.bs.add(BLD[0]);
  command({ t: 'deputy', on: true });
  command({ t: 'ctl', ids: { buildings: [BLD[0].id] }, ai: false });
  const initial = hudSignature();
  command({ t: 'deputy', delay: 60 });
  const changed = hudSignature();
  expect(changed).not.toBe(initial);
  command({ t: 'deputy', on: false });
  expect(hudSignature()).not.toBe(changed);
  selClear();
});

test('in-game choice setting defaults on and sends a logged command', async () => {
  freshGame();
  SESSION.started = true;
  gameMenu.value = 'settings';
  await settle();
  document.querySelector<HTMLButtonElement>('#game-menu [data-tab="ui"]')?.click();
  await settle();
  const toggle = document.querySelector<HTMLInputElement>('[data-act="pilotChoose"]');
  expect(toggle?.checked).toBe(true);
  toggle?.click();
  await settle();
  expect(CMD.log.at(-1)?.cmd).toEqual({ t: 'heroPilot', choose: false });
  expect(toggle?.checked).toBe(false);
  gameMenu.value = '';
  SESSION.started = false;
});

test('delegated choices name the hero, talent and decree without asking for an already resolved offer', async () => {
  vi.doMock('../fx/fx-play.ts', () => ({ play: vi.fn() }));
  const { presentEvents } = await import('../fx/present.ts');
  freshGame();
  msgLogClear();
  EV.clear();
  EV.emit(E.heroChoice, 0, 0, 0, 0, 0);
  EV.emit(E.talentPick, 0, 1, 0, 1, 0);
  EV.emit(E.boonOffer, 0, 0, 0, 3);
  EV.emit(E.boonPick, 0, 1, 0, 1, 0);
  presentEvents();
  expect(msgLogSize()).toBe(3);
  const names = [
    UDEF[HEROES[HERO_KINDS[0]].unit].name,
    heroKindDef().talents[0].picks[1].name,
    BOONS[BOON_KEYS[0]].name,
  ];
  for (const [i, name] of names.entries()) {
    expect(logAt(i).text).toContain('托管');
    expect(logAt(i).text).toContain(name);
  }
  msgLogClear();
  vi.doUnmock('../fx/fx-play.ts');
});
