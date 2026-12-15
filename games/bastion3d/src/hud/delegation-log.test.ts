// @vitest-environment happy-dom
// What the autopilot decided shows in the message log by name, once each.
import { expect, test, vi } from 'vitest';
import { BOON_KEYS, BOONS } from '../data/boons.ts';
import { HERO_KINDS, HEROES } from '../data/hero.ts';
import { UDEF } from '../data/units.ts';
import { freshGame } from '../dev/test-fixtures.ts';
import { presentEvents } from '../fx/present.ts';
import { E, EV } from '../sim/events.ts';
import { heroKindDef } from '../sim/game-state.ts';
import { logAt, msgLogClear, msgLogSize } from './state.ts';

vi.mock('../fx/fx-play.ts', () => ({ play: vi.fn() }));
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

test('delegated choices name the hero, talent and decree without asking for an already resolved offer', () => {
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
});
