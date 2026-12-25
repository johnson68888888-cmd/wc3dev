// The order of texture uploads: all behind the menu, only what is shown for a waiting player, the rest in play.
import * as THREE from 'three/webgpu';
import { expect, it, vi } from 'vitest';
import { LOAD } from '../data/load.ts';
import { textureTurn } from './texture-queue.ts';

const at = vi.hoisted(() => ({ waits: true, up: true, frames: [] as (() => void)[] }));
const scene = await vi.hoisted(async () => new (await import('three/webgpu')).Scene());
vi.mock('./render.ts', () => ({ scene }));
vi.mock('../app/engine-bridge.ts', () => ({
  engineUp: () => at.up,
  playerWaits: () => at.waits,
  menuTurn: async () => {},
  nextFrame: () => new Promise<void>((go) => at.frames.push(go)),
}));

const settle = (): Promise<void> => new Promise((go) => setTimeout(go));
async function frame(): Promise<void> {
  for (const go of at.frames.splice(0)) go();
  await settle();
}
/** About 5.3 MB. */
function texture(): THREE.Texture {
  return new THREE.Texture({ width: 2048, height: 2048 } as HTMLImageElement);
}
const sent: string[] = [];
const ask = (name: string, t: THREE.Texture): void => void textureTurn(t).then(() => sent.push(name));

it('sends what is shown first, then a few MB a frame once play has settled', async () => {
  const [wall, hidden, a, b, c] = Array.from({ length: 5 }, texture);
  const shown = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ map: wall }));
  const later = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ map: hidden }));
  later.visible = false;
  scene.add(shown, later);
  for (const [name, t] of Object.entries({ a, b, c, hidden, wall })) ask(name, t);
  await settle();
  for (let i = 0; i < 5; i++) await frame();
  expect(sent).toEqual(['wall']);
  at.waits = false;
  later.visible = true;
  await frame();
  expect(sent, 'something that comes into the scene goes at once').toEqual(['wall', 'hidden']);
  for (let i = 1; i < LOAD.settleFrames; i++) await frame();
  expect(sent).toHaveLength(2);
  await frame();
  expect(sent).toEqual(['wall', 'hidden', 'a', 'b']);
  await frame();
  expect(sent).toHaveLength(5);
});

it('sends everything behind the menu', async () => {
  Object.assign(at, { waits: false, up: false });
  await frame();
  sent.length = 0;
  ask('x', texture());
  ask('y', texture());
  await settle();
  expect(sent).toEqual(['x', 'y']);
});
