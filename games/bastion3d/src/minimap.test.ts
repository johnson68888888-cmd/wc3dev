// @vitest-environment happy-dom
// Vitest: minimapUpdate skips the whole redraw while the main menu is open or the game is over.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MINIMAP as MM } from './data/view.ts';
import { G } from './game-state.ts';
import { menuOpen } from './hud/state.ts';

vi.mock('@wc3dev/input', () => ({ createInput: () => ({ on: () => {} }) }));
vi.mock('./camera.ts', () => ({ camFocus: () => {}, groundAt: () => false }));
vi.mock('./hud/actions.ts', () => ({ orderSelected: () => {}, takeAim: () => null }));
vi.mock('./hud/hero-actions.ts', () => ({ aimedAt: () => {} }));
vi.mock('./order-marker.ts', () => ({ fxMarker: () => {} }));
vi.mock('./sound.ts', () => ({ Snd: { alert: () => {} } }));
vi.mock('./terrain-image.ts', () => ({ terrainImage: () => ({}) }));
vi.mock('./minimap-draw.ts', () => ({
  drawAlerts: () => {},
  drawBuildings: () => {},
  drawFog: () => {},
  fogCache: () => ({}),
  fogForget: () => {},
  drawTerritory: () => {},
  drawUnits: () => {},
  territoryCache: () => ({}),
  territoryForget: () => {},
}));

const calls: string[] = [];
const ctx = new Proxy({} as Record<string, unknown>, {
  get: (_t, name: string) => () => calls.push(name),
  set: (_t, name: string) => {
    calls.push(`set ${name}`);
    return true;
  },
});

const { minimapInit, minimapUpdate } = await import('./minimap.ts');

describe('minimap redraw skip', () => {
  beforeEach(() => {
    calls.length = 0;
    G.over = false;
    menuOpen.value = false;
    const canvas = { width: 100, height: 100, getContext: () => ctx } as unknown as HTMLCanvasElement;
    minimapInit(canvas);
  });

  const due = (): void => minimapUpdate(MM.redraw + 1);

  it('draws when the menu is closed and the game runs', () => {
    due();
    expect(calls).toContain('drawImage');
  });

  it('makes no canvas calls while the menu is open', () => {
    menuOpen.value = true;
    due();
    expect(calls).toEqual([]);
  });

  it('makes no canvas calls once the game is over', () => {
    G.over = true;
    due();
    expect(calls).toEqual([]);
  });
});
