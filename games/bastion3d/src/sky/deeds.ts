// The blows that land later (war.ts LateBlow), carried out when their time has come.
import { END } from '../data/sky-boss.ts';
import { DOOM } from '../data/sky-war.ts';
import { groundY } from '../world/heights.ts';
import { body } from './act-kit.ts';
import { underSun } from './ascended-acts.ts';
import { blast, hit, inDisc, pull, rake, sector } from './blows.ts';
import { fighterBy } from './roster.ts';
import { type By, type LateBlow, note, WAR } from './war.ts';

type Doer<K extends LateBlow['do']> = (by: By, d: Extract<LateBlow, { do: K }>) => void;
/** Seconds between two draughts of the sun. */
const DRAUGHT = 0.1;
const DOERS: { readonly [K in LateBlow['do']]: Doer<K> } = {
  blast: (by, d) => blast(by, d.x, d.z, d.r, d.dmg, d.f),
  rake: (by, d) => void rake(by, d.x, d.z, d.yaw, d.from, d.to, d.half, d.dmg, d.f),
  sector: (by, d) => void sector(by, d.x, d.z, d.yaw, d.r, d.half, d.dmg, d.f),
  wound: (by, d) => hit(by, d.key, d.dmg),
  geyser(by, { x, z, size, dmg, f }) {
    note('geyser', x, groundY(x, z), z, 0, size);
    blast(by, x, z, size, dmg, f);
  },
  bolt(by, { key, dmg }) {
    const q = body(key);
    if (!q) return;
    const y = groundY(q[0], q[2]);
    note('fork', q[0], y, q[2], 0, 1.2, [q[0] + 1.5, y + 17, q[2] - 1, q[0], y + 0.1, q[2]]);
    blast(by, q[0], q[2], 2, dmg, { push: 1, stun: 0.6 });
  },
  pin(by, { key, x, z, dmg }) {
    const q = body(key) ?? [x, 0, z];
    blast(by, q[0], q[2], 1.3, dmg, { stun: 1 });
  },
  draw(by, { x, z, dmg }) {
    pull(by, x, z, END.r + 1, 0.16, DRAUGHT);
    for (const q of inDisc(by, x, z, 9)) hit(by, q.key, dmg);
  },
  // whoever is in its way is under it
  roll(by, { dmg }) {
    const f = fighterBy(by.who);
    if (f) blast(by, ...underSun(f), 6.5, dmg, { stun: 0.6, rim: 0.8 });
  },
  aftershock(by, { x, z, yaw, dmg }) {
    note('aftershock', x, groundY(x, z), z, yaw, END.r + 5);
    blast(by, x, z, END.r + 5, dmg, { push: 5, stun: 1, rim: 1 });
  },
  ember(by, { x, z }) {
    blast(by, x, z, 3, DOOM.ember, { push: 2 });
    note('nova', x, groundY(x, z), z, 0, 2.6);
  },
};
/** Lands everything that has fallen due, in the order it was called for. */
export function runLate(): void {
  const { due } = WAR;
  let kept = 0;
  for (let k = 0; k < due.length; k++) {
    const d = due[k];
    if (d.at > WAR.time) due[kept++] = d;
    else (DOERS[d.deed.do] as (by: By, deed: LateBlow) => void)(d.by, d.deed);
  }
  due.length = kept;
}
