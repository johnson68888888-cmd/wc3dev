// What the titan's blows do: a fist on the mark ahead of him, and the hill he tears out and hurls.
import { groundY } from '../world/heights.ts';
import { type Acts, hillFall, muzzleOf } from './act-kit.ts';
import { blast } from './blows.ts';
import { later, note } from './war.ts';

export const titan: Acts = {
  hit(f, clip, k, at) {
    const { by, dmg } = f;
    const p = muzzleOf(f, at);
    const y = groundY(p[0], p[2]);
    if (clip !== 'Skill') {
      blast(by, p[0], p[2], 3.1, dmg, { push: 2.6, stun: 0.7, rim: 0.7 });
      note('crush', p[0], y, p[2], f.yaw, 3.1);
      return;
    }
    if (k === 0) {
      note('dig', p[0], y, p[2], f.yaw, 1);
      blast(by, p[0], p[2], 3.4, dmg * 0.5, { push: 1.6, stun: 1.6, rim: 1 });
      return;
    }
    const at3 = hillFall(f);
    note('shatter', ...at3, f.yaw, 11, [f.x, f.z]);
    for (let w = 0; w < 3; w++)
      later(w * 0.2, by, {
        do: 'blast',
        ...{ x: at3[0], z: at3[2], r: 4 + w * 3.5, dmg: dmg * [1.5, 0.8, 0.6][w] },
        f: { push: 3.6, stun: 1.3, rim: 1 },
      });
  },
};
