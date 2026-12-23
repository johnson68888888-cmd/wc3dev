// What lands at each beat of a clip. The clip's own times are the only ones: tide-clips.json is written by the bake.
import { hypot } from '@wc3dev/core';
import { beat, COURT, courtClip, TIDE } from '../data/tide.ts';
import { foe, foesNear, shove } from '../units/foes.ts';
import { SLIDE, slideBody } from '../world/grid.ts';
import { cast, type Member, type Move, splash } from './court.ts';
import { hurt, stun, sunder, swing } from './foes.ts';
import { loose } from './shots.ts';

const ahead = (m: Member, far: number, right = 0): [number, number] => {
  const [s, k] = [Math.sin(m.s.yaw), Math.cos(m.s.yaw)];
  return [m.s.x + s * far - k * right, m.s.z + k * far + s * right];
};
/** The weapon's head where the bake measured it at beat `k`. */
function head(m: Member, k = 0): [number, number, number] {
  const [a, y, r] = courtClip(m.id, m.clip).tip?.[k] ?? [1, 1.4, 0];
  const [x, z] = ahead(m, a, r);
  return [x, y, z];
}
/** Those in front of a melee fighter within its reach. */
function front(m: Member, reach: number, cone: number) {
  return foesNear(m.s.f, m.s.x, m.s.z, reach).filter((q) => {
    const a = Math.atan2(q.x - m.s.x, q.z - m.s.z) - m.s.yaw;
    return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) <= cone;
  });
}
function hammer(m: Member): void {
  const H = TIDE.hammer;
  const list = front(m, m.s.def.range + 0.5, H.cone);
  const main = list.find((q) => q.key === m.mark) ?? list[0];
  const dmg = swing(m);
  for (const q of list) {
    hurt(m, q, dmg * (q === main ? 1 : H.side));
    shove(q.key, Math.sin(m.s.yaw), Math.cos(m.s.yaw), H.push);
  }
  const [x, y, z] = head(m);
  if (main) splash('burst', m, x, y, z, 1, m.s.yaw);
}
function nip(m: Member): void {
  const list = front(m, m.s.def.range + 0.5, 0.7);
  const q = list.find((o) => o.key === m.mark) ?? list[0];
  if (!q) return;
  hurt(m, q, swing(m));
  splash('burst', m, q.x, q.y, q.z, 0.5, m.s.yaw);
}
function shearBite(m: Member): void {
  const S = TIDE.shear;
  for (const q of front(m, S.reach, 0.75)) {
    sunder(m, q, S.sunder, S.lasts);
    hurt(m, q, S.dmg);
    stun(m, q, 0.4);
  }
  const [x, z] = ahead(m, 1.9);
  splash('burst', m, x, 0.7, z, 1.3, m.s.yaw);
}
/** Five mines round the mark, two spasms of two and the last alone in the middle. */
function lay(m: Member, k: number): void {
  const M = TIDE.mines;
  for (const n of k === 2 ? [4] : [k * 2, k * 2 + 1]) {
    const a = n * 1.5708 + 0.6 + m.s.id;
    const r = n === 4 ? 0 : M.spread;
    cast('mine', m, m.x + Math.sin(a) * r, m.z + Math.cos(a) * r, a, {
      loose: true,
      size: M.fuse + (beat('JA', 'Mines', 2) - beat('JA', 'Mines', k)) + (n === 4 ? 0 : 0.6),
      path: [m.s.x, 1.6, m.s.z],
    });
  }
}
const BLOWS: Readonly<Record<Member['id'], (m: Member, k: number) => void>> = {
  QE: (m) => void loose('lance', m, ...head(m)),
  T1: hammer,
  PB: (m) => void loose('pearl', m, ...head(m)),
  HB: (m, k) => throwSpear(m, k, 'spear'),
  C2: nip,
  JA: (m) => {
    const [x, z] = ahead(m, 1.4);
    cast('arc', m, x, z, m.s.yaw, { y: 1.8, loose: true, path: [x, 1.8, z, 0] });
  },
};
/** Beat 0 lets go, beat 1 has the next one in hand. */
function throwSpear(m: Member, k: number, kind: 'spear' | 'pierce'): void {
  m.thrown = k ? 0 : 1;
  if (!k) loose(kind, m, ...head(m));
}
const nothing = (): void => {};
export const BEATS: Readonly<Record<Move, (m: Member, k: number) => void>> = {
  blow: (m, k) => BLOWS[m.id](m, k),
  mend: (m) => {
    const [x, z] = ahead(m, 0.6);
    cast('mend', m, x, z, m.s.yaw, { y: 1.5, loose: true, path: [x, 1.5, z, 0] });
  },
  pierce: (m, k) => throwSpear(m, k, 'pierce'),
  shear: shearBite,
  mines: lay,
  veil: (m) => {
    m.veil = TIDE.veil.hp;
    m.veilT = TIDE.veil.lasts;
    m.dents.length = 0;
    splash('ring', m, m.s.x, 0.2, m.s.z, 3);
  },
  slam: nothing,
  eddy: nothing,
  walls: nothing,
  depths: nothing,
};
/** Moves whose water is on the ground from their first moment: the warning belongs to the cast. */
export function forewarn(m: Member): void {
  const { s, move } = m;
  if (move === 'slam') cast('slam', m, s.x, s.z, s.yaw);
  else if (move === 'eddy') cast('eddy', m, m.x, m.z, 0);
  else if (move === 'walls') cast('walls', m, m.x, m.z, s.yaw);
  else if (move === 'depths') {
    const [x, z] = ahead(m, TIDE.depths.ahead);
    cast('depths', m, x, z, s.yaw);
  }
}

/** The pincer's rush: all of it between the lock and the bite, and it stops at the prey's hide. */
export function slideBy(m: Member, dt: number): void {
  const from = COURT.C2.skills.shear.lock;
  const to = beat('C2', 'Shear');
  if (m.t < from || m.t >= to) return;
  const q = foe(m.mark);
  const room = q ? hypot(q.x - m.s.x, q.z - m.s.z) - q.r - 1.55 : TIDE.shear.dash;
  const step = Math.min(Math.max(0, room), (TIDE.shear.dash / (to - from)) * dt);
  SLIDE[0] = m.s.x;
  SLIDE[1] = m.s.z;
  SLIDE[2] = Math.sin(m.s.yaw) * step;
  SLIDE[3] = Math.cos(m.s.yaw) * step;
  SLIDE[4] = 0.4;
  slideBody();
  m.s.x = SLIDE[0];
  m.s.z = SLIDE[1];
}
