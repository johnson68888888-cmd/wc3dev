// What the emperor's blows do, form by form. The hammer and the cannon belong to the first, the open sky to the second.
import { CANNON, END, isForm, TEAR } from '../data/sky-boss.ts';
import { UNIT } from '../data/sky-units.ts';
import { groundY } from '../world/heights.ts';
import { type Acts, body, muzzleOf, type P3 } from './act-kit.ts';
import type { Emperor } from './emperor.ts';
import type { Fighter } from './fighter.ts';
import { blast, type Force, inDisc, later, nearest, note, pull, rake, sector, wound } from './war.ts';

/** Told by his form: the class itself would close a ring of imports. */
const his = (f: Fighter): f is Emperor => isForm(f.id);
type Blow = (f: Emperor, k: number, p: P3) => void;
const ahead = (f: Fighter, d: number, yaw = f.yaw): [number, number, number] => {
  const [x, z] = [f.x + Math.sin(yaw) * d, f.z + Math.cos(yaw) * d];
  return [x, groundY(x, z), z];
};
/** Pressure or heat that breaks out of the ground at (x, z), `wait` seconds from now. */
function geyser(wait: number, x: number, z: number, size: number, dmg: number, f: Force = {}): void {
  later(wait, () => {
    note('geyser', x, groundY(x, z), z, 0, size);
    blast(x, z, size, dmg, { push: 2, ...f });
  });
}
/** A crescent of wind running out before him. */
function squall(f: Emperor, size: number, dmg: number, push: number): void {
  const { x, z, yaw } = f;
  note('squall', x, groundY(x, z), z, yaw, size);
  // the great one is steel, not only wind
  if (size > 15) note('scythes', x, groundY(x, z), z, yaw, size);
  const struck = new Set<number>();
  for (let k = 0; k < 8; k++)
    later(k * 0.045, () => sector(x, z, yaw, 4 + ((size - 4) * (k + 1)) / 8, 0.95, dmg, { push, stun: 0.6, struck }));
}
/** The third blow opens the heart: its current goes from body to body. */
function heart(f: Emperor): void {
  const from = f.spot([3.2, 6, 0]);
  const path: number[] = [from[0], from[1] + groundY(f.x, f.z), from[2]];
  const struck = new Set<number>();
  let [x, z, r] = [f.x, f.z, 16];
  for (let k = 0; k < 9; k++) {
    const id = nearest(x, z, r, 0, struck);
    const q = body(id);
    if (!q) break;
    struck.add(id);
    path.push(...q);
    later(k * 0.075, () => wound(id, UNIT.J2.dmg * 0.6));
    [x, z, r] = [q[0], q[2], 7];
  }
  if (path.length > 3) note('chain', path[0], path[1], path[2], f.yaw, 1, path);
}
const hammer: Blow = (f, _k, p) => {
  const y = groundY(p[0], p[2]);
  note('fulgur', p[0], y, p[2], f.yaw, 5);
  note('fork', p[0], y, p[2], 0, 1.6, [p[0] + 2, y + 22, p[2] - 2, p[0], y + 0.1, p[2]]);
  blast(p[0], p[2], 4.4, UNIT.J2.dmg, { push: 3.2, stun: 1, rim: 0.6 });
  if (++f.charge < 3) return;
  f.charge = 0;
  heart(f);
};
/** Which way the fifteen breaths of the sweep go: from his left to his right. */
const breathe: Blow = (f, k) => {
  const yaw = f.yaw + 0.98 - (k * 1.96) / 14;
  const g = ahead(f, 13, yaw);
  sector(f.x, f.z, yaw, 16, 0.13, UNIT.J2.dmg * 0.32, { push: 0.6 });
  if (k % 2 === 0) geyser(0.75, g[0], g[2], 3, UNIT.J2.dmg * 0.5);
};
const cannon: Blow = (f, _k, p) => {
  const { yaw } = f;
  const [x, z] = [p[0], p[2]];
  const { dmg } = UNIT.J2;
  note('furrow', x, groundY(x, z), z, yaw, CANNON.long);
  for (let k = 0; k < 14; k++)
    later(k * 0.1, () => rake(x, z, yaw, -1, Math.min(CANNON.long, (k + 1) * 15), 3.4, dmg * 0.55, { push: 1.2 }));
  // the trench holds the heat for a moment, then gives it back from end to end
  for (let k = 0; k < 10; k++) {
    const d = 5 + k * 4;
    geyser(1.65 + k * 0.045, x + Math.sin(yaw) * d, z + Math.cos(yaw) * d, 3.8, dmg * 0.8, { push: 3.4, stun: 0.8 });
  }
};
const roar: Blow = (f) => {
  note('pulse', f.x, groundY(f.x, f.z), f.z, f.yaw, 13, [1]);
  blast(f.x, f.z, 12, UNIT.J2.dmg * 0.2, { push: 4.5, stun: 1, rim: 1 });
};
const FIRST: Record<string, Blow> = {
  Attack: hammer,
  AttackL: hammer,
  Clap: (f) => squall(f, 19, UNIT.J2.dmg * 1.1, 5.5),
  Breath: breathe,
  Cannon: cannon,
  Wake: roar,
  Ascend: (f) => note('unveil', f.x, groundY(f.x, f.z), f.z, f.yaw, 1),
};
export const emperor: Acts = {
  hit(f, clip, k, at) {
    if (his(f)) FIRST[clip]?.(f, k, muzzleOf(f, at));
  },
};

const claw =
  (side: number): Blow =>
  (f) => {
    const { dmg } = UNIT.J3;
    sector(f.x, f.z, f.yaw, 8.6, 1.2, dmg, { push: 1.8 });
    note('cut', f.x, groundY(f.x, f.z) + 1, f.z, f.yaw, 7, [side]);
    if (f.charge > 0.5) squall(f, 13, dmg * 0.45, 1.5);
    f.charge = Math.min(1, f.charge + 0.17);
  };
const plunge: Blow = (f, _k, p) => {
  const { dmg } = UNIT.J3;
  const [x, z] = [p[0], p[2]];
  const y = groundY(x, z);
  note('sink', x, y, z, f.yaw, 10.5);
  blast(x, z, 10, dmg * 3, { push: 5, stun: 1.6, rim: 0.4 });
  // the stars he gathered come down after him
  for (let k = 0; k < 7; k++) {
    const turn = k * 0.898 + 0.4;
    const r = 7.5 + (k % 2) * 2.5;
    const [sx, sz] = [x + Math.cos(turn) * r, z + Math.sin(turn) * r];
    later(0.8 + k * 0.07, () => {
      note('starfall', sx, groundY(sx, sz), sz, 0, 2.8);
      later(0.16, () => blast(sx, sz, 2.8, dmg * 0.6, { stun: 0.5, push: 1.5 }));
    });
  }
};
const CORNER = 6.2;
const BLADE_FALL = 0.26;
const judge: Blow = (f, k, p) => {
  const { dmg } = UNIT.J3;
  if (k === 0) Object.assign(f.focus, f.aim);
  const { x, z } = f.focus;
  if (k < 4) {
    const turn = f.yaw + 0.785 + k * 1.571;
    const [cx, cz] = [x + Math.sin(turn) * CORNER, z + Math.cos(turn) * CORNER];
    note('greatsword', cx, groundY(cx, cz), cz, turn, 1, [...p, BLADE_FALL, 2.05 - f.t, x, z]);
    later(BLADE_FALL, () => blast(cx, cz, 2.8, dmg * 0.7, { stun: 1.4, push: 1 }));
    return;
  }
  note('cross', x, groundY(x, z), z, f.yaw, CORNER);
  const struck = new Set<number>();
  for (const turn of [0.785, 2.356]) {
    const yaw = f.yaw + turn;
    const [sx, sz] = [x - Math.sin(yaw) * 9, z - Math.cos(yaw) * 9];
    rake(sx, sz, yaw, 0, 18, 1.5, dmg * 1.8, { struck });
  }
  later(0.12, () => blast(x, z, 7.5, dmg * 1.6, { push: 3.5, stun: 1, rim: 0.7 }));
};
const cleave: Blow = (f, k) => {
  const { dmg } = UNIT.J3;
  const { x, z, yaw } = f;
  const rim = (u: number): [number, number, number] => ahead(f, TEAR.r, yaw + TEAR.half * (1 - 2 * u));
  if (k === 0) {
    note('tear', x, groundY(x, z), z, yaw, TEAR.r);
    for (let i = 0; i < 6; i++)
      later(i * 0.07, () => sector(x, z, yaw + TEAR.half * (1 - i * 0.4), 14, 0.21, dmg * 0.7, { stun: 0.4 }));
    const [mx, , mz] = rim(0.5);
    for (let i = 0; i < 9; i++) later(0.5 + i * 0.1, () => pull(mx, mz, 10, 0.55));
  }
  if (k !== 2) return;
  note('snap', x, groundY(x, z), z, yaw, TEAR.r);
  for (let i = 0; i < 5; i++) {
    const [bx, , bz] = rim((i + 0.5) / 5);
    blast(bx, bz, 4.2, dmg * 1.5, { push: 4, stun: 1, rim: 0.7 });
  }
};
/** The last skill, stage by stage. */
const finish: Blow = (f, k) => {
  const { dmg } = UNIT.J3;
  if (k === 0) {
    const d = Math.min(14, Math.max(9.5, Math.hypot(f.aim.x - f.x, f.aim.z - f.z)));
    const [x, y, z] = ahead(f, d);
    Object.assign(f.focus, { x, z });
    note('night', x, y, z, f.yaw, END.r);
  }
  const { x, z } = f.focus;
  const held = END.burst - END.still;
  if (k === 1) blast(x, z, END.r, dmg * 0.2, { stun: held + 0.2, rim: 1 });
  if (k === 2)
    for (let i = 0; i < 20; i++)
      later(i * 0.1, () => {
        pull(x, z, END.r + 1, 0.12 + i * 0.03);
        for (const id of inDisc(x, z, 4)) wound(id, dmg * 0.09);
      });
  if (k !== 4) return;
  note('end', x, groundY(x, z), z, f.yaw, END.r + 2);
  blast(x, z, END.r + 2, dmg * 6, { push: 8, stun: 2, rim: 0.5 });
  f.charge = 1;
};
const arrive: Blow = (f, k) => {
  const { dmg } = UNIT.J3;
  const y = groundY(f.x, f.z);
  if (k === 0) {
    note('pulse', f.x, y, f.z, f.yaw, 16, [1]);
    blast(f.x, f.z, 13, dmg * 0.6, { push: 6, stun: 1.2, rim: 0.8 });
    return;
  }
  note('quake', f.x, y, f.z, f.yaw, 11, [3, 1]);
  blast(f.x, f.z, 10, dmg, { push: 3, stun: 1, rim: 0.5 });
};
const SECOND: Record<string, Blow> = {
  Attack: claw(1),
  AttackL: claw(-1),
  Dive: plunge,
  Swords: judge,
  Rend: cleave,
  End: finish,
  Born: arrive,
};
export const ascended: Acts = {
  hit(f, clip, k, at) {
    if (!his(f)) return;
    SECOND[clip]?.(f, k, muzzleOf(f, at));
    if (k === 0 && !clip.startsWith('Attack')) f.charge = Math.min(1, f.charge + 0.3);
  },
};
