// What the second form's blows do. All of it comes out of his own body: claws, his own fall, one sword, his two hands
// under the whole field, and the sun he carries between his wings.
import { END, INVERT, VERDICT } from '../data/sky-boss.ts';
import { UNIT } from '../data/sky-units.ts';
import { groundY } from '../world/heights.ts';
import { zBoss } from '../zombies/zombies.ts';
import { type Acts, body, type P3, passed } from './act-kit.ts';
import type { Emperor } from './emperor.ts';
import type { Fighter } from './fighter.ts';
import { fieldTurn, raise } from './lifted.ts';
import { blast, inDisc, later, note, pull, rake, rowOf, sector, swirl, wound } from './war.ts';

export type FormBlow = (f: Emperor, k: number, p: P3) => void;
const { dmg } = UNIT.J3;

/** The claw goes through crowd and ground; what it leaves open bursts a moment later, all the way out. */
const claw =
  (side: number): FormBlow =>
  (f) => {
    const { x, z, yaw } = f;
    sector(x, z, yaw, 13.5, 0.75, dmg * 0.75, { push: 1.2, stun: 0.6 });
    note('maul', x, groundY(x, z), z, yaw, 16.5, [side]);
    later(0.42, () => sector(x, z, yaw, 16.5, 0.5, dmg * 0.65, { push: 3, stun: 0.5 }));
  };
/** He is what falls. */
const plunge: FormBlow = (f, k, p) => {
  if (k === 0) {
    note('launch', f.x, groundY(f.x, f.z), f.z, f.yaw, 5);
    blast(f.x, f.z, 5, dmg * 0.3, { push: 3 });
    return;
  }
  const [x, z] = [p[0], p[2]];
  note('crater', x, groundY(x, z), z, f.yaw, 11);
  const struck = new Set<number>();
  for (let w = 0; w < 4; w++)
    later(w * 0.07, () => {
      blast(x, z, 3.5 + w * 2.8, dmg * [4, 2.6, 1.8, 1.2][w], { push: 5, stun: 1.6, rim: 0.8, struck });
    });
};
/** One sword, one line; the ground stands open, and shuts. */
const verdict: FormBlow = (f, k) => {
  if (k === 0) return;
  const { x, z, yaw } = f;
  const [dx, dz] = [Math.sin(yaw), Math.cos(yaw)];
  const mid = VERDICT.from + VERDICT.long / 2;
  const [mx, mz] = [x + dx * mid, z + dz * mid];
  note('cleft', mx, groundY(mx, mz), mz, yaw, VERDICT.long, [f.full ? 1 : 0]);
  const lanes: [number, number, number][] = [[mx, mz, yaw]];
  if (f.full) lanes.push([mx, mz, yaw + Math.PI / 2]);
  for (const [i, [cx, cz, way]] of lanes.entries()) {
    const half = VERDICT.long / 2;
    later(i * 0.2, () => rake(cx, cz, way, -half, half, 5, dmg * 4, { push: 1.5, stun: 1.6 }));
    // it erupts from his feet outwards, then shuts
    for (let k = 0; k < 4; k++) {
      const from = -half + (k * half) / 2;
      later(VERDICT.bursts + k * 0.13, () => rake(cx, cz, way, from, from + half / 2, 5, dmg * 0.8, { stun: 0.6 }));
    }
    later(VERDICT.shuts, () => rake(cx, cz, way, -half, half, 5, dmg * 0.8, { push: 2.5, stun: 0.6 }));
  }
};
const invert: FormBlow = (f, k) => {
  const r = INVERT.r * (f.full ? 1.25 : 1);
  if (k === 0) {
    const d = Math.min(16, Math.max(9, Math.hypot(f.aim.x - f.x, f.aim.z - f.z)));
    Object.assign(f.focus, { x: f.x + Math.sin(f.yaw) * d, z: f.z + Math.cos(f.yaw) * d });
    const { x, z } = f.focus;
    note('weightless', x, groundY(x, z), z, f.yaw, r);
    const all = inDisc(x, z, r).filter((id) => !zBoss(rowOf(id)));
    blast(x, z, r, dmg * 0.1, { stun: INVERT.down - INVERT.lift + 0.3, rim: 1 });
    raise(all);
    return;
  }
  const { x, z } = f.focus;
  note('slam', x, groundY(x, z), z, f.yaw, r);
  blast(x, z, r, dmg * 4.2, { stun: 1.2, rim: 0.9 });
  // the wave of it goes on over the ground outside
  later(0.12, () => blast(x, z, r * 1.5, dmg * 0.6, { push: 4, stun: 0.6, rim: 0.7 }));
};
/** The ground under the sun he is pressing on. */
const under = (f: Fighter): [number, number] => [f.x + Math.sin(f.yaw) * END.arm, f.z + Math.cos(f.yaw) * END.arm];
/** The last skill: he draws the stars out of the sky into one sun, and rolls it over them. */
const finish: FormBlow = (f, k) => {
  if (k === 0) {
    const d = Math.min(20, Math.max(16, Math.hypot(f.aim.x - f.x, f.aim.z - f.z)));
    const [x, z] = [f.x + Math.sin(f.yaw) * d, f.z + Math.cos(f.yaw) * d];
    Object.assign(f.focus, { x, z });
    note('night', x, groundY(x, z), z, f.yaw, END.r);
  }
  const { x, z } = f.focus;
  const held = END.burst - END.still;
  if (k === 1) blast(x, z, END.r, dmg * 0.2, { stun: held + 0.2, rim: 1 });
  if (k === 2)
    for (let i = 0; i < 16; i++)
      later(i * 0.1, () => {
        pull(x, z, END.r + 1, 0.16);
        for (const id of inDisc(x, z, 9)) wound(id, dmg * 0.06);
      });
  if (k === 3) {
    const [sx, sz] = under(f);
    note('sunk', sx, groundY(sx, sz), sz, f.yaw, 7);
    blast(sx, sz, 8, dmg, { stun: 1.4, rim: 0.7 });
    // whoever is in its way is under it
    for (let i = 1; i < 10; i++) later(i * 0.12, () => blast(...under(f), 6.5, dmg * 0.25, { stun: 0.6, rim: 0.8 }));
  }
  if (k !== 4) return;
  note('supernova', x, groundY(x, z), z, f.yaw, END.r + 2);
  blast(x, z, END.r + 2, dmg * 5, { push: 8, stun: 2, rim: 0.6 });
  if (!f.full) return;
  later(0.75, () => {
    note('pulse', x, groundY(x, z), z, f.yaw, END.r + 4, [1]);
    blast(x, z, END.r + 5, dmg * 2, { push: 5, stun: 1, rim: 1 });
  });
};
const arrive: FormBlow = (f, k) => {
  const y = groundY(f.x, f.z);
  if (k === 0) {
    note('pulse', f.x, y, f.z, f.yaw, 16, [1]);
    blast(f.x, f.z, 13, dmg * 0.6, { push: 6, stun: 1.2, rim: 0.8 });
    return;
  }
  note('quake', f.x, y, f.z, f.yaw, 11, [3, 1]);
  blast(f.x, f.z, 10, dmg, { push: 3, stun: 1, rim: 0.5 });
};
export const SECOND: Record<string, FormBlow> = {
  Attack: claw(1),
  AttackL: claw(-1),
  Dive: plunge,
  Verdict: verdict,
  Invert: invert,
  End: finish,
  Born: arrive,
};
/** He goes with his sun: down to where it lands, and on behind it as it rolls. */
function follow(f: Emperor, was: number, t: number): void {
  if (t < END.cast || was >= END.burst) return;
  const [till, short] = t < END.land ? [END.land, END.rolls] : [END.burst - 0.18, 0];
  if (was >= till) return;
  const [dx, dz] = [Math.sin(f.yaw), Math.cos(f.yaw)];
  const left = (f.focus.x - f.x) * dx + (f.focus.z - f.z) * dz - END.arm - short;
  const by = left * Math.min(1, (t - was) / (till - was));
  f.x += dx * by;
  f.z += dz * by;
}
/** While he is out of sight he crosses the field: he comes down on them, wherever they have gone. */
export const starflight: Acts['during'] = (f: Fighter, was, t) => {
  if (f.clip === 'End') follow(f as Emperor, was, t);
  if (f.clip === 'Invert')
    swirl((f as Emperor).focus, INVERT.r * 1.3, fieldTurn(t - INVERT.lift) - fieldTurn(was - INVERT.lift));
  if (f.clip !== 'Dive' || !passed(0.85, was, t)) return;
  const at = body(f.mark);
  if (at) Object.assign(f.aim, { x: at[0], z: at[2] });
  const [dx, dz] = [f.aim.x - f.x, f.aim.z - f.z];
  const d = Math.hypot(dx, dz) || 1;
  // his fist is what lands on them
  const by = d - 6;
  f.x += (dx / d) * by;
  f.z += (dz / d) * by;
  f.yaw = Math.atan2(dx, dz);
};
