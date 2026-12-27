// Dev close-up of the zombie figures walking, idling, attacking or dying in place: __zshow(lock, ranked, yaw, dist).

import { startGame } from '../app/session.ts';
import { ZRANK, ZTYPE } from '../data/zombies.ts';
import { setSpeed } from '../hud/actions.ts';
import { difficulty, menuOpen, SESSION } from '../hud/state.ts';
import { CAM } from '../render/camera.ts';
import { ANIM } from '../sim/anim-mode.ts';
import { releaseSoldier, SOL } from '../units/units.ts';
import { Z, type ZType, zSpawn } from '../zombies/zombies.ts';

type Lock = 'idle' | 'walk' | 'attack' | 'die';

declare global {
  interface Window {
    __zshow: (lock?: Lock, ranked?: boolean, yaw?: number, dist?: number, focus?: number) => void;
  }
}

/** Showcase row: type, vr (look), rank. */
const COMMON: readonly (readonly [ZType, number, number])[] = [
  [ZTYPE.walker, 0.2, ZRANK.none],
  [ZTYPE.walker, 0.8, ZRANK.none],
  [ZTYPE.runner, 0.3, ZRANK.none],
  [ZTYPE.fat, 0.3, ZRANK.none],
];
const RANKED: readonly (readonly [ZType, number, number])[] = [
  [ZTYPE.walker, 0.2, ZRANK.leader],
  [ZTYPE.runner, 0.4, ZRANK.elite],
  [ZTYPE.fat, 0.3, ZRANK.leader],
  [ZTYPE.fat, 0.3, ZRANK.champion],
  [ZTYPE.walker, 0.5, ZRANK.bloat],
  [ZTYPE.walker, 0.5, ZRANK.ram],
];
/** Gait phase speed (rad/s) per zombie type while walking in place. */
const PH_RATE = [4.2, 7.5, 3.2, 3];
const CENTER = [0, 1.0, 11.2] as const;
const LOCK_MODE: Record<Lock, number> = { idle: ANIM.idle, walk: ANIM.move, attack: ANIM.attack, die: ANIM.die };

const GAP = 2.3;

const ZS = { on: false, lock: 'walk' as Lock, t: 0, yaw: 0.3, dist: 6, focus: -1, ids: [] as number[], mid: 1.5 };

window.__zshow = (lock = 'walk', ranked = false, yaw = 0.3, dist = 9, focus = -1): void => {
  if (!SESSION.started) void startGame(difficulty.value);
  menuOpen.value = false;
  setSpeed(0);
  const hud = document.getElementById('hud');
  if (hud) hud.style.display = 'none';
  for (const s of SOL) {
    releaseSoldier(s);
    s.dying = false;
  }
  // park every other zombie (camp guards, an earlier row) far off screen; the sim is paused
  for (let i = 0; i < Z.n; i++) Z.x[i] = Z.px[i] = -999;
  const row = ranked ? RANKED : COMMON;
  ZS.ids = row.map(([type, vr, rank], k) => {
    const i = zSpawn(type, CENTER[0] + (k - (row.length - 1) / 2) * GAP, CENTER[2], true, 0);
    Z.vr[i] = vr;
    Z.rank[i] = rank;
    Z.sc[i] = 1;
    Z.yaw[i] = Z.pyaw[i] = 0.2;
    return i;
  });
  Object.assign(ZS, { on: true, lock, t: 0, yaw, dist, focus, mid: (row.length - 1) / 2 });
};

/** Keeps the showcase zombies cycling their gait in place and frames them. */
export function zShowStep(dt: number): void {
  if (!ZS.on) return;
  ZS.t += dt;
  const mode = LOCK_MODE[ZS.lock];
  for (const i of ZS.ids) {
    Z.mode[i] = mode;
    Z.ph[i] = Z.pph[i] = (Z.ph[i] + dt * PH_RATE[Z.type[i]]) % (Math.PI * 2);
    // the death fall replays every 2.5 s
    Z.mt[i] = ZS.lock === 'die' ? ZS.t % 2.5 : ZS.t;
  }
  if (ZS.dist <= 0) return; // dist 0: the camera is left to __view
  const p = 0.12;
  const x = ZS.focus >= 0 ? CENTER[0] + (ZS.focus - ZS.mid) * GAP : CENTER[0];
  CAM.fix = {
    pos: [
      x + Math.sin(ZS.yaw) * Math.cos(p) * ZS.dist,
      CENTER[1] + Math.sin(p) * ZS.dist,
      CENTER[2] + Math.cos(ZS.yaw) * Math.cos(p) * ZS.dist,
    ],
    at: [x, CENTER[1], CENTER[2]],
  };
}
