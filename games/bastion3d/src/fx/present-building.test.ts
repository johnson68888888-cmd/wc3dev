// Building event dispatch with a real rubble pool and no GPU: release point, organic hits, remains and reset.
import { Crowd } from '@wc3dev/figure';
import * as THREE from 'three/webgpu';
import { beforeEach, expect, test, vi } from 'vitest';
import { placeBuilding } from '../buildings/buildings.ts';
import { EVENT_FX, EVENT_PICK } from '../data/event-fx.ts';
import { RUBBLE } from '../data/fx.ts';
import { HORDE_ART, HORDE_KEYS } from '../data/horde-art.ts';
import { RUBBLE_SEC } from '../data/rules.ts';
import { SHOTS } from '../data/shots.ts';
import { ZOMBIE } from '../data/zombies.ts';
import { freeNearFp, freshGame } from '../dev/test-fixtures.ts';
import { stateHash } from '../save/state-hash.ts';
import { ANIM } from '../sim/anim-mode.ts';
import { E } from '../sim/events.ts';
import { G } from '../sim/game-state.ts';

const { play, scorchAt } = vi.hoisted(() => ({ play: vi.fn(), scorchAt: vi.fn() }));
let step: (dt: number) => void;
vi.mock('./fx.ts', () => ({
  onFxStep: (f: typeof step) => {
    step = f;
  },
}));
vi.mock('./fx-play.ts', () => ({ play }));
vi.mock('../fire/scorch-view.ts', () => ({ scorchAt }));
vi.mock('../audio/sound-at.ts', () => ({ twangAt: vi.fn() }));
vi.mock('../hud/state.ts', () => ({ msg: vi.fn() }));
vi.mock('../render/in-view.ts', () => ({ inView: () => true }));
vi.mock('../render/materials.ts', () => ({ M: { rock: new THREE.MeshBasicMaterial() } }));
vi.mock('../render/render.ts', () => ({ scene: new THREE.Scene() }));

const { BUILDING_ON, buildingHit } = await import('./present-building.ts');
const { drawRemains, fxRubble, rubbleViewReset } = await import('../buildings/rubble-view.ts');
const { scene } = await import('../render/render.ts');
const events = Object.fromEntries(BUILDING_ON);
const crowd = new Crowd(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), 64);
function remains(): number {
  crowd.begin();
  drawRemains(crowd);
  return crowd.n;
}
beforeEach(() => {
  vi.clearAllMocks();
  freshGame(true);
  rubbleViewReset();
});

test('only a scouted spike flashes at its leaning tip when a bolt launches', () => {
  const b = placeBuilding('spike', ...freeNearFp('spike', 15, 5), true);
  const fire = () => events[E.projFired](b.x, SHOTS.arrowY, b.z, Math.fround(SHOTS.bolt.scale), 0);
  fire();
  expect(play).not.toHaveBeenCalled();
  b.seen = true;
  fire();
  const [x, h, z] = HORDE_ART.tip;
  expect(play).toHaveBeenCalledWith(HORDE_ART.flash, b.x + x, h, b.z + z);
  events[E.projFired](0, SHOTS.boltY, 0, Math.fround(SHOTS.bolt.scale), 0);
  expect(play).toHaveBeenCalledTimes(1);
});

test.each(HORDE_KEYS)(
  '%s bleeds on hit and leaves fallen walkers and a scorch without changing the state hash',
  (key) => {
    const b = placeBuilding(key, ...freeNearFp(key, 15, 5), true);
    G.rules = { ...G.rules, rubble: 'off' };
    b.seen = true;
    const hash = stateHash();
    events[E.placed](b.x, 0, b.z, 0, b.id);
    expect(play).not.toHaveBeenCalled();
    buildingHit(b.x, b.z, EVENT_PICK.bldHardHit, b.id);
    expect(play).toHaveBeenCalledWith(EVENT_FX.zombieHitHard, b.x, expect.any(Number), b.z);
    events[E.bldDestroyed](b.x, 0, b.z, 0, b.id);
    expect(play).toHaveBeenLastCalledWith(EVENT_FX.fleshRuin, b.x, 0, b.z, b.def.w);
    expect(EVENT_FX.fleshRuin).not.toHaveProperty('debris');
    expect(scorchAt).toHaveBeenCalledWith(b.x, b.z, b.def.w);
    expect(remains()).toBeGreaterThan(0);
    expect(crowd.next.mode).toBe(ANIM.die);
    expect(scene.children.some((o) => o instanceof THREE.InstancedMesh && o.visible)).toBe(false);
    step(ZOMBIE.corpseT + 0.1);
    expect(remains()).toBe(0);
    expect(stateHash()).toBe(hash);
  },
);

test('the remains follow the rubble lifetime and are cleared between maps', () => {
  const b = placeBuilding('pool', ...freeNearFp('pool', 15, 5), true);
  b.seen = true;
  for (const rubble of ['normal', 'permanent'] as const) {
    G.rules = { ...G.rules, rubble };
    events[E.bldDestroyed](b.x, 0, b.z, 0, b.id);
    step(ZOMBIE.corpseT);
    expect(remains()).toBeGreaterThan(0);
    step(RUBBLE_SEC.normal);
    expect(remains() > 0).toBe(rubble === 'permanent');
    rubbleViewReset();
    expect(remains()).toBe(0);
  }
});

test('player buildings still play the regular collapse recipe', () => {
  const b = placeBuilding('house', ...freeNearFp('house', 15, 5), true);
  events[E.bldDestroyed](b.x, 0, b.z, 0, b.id);
  expect(play).toHaveBeenCalledWith(
    b.def.w >= EVENT_PICK.bigW ? EVENT_FX.bigRuin : EVENT_FX.ruin,
    b.x,
    0,
    b.z,
    b.def.w,
  );
  expect(scorchAt).not.toHaveBeenCalled();
  expect(remains()).toBe(0);
});

test('mixed rubble hides every corpse slot from the rock draw, including after ring wrap', () => {
  G.rules = { ...G.rules, rubble: 'permanent' };
  const rocks = scene.children.find((o) => o instanceof THREE.InstancedMesh);
  if (!(rocks instanceof THREE.InstancedMesh)) throw new Error('missing rock batch');
  fxRubble(0, 0, 1, true);
  fxRubble(0, 0, 1);
  const matrix = new THREE.Matrix4();
  rocks.getMatrixAt(0, matrix);
  expect(matrix.determinant()).toBe(0);
  expect(rocks.visible).toBe(true);
  for (let n = 0; n < RUBBLE.max; n += RUBBLE.min) fxRubble(0, 0, 1, true);
  expect(rocks.visible).toBe(false);
  expect(remains()).toBeGreaterThan(0);
  for (let n = 0; n < RUBBLE.max; n += RUBBLE.min) fxRubble(0, 0, 1);
  expect(rocks.visible).toBe(true);
  expect(remains()).toBe(0);
});
