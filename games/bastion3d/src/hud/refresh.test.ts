// @vitest-environment happy-dom
// Idle HUD ticks re-render nothing; a gold change re-renders the top bar within one tick; a direct refresh never leaves
// a stale screen; the settings pane exists only while the game menu's settings page is open.
import { PlacementGhost } from '@wc3dev/rts';
import { options, type VNode } from 'preact';
import { afterAll, beforeAll, expect, test, vi } from 'vitest';
import { playerDeputy } from '../ai/control-state.ts';
import { BLD, placeBuilding } from '../buildings/buildings.ts';
import { cancelPlace, commitPlace, place, placeUpdate } from '../buildings/place.ts';
import { PRIVATE_GOLD } from '../data/ai.ts';
import { BOON_KEYS, BOONS } from '../data/boons.ts';
import { BUILD_ORDER } from '../data/buildings.ts';
import { LEGION } from '../data/forge.ts';
import { HERO_KINDS, HEROES } from '../data/hero.ts';
import { TECH_MAX, TECH_TIME } from '../data/research.ts';
import { UDEF } from '../data/units.ts';
import { HUD } from '../data/view.ts';
import { findSpot, freshGame } from '../dev/test-fixtures.ts';
import { sel, selClear } from '../input/selection.ts';
import { CMD, command } from '../sim/commands.ts';
import { E, EV } from '../sim/events.ts';
import { HUMAN } from '../sim/faction.ts';
import { G, heroKindDef, wallet } from '../sim/game-state.ts';
import { HALF } from '../world/grid.ts';
import { cardPage } from './card-pages.ts';
import { pctOf } from './format.ts';
import { hudUpdate, mountHud } from './hud.tsx';
import { hudSignature } from './signature.ts';
import { buildMenu, gameMenu, logAt, msgLogClear, msgLogSize, refresh, SESSION } from './state.ts';

vi.mock('../minimap/minimap.ts', () => ({ minimapInit: () => {}, minimapUpdate: () => {}, minimapDirty: () => {} }));
vi.mock('./map-preview.ts', () => ({ previewMap: () => {}, getCachedPreview: () => null, paintMapPreview: () => {} }));
vi.mock('../render/camera.ts', () => ({
  input: { pointer: { x: 0, y: 0 }, held: () => false, locked: false, unlock: () => {} },
  groundAt: (_x: number, _y: number, p: { x: number; z: number }) => {
    p.x = 9.5;
    p.z = 8.5;
    return true;
  },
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

test('the CC card cycles levels, changes L3 settings and opens the free blueprint grid', () => {
  freshGame();
  sel.bs.add(BLD[0]);
  const button = (act: string) => cardPage().find((c) => c?.act === act);
  expect(button('plan')).toBeUndefined();
  const original = hudSignature();
  button('deputyLevel')?.run();
  expect(hudSignature()).not.toBe(original);
  expect(button('deputyLevel')?.name).toBe('L2');
  expect(button('privateGold')).toBeUndefined();
  button('recommend')?.run();
  expect(button('recommend')?.name).toBe('确认施工');
  expect(button('plan')?.tip).toContain('首项箭塔');
  button('recommend')?.run();
  expect(playerDeputy().reviewing).toBe(false);
  button('plan')?.run();
  expect(buildMenu.value).toBe('blueprint');
  const slots = cardPage().filter((c) => c?.act === 'place');
  expect(slots).toHaveLength(BUILD_ORDER.length);
  expect(slots.every((c) => !c?.cost && !c?.disabled)).toBe(true);
  button('back')?.run();
  button('deputyLevel')?.run();
  expect(playerDeputy().level).toBe(3);
  button('deputyStyle')?.run();
  button('privateGold')?.run();
  expect(playerDeputy()).toMatchObject({ style: 'turtle', reserve: PRIVATE_GOLD[1] });
  button('deputyLevel')?.run();
  expect(playerDeputy()).toMatchObject({ level: 4, on: true });
  button('deputyLevel')?.run();
  expect(playerDeputy().level).toBe(1);
  selClear();
});

test('dragging walls through the blueprint menu leaves editable ghosts after exiting placement', () => {
  freshGame();
  sel.bs.add(BLD[0]);
  command({ t: 'deputy', level: 2 });
  wallet(HUMAN).wood = 0;
  SESSION.started = true;
  const draw = vi.spyOn(PlacementGhost.prototype, 'inst');
  try {
    cardPage()
      .find((c) => c?.act === 'plan')
      ?.run();
    cardPage()
      .find((c) => c?.icon === 'wall')
      ?.run();
    place.drag = [HALF + 5, HALF + 8];
    commitPlace();
    expect(playerDeputy().plans).toHaveLength(5);
    expect(BLD).toHaveLength(1);
    draw.mockClear();
    cancelPlace();
    expect(draw).toHaveBeenCalledTimes(5);
    draw.mockClear();
    command({ t: 'blueprint', op: 'remove', x: 8.5, z: 8.5 });
    placeUpdate();
    expect(draw).toHaveBeenCalledTimes(4);
  } finally {
    draw.mockRestore();
    SESSION.started = false;
    buildMenu.value = false;
    selClear();
  }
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

test('armoury previews each increment and the two final choices become a cancellable countdown', () => {
  freshGame();
  selClear();
  const lab = placeBuilding('barracks', ...findSpot('barracks'), true);
  sel.bs.add(lab);
  G.tech.weapon = TECH_MAX - 1;
  const buttons = cardPage();
  const picks = buttons.filter((c) => c?.data?.['data-tech'] === 'weapon');
  expect(picks).toHaveLength(2);
  const forge = buttons.filter((c) => c?.act === 'legion');
  for (const [i, track] of (['dmg', 'speed'] as const).entries())
    expect(forge[i]?.tip).toContain(`+0% → +${pctOf(LEGION[track])}`);
  expect(buttons.filter((c) => c?.act === 'smelt')).toHaveLength(2);
  expect(buttons.find((c) => c?.act === 'smelt')?.tip).not.toContain('→');
  G.mats.scrap = LEGION.batch.scrap;
  expect(cardPage().find((c) => c?.act === 'smelt')?.tip).toContain('军团锻造值 0 → 1');
  const sig = hudSignature();
  picks[1]?.run();
  expect(hudSignature()).not.toBe(sig);
  const cancel = cardPage().find((c) => c?.act === 'cancelResearch');
  expect(cancel?.sweep?.total).toBe(TECH_TIME);
  cancel?.run();
  expect(G.research).toHaveLength(0);
  selClear();
});

test('the top bar offers spectator mode and reserves 5x for full delegation', async () => {
  freshGame();
  SESSION.started = true;
  refresh();
  await settle();
  const speeds = () => document.querySelector('.speed')?.textContent;
  expect(document.querySelector('[data-act="spectate"]')).toBeTruthy();
  expect(speeds()?.endsWith('3×')).toBe(true);
  command({ t: 'deputy', level: 4 });
  refresh();
  await settle();
  expect(speeds()?.endsWith('5×')).toBe(true);
  command({ t: 'deputy', on: false });
  refresh();
  await settle();
  expect(speeds()?.endsWith('3×')).toBe(true);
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
  EV.clear();
  EV.emit(E.situation, 0, 0, 0, 1, 0);
  presentEvents();
  expect(msgLogSize()).toBe(4);
  expect(logAt(3).text).toContain('入夜前回防');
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
