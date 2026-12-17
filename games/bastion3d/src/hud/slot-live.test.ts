// @vitest-environment happy-dom
// Inventory slots redraw at once when gear changes in place: an upgrade click shows the new level and the hover
// tip's values before the next HUD tick; Shift+click keeps upgrading; middle click locks; 换上更好的 wears the gear
// that raises power.
import { afterAll, beforeAll, expect, test, vi } from 'vitest';
import { UPGRADE } from '../data/forge.ts';
import { BAG0 } from '../data/hero.ts';
import { Q } from '../data/quality.ts';
import { HUD } from '../data/view.ts';
import { withHero } from '../dev/test-fixtures.ts';
import type { Gear } from '../gear/gear.ts';
import { heroRefresh, heroUnit } from '../heroes/hero.ts';
import { sel, selClear } from '../input/selection.ts';
import { G } from '../sim/game-state.ts';
import { mountHud } from './hud.tsx';
import { wearBetter } from './slot-quick.ts';
import { forgeMode, refresh, SESSION } from './state.ts';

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

const bow = (dmg: number): Gear => ({ base: 'bow', q: Q.blue, lv: 3, aff: [{ k: 'dmg', v: dmg }] });
const settle = (): Promise<void> => new Promise((r) => setTimeout(r, 0));
const slot = (i: number): HTMLElement => document.querySelector(`[data-slot="${i}"]`) as HTMLElement;
const upText = (i: number): string | undefined => slot(i).querySelector('.upl')?.textContent ?? undefined;

beforeAll(() => {
  withHero();
  const root = document.createElement('div');
  document.body.append(root);
  mountHud(root);
});
afterAll(() => {
  forgeMode.value = '';
  selClear();
});

async function ready(g: Gear): Promise<void> {
  G.hero.items[0] = g;
  for (const k of Object.keys(G.mats) as (keyof typeof G.mats)[]) G.mats[k] = 999;
  heroRefresh();
  SESSION.started = true;
  selClear();
  const h = heroUnit();
  if (h) sel.units.add(h);
  forgeMode.value = 'gearUp';
  refresh();
  await settle();
}

test('an upgrade click shows the new level and the open tip values at once, without a HUD tick', async () => {
  const g = bow(10);
  await ready(g);
  expect(slot(0)).toBeTruthy();
  slot(0).dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }));
  await new Promise((r) => setTimeout(r, HUD.tipDelayMs + 50));
  const tipText = (): string => document.querySelector('#tip')?.textContent ?? '';
  expect(tipText()).toContain(`+10 → +${(10 * (1 + UPGRADE.step)).toFixed(1)}`);
  slot(0).click();
  await settle();
  expect(G.hero.upgrades[G.hero.kind][0]).toBe(1);
  expect(upText(0)).toBe('+1');
  expect(tipText()).toContain(
    `+${(10 * (1 + UPGRADE.step)).toFixed(1)} → +${(10 * (1 + 2 * UPGRADE.step)).toFixed(1)}`,
  );
  slot(0).click();
  await settle();
  expect(upText(0)).toBe('+2');
});

test('Shift+click upgrades to the top; middle button locks', async () => {
  const g = bow(10);
  await ready(g);
  slot(0).dispatchEvent(new MouseEvent('click', { bubbles: true, shiftKey: true }));
  await settle();
  expect(G.hero.upgrades[G.hero.kind][0]).toBe(UPGRADE.max);
  expect(upText(0)).toBe('+7/10');
  forgeMode.value = '';
  slot(0).dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 1 }));
  await settle();
  expect(g.keep).toBe(true);
  expect(slot(0).querySelector('.lock')).toBeTruthy();
});

test('换上更好的 wears the backpack gear that raises power and leaves the rest', () => {
  withHero();
  const worn = bow(5);
  const better = bow(40);
  const worse = bow(1);
  G.hero.items[0] = worn;
  G.hero.items[BAG0] = worse;
  G.hero.items[BAG0 + 1] = better;
  heroRefresh();
  wearBetter();
  expect(G.hero.items[0]).toBe(better);
  expect(G.hero.items.includes(worn)).toBe(true);
  expect(G.hero.items.includes(worse)).toBe(true);
});
