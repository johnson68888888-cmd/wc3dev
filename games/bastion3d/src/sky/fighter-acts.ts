// What each machine's blows do to the horde, by clip: wounds, throws, stuns, mending, and the notes the picture reads.
import { CROWN, UNIT, type UnitId } from '../data/sky-units.ts';
import { groundY } from '../world/heights.ts';
import { type Acts, body, muzzleOf, type P3, passed } from './act-kit.ts';
import { ascended, emperor } from './boss-acts.ts';
import { FIGHTERS, mended, worn } from './decoy.ts';
import type { Fighter } from './fighter.ts';
import { sendOff } from './flight.ts';
import { blast, inDisc, later, nearest, note, rake, rowOf, sector, wound } from './war.ts';

const guard: Acts = {
  hit(f, clip, _k, at) {
    const p = muzzleOf(f, at);
    const { dmg, body: r, reach } = UNIT.U01;
    if (clip !== 'Skill') {
      sector(f.x, f.z, f.yaw, r + reach + 0.9, 0.75, dmg, { push: 1.9 });
      note('fist', ...p, f.yaw, 1);
      return;
    }
    const y = groundY(p[0], p[2]);
    note('quake', p[0], y, p[2], f.yaw, 5.4, [3]);
    for (let k = 0; k < 3; k++)
      later(k * 0.1, () => {
        blast(p[0], p[2], 2 + k * 1.7, dmg * (k ? 0.7 : 1.4), { push: 2.6, stun: 1.2, rim: 0.8 });
      });
  },
};
/** The boom is late: it follows the machine along its path. */
const falcon: Acts = {
  hit(f, clip, _k, at) {
    const { dmg } = UNIT.U02;
    const p = muzzleOf(f, at);
    if (clip !== 'Skill') {
      sector(f.x, f.z, f.yaw, 5.4, 0.6, dmg, { push: 1.2 });
      note('rend', ...p, f.yaw, 1.1);
      return;
    }
    const yaw = f.yaw;
    const [x, z] = [f.x - Math.sin(yaw) * 4, f.z - Math.cos(yaw) * 4];
    note('gale', x, groundY(x, z), z, yaw, 22, [0.2]);
    const struck = new Set<number>();
    for (let k = 0; k < 8; k++)
      later(0.2 + k * 0.035, () => {
        rake(x, z, yaw, k * 2.8, k * 2.8 + 2.8, 2.3, dmg * 2, { push: 3, stun: 0.8, struck });
      });
  },
};
const wolf: Acts = {
  during(f, was, t) {
    if (f.clip !== 'Skill') return;
    for (const at of [0.47, 0.82, 1.18]) if (passed(at, was, t)) note('leap', f.x, groundY(f.x, f.z), f.z, f.yaw, 1);
  },
  hit(f, clip, k, at) {
    const { dmg } = UNIT.U03;
    const p = muzzleOf(f, at);
    if (clip !== 'Skill') {
      sector(f.x, f.z, f.yaw, 3.6, 0.7, dmg, { push: 0.8, stun: 0.4 });
      note('rend', ...p, f.yaw, 1.3);
      return;
    }
    if (k < 3) {
      const all = sector(f.x, f.z, f.yaw, 4, 0.9, dmg, { push: 0.6, stun: 1.6 });
      f.seals.push(...all.slice(0, 5));
      note('rend', ...p, f.yaw, 1.7);
      for (const id of all.slice(0, 5)) {
        const at3 = body(id);
        if (at3) note('seal', ...at3, 0, id, [1.95 - f.t]);
      }
      return;
    }
    howl(f, p, dmg);
  },
};
/** Every seal calls its own bolt, nearest first, so close together that the ear hears one. */
function howl(f: Fighter, p: P3, dmg: number): void {
  note('pulse', f.x, groundY(f.x, f.z), f.z, f.yaw, 5, [1]);
  const marks = [...new Set(f.seals)].filter((id) => rowOf(id) >= 0);
  if (marks.length < 3) marks.push(...inDisc(f.x, f.z, 9, new Set(marks)).slice(0, 5));
  for (const [k, id] of marks.entries())
    later(0.06 + k * 0.035, () => {
      const q = body(id);
      if (!q) return;
      const y = groundY(q[0], q[2]);
      note('fork', q[0], y, q[2], 0, 1.2, [q[0] + 1.5, y + 17, q[2] - 1, q[0], y + 0.1, q[2]]);
      blast(q[0], q[2], 2, dmg * 1.5, { push: 1, stun: 0.6 });
    });
  if (!marks.length) note('spark', ...p, f.yaw, 1.5);
}
const HEAL = 0.14;
const healer: Acts = {
  mind(f) {
    const ally = worn(f, 40);
    f.friend = ally;
    if (!ally) return undefined;
    return Math.hypot(ally.x - f.x, ally.z - f.z) > 6.5 ? [ally.x, ally.z] : 'blow';
  },
  hit(f, clip, _k, at) {
    const { dmg } = UNIT.U04;
    const p = muzzleOf(f, at);
    if (clip === 'Skill') {
      note('pulse', f.x, groundY(f.x, f.z), f.z, f.yaw, 9, [2]);
      for (const o of inMend(f, 11)) {
        mended(o, UNIT[o.id].hp * 0.45);
        note('mend', o.x, groundY(o.x, o.z), o.z, 0, UNIT[o.id].body * 1.5, [...p, o.x, chestOf(o), o.z]);
      }
      blast(f.x, f.z, 9, dmg * 1.5, { stun: 2.2, push: 1.2, rim: 1 });
      return;
    }
    const ally = worn(f, 9);
    if (ally) {
      mended(ally, UNIT[ally.id].hp * HEAL);
      note('mend', ally.x, groundY(ally.x, ally.z), ally.z, 0, UNIT[ally.id].body * 1.2, [
        ...p,
        ally.x,
        chestOf(ally),
        ally.z,
      ]);
      return;
    }
    spark(f, p, dmg);
  },
};
const inMend = (f: Fighter, r: number): Fighter[] =>
  FIGHTERS.filter((o) => o !== f && !o.down && Math.hypot(o.x - f.x, o.z - f.z) < r);
const chestOf = (f: Fighter) => groundY(f.x, f.z) + UNIT[f.id].high;
/** With nobody to mend its current goes into the horde, from body to body. */
function spark(f: Fighter, p: P3, dmg: number): void {
  const path: number[] = [...p];
  const struck = new Set<number>();
  let [x, z, r] = [f.x, f.z, UNIT.U04.reach + 2];
  for (let k = 0; k < 3; k++) {
    const id = nearest(x, z, r, 0, struck);
    const q = body(id);
    if (!q) break;
    struck.add(id);
    path.push(...q);
    later(k * 0.075, () => wound(id, dmg));
    [x, z, r] = [q[0], q[2], 5];
  }
  if (path.length > 3) note('chain', ...p, f.yaw, 1, path);
}
const scorpion: Acts = {
  far: { clip: 'Shot', from: 5, to: 20 },
  hit(f, clip, _k, at) {
    const { dmg } = UNIT.U05;
    const p = muzzleOf(f, at);
    if (clip === 'Attack') {
      sector(f.x, f.z, f.yaw, 4.9, 0.55, dmg, { push: 0.5, stun: 0.7 });
      note('rend', ...p, f.yaw, 1.7);
      return;
    }
    if (clip === 'Shot') {
      const { x, z } = f.aim;
      note('muzzle', ...p, f.yaw, 1.3, [-0.1]);
      sendOff(
        'sting',
        p,
        [x, groundY(x, z) + 0.8, z],
        Math.max(0.2, Math.hypot(x - p[0], z - p[2]) / 42),
        dmg * 0.9,
        2.4,
        f.mark,
      );
      return;
    }
    rift(f, p, dmg);
  },
};
const LONG = 24;
function rift(f: Fighter, p: P3, dmg: number): void {
  const yaw = f.yaw;
  const [x, z] = [f.x + Math.sin(yaw) * 3.4, f.z + Math.cos(yaw) * 3.4];
  note('muzzle', ...p, yaw, 2.2, [-0.3]);
  note('rift', x, groundY(x, z), z, yaw, LONG);
  const struck = new Set<number>();
  for (let k = 0; k < 8; k++)
    later(0.03 + k * 0.045, () => rake(x, z, yaw, k * 3, k * 3 + 3, 1.7, dmg * 1.6, { push: 1.4, stun: 0.9, struck }));
  // then the pressure finds its way out, column after column
  for (let k = 0; k < 6; k++)
    later(0.55 + k * 0.09, () => {
      const a = 2 + k * 4;
      blast(x + Math.sin(yaw) * a, z + Math.cos(yaw) * a, 2.6, dmg * 0.9, { push: 1.8 });
    });
}
const BLADES = 14;
const arbiter: Acts = {
  during(f, was, t) {
    if (f.clip !== 'Skill') return;
    // the blades leave his wings one by one and hang over the condemned
    for (let k = 0; k < BLADES; k++) {
      if (!passed(0.55 + k * 0.05, was, t)) continue;
      const all = inDisc(f.aim.x, f.aim.z, 7.5);
      const id = all.length ? all[k % all.length] : 0;
      const q = body(id) ?? [
        f.aim.x + Math.cos(k * 2.4) * 2.6,
        groundY(f.aim.x, f.aim.z),
        f.aim.z + Math.sin(k * 2.4) * 2.6,
      ];
      f.seals.push(id);
      const from = muzzleOf(f, [-0.4, 5 + (k % 3) * 0.6, (k % 2 ? 1 : -1) * (0.8 + (k % 5) * 0.3)]);
      note('verdict', q[0], groundY(q[0], q[2]), q[2], f.yaw, id, [
        ...from,
        1.45 - t + k * 0.012,
        k,
        2.2 - t + k * 0.012,
        f.x + Math.sin(f.yaw) * 11,
        f.z + Math.cos(f.yaw) * 11,
      ]);
      later(1.45 - t + k * 0.012 + 0.09, () => {
        const now = body(id) ?? q;
        blast(now[0], now[2], 1.3, UNIT.U06.dmg * 0.7, { stun: 1 });
      });
    }
  },
  hit(f, clip, k) {
    const { dmg } = UNIT.U06;
    const y = groundY(f.x, f.z);
    if (clip !== 'Skill') {
      sector(f.x, f.z, f.yaw, 4.2, 1.15, dmg, { push: 1 });
      note('slash', f.x, y, f.z, f.yaw, 3.7, [clip === 'AttackL' ? -1 : 1]);
      return;
    }
    if (k === 0) return;
    // the line he went through opens a moment after him
    const yaw = f.yaw;
    const [x, z] = [f.x - Math.sin(yaw) * 9.5, f.z - Math.cos(yaw) * 9.5];
    note('slash', f.x, y, f.z, yaw, 4.6, [1]);
    note('parting', x, y, z, yaw, 13, [0.32]);
    later(0.32, () => rake(x, z, yaw, 0, 13, 1.7, dmg * 2.4, { push: 1.6 }));
  },
};
const titan: Acts = {
  hit(f, clip, k, at) {
    const { dmg } = UNIT.U07;
    const p = muzzleOf(f, at);
    const y = groundY(p[0], p[2]);
    if (clip !== 'Skill') {
      blast(p[0], p[2], 3.1, dmg, { push: 2.6, stun: 0.7, rim: 0.7 });
      note('crush', p[0], y, p[2], f.yaw, 3.1);
      return;
    }
    if (k === 0) {
      note('dig', p[0], y, p[2], f.yaw, 1);
      blast(p[0], p[2], 3.4, dmg * 0.5, { push: 1.6, stun: 1.6, rim: 1 });
      return;
    }
    note('shatter', p[0], y, p[2], f.yaw, 11);
    const struck = [new Set<number>(), new Set<number>(), new Set<number>()];
    for (let w = 0; w < 3; w++)
      later(w * 0.2, () => {
        blast(p[0], p[2], 4 + w * 3.5, dmg * [1.5, 0.8, 0.6][w], { push: 3.6, stun: 1.3, rim: 1, struck: struck[w] });
      });
  },
};
const drake: Acts = {
  far: { clip: 'Breath', from: 4, to: 12 },
  hit(f, clip, k, at) {
    const { dmg } = UNIT.U08;
    const p = muzzleOf(f, at);
    if (clip === 'Attack') {
      sector(f.x, f.z, f.yaw, 6.6, 0.5, dmg, { push: 1.3, stun: 0.5 });
      note('gnash', ...p, f.yaw, 1);
      return;
    }
    if (clip === 'Breath') {
      const yaw = f.yaw + 0.42 - k * 0.21;
      note('starfire', ...p, yaw, 9.5, [0.24]);
      sector(p[0] - Math.sin(yaw) * 1.5, p[2] - Math.cos(yaw) * 1.5, yaw, 11, 0.3, dmg * 0.4, { push: 0.7 });
      return;
    }
    if (k < 4) {
      // a burning line from its feet towards the mark
      const d = Math.hypot(f.aim.x - f.x, f.aim.z - f.z);
      const a = 3.5 + (Math.max(6, d) + 0.5) * (k / 3);
      const [x, z] = [f.x + Math.sin(f.yaw) * a, f.z + Math.cos(f.yaw) * a];
      note('starfire', ...p, f.yaw, 0, [0.24, x, groundY(x, z), z]);
      blast(x, z, 2.7, dmg * 0.5, { push: 1 });
      return;
    }
    const [x, z] = [f.x + Math.sin(f.yaw) * 2, f.z + Math.cos(f.yaw) * 2];
    note('crown', x, groundY(x, z), z, f.yaw, 8.5);
    blast(x, z, 8.5, dmg * 1.8, { push: 1.2, stun: 1.6, rim: 0.6 });
    // the crystal holds them, then it bursts
    later(CROWN, () => blast(x, z, 9, dmg * 0.8, { push: 4.5, rim: 1 }));
  },
};
export const ACTS: Record<UnitId, Acts> = {
  U01: guard,
  U02: falcon,
  U03: wolf,
  U04: healer,
  U05: scorpion,
  U06: arbiter,
  U07: titan,
  U08: drake,
  J2: emperor,
  J3: ascended,
};
