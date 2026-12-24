// Cards face down: they lie and wait, stand up under a step, throw their chains and burst.
import { ART, TRAP } from '../data/arcane-lord.ts';
import { dice } from '../fx/dice.ts';
import { foe } from '../units/foes.ts';
import { groundY } from '../world/heights.ts';
import { rends, rubble } from './debris.ts';
import type { Loom } from './loom.ts';
import { wrap } from './mage-kit.ts';
import { REALM } from './realm.ts';
import {
  dustWave,
  easedTo,
  facing,
  flash,
  ground,
  HUES,
  jar,
  partWay,
  type SignShow,
  span,
  starburst,
  streamer,
} from './spells.ts';

type S = Parameters<SignShow>[1];
/** Metres a trap is long. */
const LONG = 4.4;
/** A trap waits at (x, z) now. */
const waits = (x: number, z: number): boolean =>
  REALM.due.some((d) => d.deed === 'trapwait' && Math.abs(d.x - x) + Math.abs(d.z - z) < 0.02);
function lying(l: Loom, s: S, heat: number, gone: number): void {
  l.grand.deck.put([s.x, s.y + 0.13, s.z], s.yaw, Math.PI / 2, 0, LONG, [ART.lock, heat, gone, s.seed]);
}
const laid: SignShow = (l, s, a) => {
  if (a > 0.3 && !waits(s.x, s.z)) return;
  const u = easedTo(a, 0, 0.26);
  if (u < 1) {
    const p = partWay(s.path, [s.x, s.y + 0.13, s.z], u);
    p[1] += Math.sin(Math.PI * u) * 2.6;
    l.grand.deck.put(p, s.yaw + (1 - u) * 7, (Math.PI / 2) * u, 0, 0.8 + (LONG - 0.8) * u, [ART.lock, 0.8, 0, s.seed]);
    return;
  }
  dustWave(l, s.x, s.z, 2.6, 8, a - 0.26, s.seed, 0.5);
  const armed = easedTo(a, TRAP.arm - 0.1, TRAP.arm + 0.1);
  lying(l, s, 0.12 + 0.7 * flash(a - TRAP.arm, 0.4) + armed * 0.14 * (1 + Math.sin(a * 3 + s.seed)), 0);
  for (let k = 0; k < 9; k++) {
    const v = (a * 0.35 + dice(k + s.seed, 821)) % 1;
    const p = ground(
      s.x + (dice(k + s.seed, 822) - 0.5) * 2.6,
      s.z + (dice(k + s.seed, 823) - 0.5) * 3.6,
      0.2 + v * 1.3,
    );
    l.glint(p, 0.35, HUES.arcane, armed * 1.2 * Math.sin(Math.PI * v));
  }
};
const trapgone: SignShow = (l, s, a) => {
  if (a < 0.45) lying(l, s, 0.8, span(a, 0, 0.45));
  starburst(l, [s.x, s.y + 0.3, s.z], 20, 4, 0.4, HUES.arcane, a, s.seed, 0.7, 1);
};
/** One chain, link by link, from the lock on the card to who it holds. */
export function cardChain(l: Loom, from: readonly number[], to: readonly number[], out: number, heat: number): void {
  const [dx, dy, dz] = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
  const d = Math.hypot(dx, dy, dz) * out;
  const way = [dx, dy, dz];
  const n = Math.min(34, Math.floor(d / 0.36));
  for (let k = 0; k <= n; k++) {
    const u = (k / Math.max(1, n)) * out;
    const sag = Math.sin((Math.PI * u) / Math.max(out, 0.01)) * (1 - out) * 1.2;
    l.grand.chains.along(
      [from[0] + dx * u, from[1] + dy * u + sag, from[2] + dz * u],
      way,
      (k % 2) * (Math.PI / 2),
      0.44,
      [heat],
    );
  }
}
const sprung: SignShow = (l, s, a) => {
  if (a > TRAP.blow) return;
  jar(a, 0.03, 0.15);
  const up = 1 - (1 - span(a, 0, 0.16)) ** 3;
  const front = facing(s.yaw, s.x, s.z);
  const lean = (Math.PI / 2) * (1 - up);
  // it stands up on its lower edge, and shakes once it is full
  const shake = Math.sin(a * 90) * 0.05 * easedTo(a, 0.5, 0.75);
  const mid = [
    s.x + Math.sin(front) * Math.sin(lean) * (LONG / 2) * 0.2 + shake,
    s.y + 0.1 + (LONG / 2) * Math.cos(lean) + 0.35 * up,
    s.z + Math.cos(front) * Math.sin(lean) * (LONG / 2) * 0.2,
  ];
  const heat = 0.5 + 1.4 * flash(a, 0.3) + 1.7 * easedTo(a, 0.45, TRAP.blow);
  l.grand.deck.put(mid, s.yaw + wrap(front - s.yaw) * up, lean, 0, LONG * (1 + 0.12 * easedTo(a, 0.6, TRAP.blow)), [
    ART.lock,
    heat,
    0,
    s.seed,
  ]);
  rubble(l, s, 10, 5, 0.34, a, 0);
  dustWave(l, s.x, s.z, 3.4, 9, a, s.seed, 0.6);
  const out = 1 - (1 - span(a, 0.13, 0.25)) ** 2;
  if (out <= 0) return;
  for (let k = 0; k + 3 < s.path.length; k += 4) {
    const q = foe(s.path[k + 3]);
    const to = q ? [q.x, groundY(q.x, q.z) + q.y, q.z] : s.path.slice(k, k + 3);
    cardChain(l, [mid[0], mid[1] - 0.2, mid[2]], to, out, 0.03 + heat * 0.1);
    if (out >= 1) l.glint(to, 1.6, HUES.arcane, 1.4 * flash(a - 0.25, 0.3));
  }
};
const trapblow: SignShow = (l, s, a) => {
  if (a > 1.8) return;
  jar(a, 0.07, 0.3);
  const mid = [s.x, s.y + 2.4, s.z];
  const front = facing(s.yaw, s.x, s.z);
  if (a < 0.4)
    l.grand.deck.put(mid, front, 0, 0, LONG * (1.12 + a), [ART.lock, 2.4, 0.15 + span(a, 0, 0.36) * 0.85, s.seed]);
  l.storm.glow(mid[0], mid[1], mid[2], 7, HUES.arcane, 1.1 * flash(a, 0.26));
  starburst(l, mid, 60, 17, 0.75, HUES.arcane, a, s.seed, 0.9, 9);
  starburst(l, mid, 26, 12, 0.6, HUES.pale, a, s.seed + 5, 0.7, 9);
  for (let k = 0; k < 14; k++) {
    // links of the chains, thrown about
    const [d1, d2] = [dice(k + s.seed, 831), dice(k + s.seed, 832)];
    const [turn, v] = [d1 * Math.PI * 2, 4 + 8 * d2];
    const t = Math.min(a, (4 + 4 * d1) / 9);
    const [x, z] = [s.x + Math.cos(turn) * v * t, s.z + Math.sin(turn) * v * t];
    const y = groundY(x, z) + 0.1 + Math.max(0, 2 * (1 - a) + (4 + 4 * d1) * t - 9 * t * t);
    l.grand.chains.along([x, y, z], [Math.cos(t * 9), Math.sin(t * 9), d2], 0, 0.5 * (1 - easedTo(a, 1.3, 1.8)), [
      Math.max(0, 1.2 - a),
    ]);
  }
  rubble(l, s, 22, 9, 0.5, a, 0.2);
  rends(l, s, 7, s.size * 1.1, HUES.gloom, a, 1.7);
  dustWave(l, s.x, s.z, s.size * 1.3, 14, a, s.seed, 1);
};
/** She and the card are in each other's place: a pack of cards runs from the one to the other. */
const traded: SignShow = (l, s, a) => {
  if (a > 0.7) return;
  for (const [k, p] of [
    [0, [s.x, s.y, s.z]],
    [1, s.path],
  ] as const) {
    for (let i = 0; i < 9; i++) {
      const turn = (i / 9) * Math.PI * 2 + a * 11 + k;
      const out = 1.5 * (1 - 0.5 * span(a, 0.2, 0.6));
      const at = [p[0] + Math.cos(turn) * out, p[1] + 0.5 + ((i * 0.5 + a * 7) % 4.4), p[2] + Math.sin(turn) * out];
      l.grand.deck.put(at, -turn, 0.2, 0.3, 0.75, [i % 5, 0.9, span(a, 0.25, 0.65), i + s.seed]);
    }
    starburst(l, [p[0], p[1] + 2, p[2]], 26, 8, 0.6, HUES.star, a, s.seed + k, 0.7, 3);
  }
  const u = span(a, 0, 0.22);
  streamer(
    (k) => partWay([s.x, s.y + 1.6, s.z], [s.path[0], s.path[1] + 1.6, s.path[2]], u * k),
    10,
    0.5,
    HUES.arcane,
    1 - span(a, 0.2, 0.5),
  );
};
export const TRAP_SIGNS: Readonly<Record<string, SignShow>> = { laid, trapgone, sprung, trapblow, traded };
