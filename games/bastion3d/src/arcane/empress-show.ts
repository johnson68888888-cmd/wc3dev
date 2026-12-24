// The well the empress opens: it draws in all round it and falls in upon itself.
import { dice } from '../fx/dice.ts';
import { wellPages } from './folio-show.ts';
import { wellCards } from './fusion-show.ts';
import { dustWave, easedTo, flash, HUES, jar, type SignShow, starburst } from './spells.ts';
import { wellBreaks, wellTides } from './tide-show.ts';

const TAU4 = Math.PI * 2;
const well: SignShow = (l, s, a) => {
  if (a > 0.62) return;
  wellCards(l, s, a);
  wellPages(l, s, a, false);
  wellTides(l, s, a);
  const p = [s.x, s.y + 1.5, s.z];
  const on = easedTo(a, 0, 0.15);
  l.eclipse.sun(p, 1.35 * on * (1 + 0.05 * Math.sin(a * 50)) * (1 - 0.6 * easedTo(a, 0.5, 0.6)), a, 1.1 * on);
  for (let k = 0; k < 12; k++) {
    const u = (a * 2.2 + dice(k + s.seed, 471)) % 1;
    const turn = dice(k + s.seed, 472) * TAU4 + u * 2;
    const out = s.size * (1 - u);
    l.storm.fire.rock.push(
      s.x + Math.cos(turn) * out,
      s.y + 0.2 + u,
      s.z + Math.sin(turn) * out,
      0.24,
      0.2,
      0.3,
      turn,
      a * 9,
      0,
      0.4,
    );
  }
};
const collapse: SignShow = (l, s, a) => {
  if (a > 2.4) return;
  jar(a, 0.1, 0.35);
  wellBreaks(l, s, a);
  wellPages(l, s, a, true);
  const { x, y, z, size } = s;
  l.storm.glow(x, y + 1.4, z, 7, HUES.sun, 1.2 * flash(a, 0.16));
  l.storm.ring(x, y, z, size, HUES.sun, s.seed, a / 0.4);
  if (a < 0.05) l.storm.fire.field.ring(x, z, 0, size * 0.6, 0.8, 0.5);
  starburst(l, [x, y + 1.2, z], 44, 16, 0.6, HUES.sun, a, s.seed, 0.9, 9);
  dustWave(l, x, z, size * 1.2, 12, a, s.seed, 1.1);
};
export const EMPRESS_SIGNS: Readonly<Record<string, SignShow>> = { well, collapse };
