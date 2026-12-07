// Dev gallery (console): __gallery() lays out every building, soldier and zombie variant; __view, __shot('name').
import { devSnap } from '@wc3dev/devtools';
import { placeBuilding } from './buildings.ts';
import { CAM } from './camera.ts';
import { heroCastHold } from './hero-view.ts';
import { setSpeed } from './hud/actions.ts';
import { difficulty, SESSION } from './hud/state.ts';
import { renderer } from './render.ts';
import { startGame } from './session.ts';
import { uSpawn } from './units.ts';
import { Z, zSpawn } from './zombies.ts';

declare global {
  interface Window {
    __view: (x: number, z: number, d?: number, yaw?: number, pitch?: number, y?: number) => void;
    __gallery: () => void;
    __shot: (name: string) => Promise<string>;
    __heroCast: (key: string, t?: number, hold?: boolean) => void;
  }
}

/** Fixes the camera `d` m from (x, y, z) at the given yaw and pitch. */
window.__view = (x, z, d = 22, yaw = 0.25, pitch = 0.75, y = 0.5): void => {
  CAM.fix = {
    pos: [x + Math.sin(yaw) * Math.cos(pitch) * d, y + Math.sin(pitch) * d, z + Math.cos(yaw) * Math.cos(pitch) * d],
    at: [x, y, z],
  };
};
/** Pauses the game, lays every building, soldier and zombie variant out near the camp and frames them. */
window.__gallery = (): void => {
  if (!SESSION.started) void startGame(difficulty.value);
  setSpeed(0);
  for (const [k, x, z] of [
    ['house', -9, 6],
    ['saw', -5, 6],
    ['tower', -1.5, 6],
    ['ballista', 2, 6],
    ['barracks', 6, 6],
    ['altar', 10.5, 6],
    ['shop', 14.5, 6],
  ] as const)
    placeBuilding(k, x, z, true);
  for (let i = 0; i < 4; i++) {
    placeBuilding('wall', -9 + i, 10, true);
    placeBuilding('swall', -5 + i, 10, true);
  }
  (['ranger', 'sniper', 'hero', 'ranger', 'sniper'] as const).forEach((k, i) => {
    const s = uSpawn(k, -0.5 + i * 1.1, 11);
    s.yaw = 0.25;
  });
  // type, vr (common look), rank (ZRANK: camp leader 3, elite 1, champion 2), drawn scale
  [
    [0, 0.2, 0, 1],
    [0, 0.8, 0, 1],
    [1, 0.3, 0, 1],
    [2, 0.3, 0, 1],
    [0, 0.2, 3, 1.45],
    [1, 0.4, 1, 1.2],
    [2, 0.3, 3, 1.3],
    [2, 0.3, 2, 1.75],
  ].forEach(([t, vr, rank, sc], i) => {
    if (t !== 0 && t !== 1 && t !== 2) return;
    const ranked = i >= 4;
    zSpawn(t, ranked ? 2 + (i - 4) * 2.6 : 4.5 + i * 1.4, ranked ? 15 : 11, false, 0);
    const j = Z.n - 1;
    Z.vr[j] = vr;
    Z.rank[j] = rank;
    Z.sc[j] = sc;
    Z.yaw[j] = Z.pyaw[j] = 0.25;
  });
  window.__view(-1, 7, 24);
};
/** Plays the hero's cast pose of skill `key` from t s, or holds it there. */
window.__heroCast = (key, t = 0, hold = false): void => heroCastHold(key, t, hold);
window.__shot = (name: string): Promise<string> => devSnap(renderer.domElement, name);
