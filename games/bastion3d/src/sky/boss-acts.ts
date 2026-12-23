// What the emperor's blows do in his first form, and where those of the second are kept.
import { CANNON, isForm } from '../data/sky-boss.ts';
import { groundY } from '../world/heights.ts';
import { type Acts, body, muzzleOf } from './act-kit.ts';
import { type FormBlow, SECOND, starflight } from './ascended-acts.ts';
import { blast, nearest, sector } from './blows.ts';
import type { Emperor } from './emperor.ts';
import type { Striker } from './striker.ts';
import { type By, type Force, later, note } from './war.ts';

/** Told by his form: the class itself would close a ring of imports. */
const his = (f: Striker): f is Emperor => isForm(f.id);
const ahead = (f: Striker, d: number, yaw = f.yaw): [number, number, number] => {
  const [x, z] = [f.x + Math.sin(yaw) * d, f.z + Math.cos(yaw) * d];
  return [x, groundY(x, z), z];
};
/** Pressure or heat that breaks out of the ground at (x, z), `wait` seconds from now. */
function geyser(by: By, wait: number, x: number, z: number, size: number, dmg: number, f: Force = {}): void {
  later(wait, by, { do: 'geyser', x, z, size, dmg, f: { push: 2, ...f } });
}
/** A crescent of wind running out before him. */
function squall(f: Emperor, size: number, dmg: number, push: number): void {
  const { x, z, yaw, by } = f;
  note('squall', x, groundY(x, z), z, yaw, size);
  // the great one is steel, not only wind
  if (size > 15) note('scythes', x, groundY(x, z), z, yaw, size);
  const struck = new Set<number>();
  for (let k = 0; k < 8; k++)
    later(k * 0.045, by, {
      do: 'sector',
      ...{ x, z, yaw, r: 4 + ((size - 4) * (k + 1)) / 8, half: 0.95, dmg },
      f: { push, stun: 0.6, struck },
    });
}
/** The third blow opens the heart: its current goes from body to body. */
function heart(f: Emperor): void {
  const from = f.spot([2.3, 4.3, 0]);
  const path: number[] = [from[0], from[1] + groundY(f.x, f.z), from[2]];
  const struck = new Set<number>();
  let [x, z, r] = [f.x, f.z, 16];
  for (let k = 0; k < 9; k++) {
    const id = nearest(f.by, x, z, r, 0, struck);
    const q = body(id);
    if (!q) break;
    struck.add(id);
    path.push(...q);
    later(k * 0.075, f.by, { do: 'wound', key: id, dmg: f.dmg * 0.6 });
    [x, z, r] = [q[0], q[2], 7];
  }
  if (path.length > 3) note('chain', path[0], path[1], path[2], f.yaw, 1, path);
}
const hammer: FormBlow = (f, _k, p) => {
  const y = groundY(p[0], p[2]);
  note('fulgur', p[0], y, p[2], f.yaw, 5);
  note('fork', p[0], y, p[2], 0, 1.6, [p[0] + 2, y + 22, p[2] - 2, p[0], y + 0.1, p[2]]);
  blast(f.by, p[0], p[2], 4.4, f.dmg, { push: 3.2, stun: 1, rim: 0.6 });
  if (++f.charge < 3) return;
  f.charge = 0;
  heart(f);
};
/** Which way the fifteen breaths of the sweep go: from his left to his right. */
const breathe: FormBlow = (f, k) => {
  const yaw = f.yaw + 0.98 - (k * 1.96) / 14;
  const g = ahead(f, 13, yaw);
  sector(f.by, f.x, f.z, yaw, 16, 0.13, f.dmg * 0.32, { push: 0.6 });
  if (k % 2 === 0) geyser(f.by, 0.75, g[0], g[2], 3, f.dmg * 0.5);
};
const cannon: FormBlow = (f, _k, p) => {
  const { yaw, by, dmg } = f;
  const [x, z] = [p[0], p[2]];
  note('furrow', x, groundY(x, z), z, yaw, CANNON.long);
  for (let k = 0; k < 14; k++)
    later(k * 0.1, by, {
      do: 'rake',
      ...{ x, z, yaw, from: -1, to: Math.min(CANNON.long, (k + 1) * 15), half: 3.4, dmg: dmg * 0.55 },
      f: { push: 1.2 },
    });
  // the trench holds the heat for a moment, then gives it back from end to end
  for (let k = 0; k < 10; k++) {
    const d = 5 + k * 4;
    geyser(by, 1.65 + k * 0.045, x + Math.sin(yaw) * d, z + Math.cos(yaw) * d, 3.8, dmg * 0.8, {
      push: 3.4,
      stun: 0.8,
    });
  }
};
const roar: FormBlow = (f) => {
  note('pulse', f.x, groundY(f.x, f.z), f.z, f.yaw, 13, [1]);
  blast(f.by, f.x, f.z, 12, f.dmg * 0.2, { push: 4.5, stun: 1, rim: 1 });
};
const FIRST: Record<string, FormBlow> = {
  Attack: hammer,
  AttackL: hammer,
  Clap: (f) => squall(f, 19, f.dmg * 1.1, 5.5),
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
export const ascended: Acts = {
  during: starflight,
  hit(f, clip, k, at) {
    if (!his(f)) return;
    SECOND[clip]?.(f, k, muzzleOf(f, at));
    f.kindle(k);
  },
};
