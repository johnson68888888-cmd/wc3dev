// Dev gallery & #units close-up showcase: __gallery(), __showcase(), __hold(), __view(), __shot('name').
import { devSnap } from '@wc3dev/devtools';
import { startGame } from '../app/session.ts';
import { placeBuilding } from '../buildings/buildings.ts';
import { heroCastHold } from '../heroes/hero-view.ts';
import { setSpeed } from '../hud/actions.ts';
import { difficulty, menuOpen, SESSION } from '../hud/state.ts';
import { CAM } from '../render/camera.ts';
import { renderer } from '../render/render.ts';
import { ANIM } from '../sim/anim-mode.ts';
import { SOL, type Soldier, uSpawn } from '../units/units.ts';
import { Z, zSpawn } from '../zombies/zombies.ts';
import { zShowStep } from './gallery-zombies.ts';

declare global {
  interface Window {
    __view: (x: number, z: number, d?: number, yaw?: number, pitch?: number, y?: number) => void;
    __gallery: () => void;
    __showcase: (lock?: 'cycle' | 'idle' | 'walk' | 'aim', yaw?: number, dist?: number) => void;
    __hold: (t: number | null, solo?: string) => void;
    __shot: (name: string) => Promise<string>;
    __heroCast: (key: string, t?: number, hold?: boolean) => void;
  }
}

const SHOW = {
  on: false,
  t: 0,
  lock: 'cycle' as 'cycle' | 'idle' | 'walk' | 'aim',
  yaw: null as number | null,
  dist: 5.2,
  manualCam: false,
  units: [] as Soldier[],
  /** attack phase held still (s since the last hit; null: running) */
  hold: null as number | null,
};

/** Fixes the camera `d` m from (x, y, z) at the given yaw and pitch. */
window.__view = (x, z, d = 22, yaw = 0.25, pitch = 0.75, y = 0.5): void => {
  SHOW.manualCam = true;
  CAM.fix = {
    pos: [x + Math.sin(yaw) * Math.cos(pitch) * d, y + Math.sin(pitch) * d, z + Math.cos(yaw) * Math.cos(pitch) * d],
    at: [x, y, z],
  };
};

/** Opens the unobstructed close-up showcase of Ranger, Hero (守夜人) and Sniper cycling idle / walk / aim+recoil. */
export function startShowcase(lock: 'cycle' | 'idle' | 'walk' | 'aim' = 'cycle', yaw?: number, dist = 5.2): void {
  if (!SESSION.started) void startGame(difficulty.value);
  menuOpen.value = false;
  setSpeed(0);
  const hud = document.getElementById('hud');
  if (hud) hud.style.display = 'none';
  for (const s of SOL) {
    s.alive = false;
    s.dying = false;
  }
  const spots: readonly [
    'ranger' | 'hero' | 'sniper' | 'iron' | 'blademaster' | 'lichking' | 'ghoul' | 'guardsman' | 'firebearer',
    number,
    number,
  ][] = [
    ['ranger', -5.6, 11.4],
    ['sniper', -4.2, 11.4],
    ['hero', -2.8, 11.1],
    ['iron', -1.4, 11.1],
    ['blademaster', 0.0, 11.1],
    ['lichking', 1.4, 11.1],
    ['ghoul', 2.8, 11.4],
    ['guardsman', 4.2, 11.4],
    ['firebearer', 5.6, 11.4],
  ];
  SHOW.units = spots.map(([k, x, z]) => {
    const s = uSpawn(k, x, z);
    s.yaw = s.pyaw = 0.12;
    s.mode = ANIM.idle;
    s.ph = s.pph = 0;
    s.shotT = 9;
    return s;
  });
  SHOW.on = true;
  SHOW.t = 0;
  SHOW.lock = lock;
  SHOW.yaw = yaw ?? null;
  SHOW.dist = dist;
  SHOW.manualCam = false;
  SHOW.hold = null;
  showcaseStep(0);
}

function showcasePhase(): 'idle' | 'walk' | 'aim' {
  if (SHOW.lock !== 'cycle') return SHOW.lock;
  const cyc = SHOW.t % 12;
  if (cyc < 3.5) return 'idle';
  return cyc < 7.5 ? 'walk' : 'aim';
}

function stepShowcaseUnit(s: Soldier, i: number, phase: 'idle' | 'walk' | 'aim', dt: number): void {
  if (phase === 'walk') {
    s.mode = ANIM.move;
    s.ph = s.pph = (s.ph + dt * 5.2) % (Math.PI * 2);
    s.shotT = 9;
    return;
  }
  if (phase === 'aim') {
    s.mode = ANIM.attack;
    const firePeriod =
      s.def.key === 'sniper' ? 1.8 : s.def.key === 'firebearer' ? 1.6 : s.def.key === 'blademaster' ? 0.82 : 1.1;
    s.shotT = SHOW.hold ?? (SHOW.t + i * 0.35) % firePeriod;
    s.cd = firePeriod - s.shotT;
    return;
  }
  s.mode = ANIM.idle;
  s.shotT = 9;
}

/** Advances the #units showcase poses (idle -> walk -> aim + recoil) and inspection orbit; true while it runs (the
 *  game is paused, so its figures animate on real time). */
export function showcaseStep(dt: number): boolean {
  zShowStep(dt);
  if (!SHOW.on) return false;
  SHOW.t += dt;
  const phase = showcasePhase();
  for (let i = 0; i < SHOW.units.length; i++) stepShowcaseUnit(SHOW.units[i], i, phase, dt);
  if (SHOW.manualCam) return true;
  const orbitYaw = SHOW.yaw ?? Math.sin(SHOW.t * 0.28) * 0.65 + 0.18;
  CAM.fix = {
    pos: [
      Math.sin(orbitYaw) * Math.cos(0.14) * SHOW.dist,
      1.05 + Math.sin(0.14) * SHOW.dist,
      11.2 + Math.cos(orbitYaw) * Math.cos(0.14) * SHOW.dist,
    ],
    at: [0, 1.05, 11.2],
  };
  return true;
}

window.__showcase = (lock = 'cycle', yaw, dist = 5.2): void => startShowcase(lock, yaw, dist);

/** Holds the showcase's attack at phase t (s after the hit; high t = the next wind-up), and with `solo` shows only
 *  that unit: step-by-step swing shots. */
window.__hold = (t, solo): void => {
  SHOW.hold = t;
  for (const s of SHOW.units) s.alive = solo === undefined || s.def.key === solo;
};

function hordeRow(): void {
  // Horde row behind the camp, including a half-grown nest. Gallery fixtures always show through fog.
  for (const [k, x] of [
    ['hive', -11],
    ['nest', -4],
    ['spike', 1],
    ['pool', 5],
    ['nest', 11],
  ] as const) {
    const b = placeBuilding(k, x, -11, x !== 11);
    b.seen = true;
    if (!b.done) b.prog = 0.5;
  }
}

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
    ['catapult', 18.5, 6],
    ['lookout', 22, 6],
    ['well', 25.5, 6],
    ['oil', 28.5, 6],
  ] as const)
    placeBuilding(k, x, z, true);
  hordeRow();
  for (let i = 0; i < 4; i++) {
    placeBuilding('wall', -9 + i, 10, true);
    placeBuilding('swall', -5 + i, 10, true);
  }
  (['ranger', 'sniper', 'hero', 'iron', 'blademaster', 'lichking'] as const).forEach((k, i) => {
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
  window.__view(1, 2, 44, 0, 0.95);
};
/** Plays the hero's cast pose of skill `key` from t s, or holds it there. */
window.__heroCast = (key, t = 0, hold = false): void => heroCastHold(key, t, hold);
window.__shot = (name: string): Promise<string> => devSnap(renderer.domElement, name);
