// What the titan's blows do: a fist on the mark ahead of him, and the hill he tears out and hurls.
import { UNIT } from '../data/sky-units.ts';
import { groundY } from '../world/heights.ts';
import { type Acts, hillFall, muzzleOf } from './act-kit.ts';
import { blast, later, note } from './war.ts';

export const titan: Acts = {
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
    const at3 = hillFall(f);
    note('shatter', ...at3, f.yaw, 11, [f.x, f.z]);
    const struck = [new Set<number>(), new Set<number>(), new Set<number>()];
    for (let w = 0; w < 3; w++)
      later(w * 0.2, () => {
        blast(at3[0], at3[2], 4 + w * 3.5, dmg * [1.5, 0.8, 0.6][w], {
          push: 3.6,
          stun: 1.3,
          rim: 1,
          struck: struck[w],
        });
      });
  },
};
