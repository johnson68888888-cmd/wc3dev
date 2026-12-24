// @vitest-environment happy-dom
// Vitest: minimapUpdate skips the whole redraw while the main menu is open or the game is over.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MINIMAP as MM } from '../data/view.ts';
import { menuOpen } from '../hud/state.ts';
import { G } from '../sim/game-state.ts';

vi.mock('@wc3dev/input', () => ({ createInput: () => ({ on: () => {} }) }));
const groundAt = vi.fn(() => true);
const CAM = { tx: 0, tz: 0, dist: 10, yaw: 0 };
vi.mock('../render/camera.ts', () => ({ CAM, camFocus: () => {}, groundAt }));
vi.mock('../hud/actions.ts', () => ({ orderSelected: () => {}, takeAim: () => null }));
vi.mock('../hud/hero-actions.ts', () => ({ aimedAt: () => {} }));
vi.mock('../fx/order-marker.ts', () => ({ fxMarker: () => {} }));
vi.mock('../audio/sound.ts', () => ({ Snd: { alert: () => {} } }));
vi.mock('../world/terrain-image.ts', () => ({ terrainImage: () => ({}) }));
const drawTerritory = vi.fn();
const drawFog = vi.fn();
vi.mock('./minimap-camps.ts', () => ({ drawCamps: () => {}, drawCradles: () => {}, drawSites: () => {} }));
vi.mock('./minimap-draw.ts', () => ({
  drawAlerts: () => {},
  drawBuildings: () => {},
  drawFire: () => {},
  drawFog,
  fogCache: () => ({}),
  fogForget: () => {},
  drawTerritory,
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

const { minimapDirty, minimapInit, minimapUpdate } = await import('./minimap.ts');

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

  it('recasts against the new terrain after a map switch with the same camera pose', () => {
    due();
    groundAt.mockClear();
    minimapDirty();
    minimapUpdate(0);
    expect(groundAt).toHaveBeenCalledTimes(4);
  });

  it('re-casts the view corners only when the camera moved, and passes one stable canvas factory', () => {
    CAM.tx = 500;
    due();
    groundAt.mockClear();
    drawTerritory.mockClear();
    drawFog.mockClear();
    due();
    due();
    expect(groundAt).toHaveBeenCalledTimes(0);
    CAM.tx = 600;
    due();
    expect(groundAt).toHaveBeenCalledTimes(4);
    expect(drawTerritory.mock.calls[0][3]).toBe(drawTerritory.mock.calls[2][3]);
    expect(drawFog.mock.calls[0][3]).toBe(drawTerritory.mock.calls[0][3]);
  });
});
