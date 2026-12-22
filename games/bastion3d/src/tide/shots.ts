// What the court throws: lances, pearls and spears that fly their own way and strike what they touch, arcs and healing
// water that leap from body to body, and mines that set each other off.
import { hypot } from '@wc3dev/core';
import { TIDE } from '../data/tide.ts';
import { mend } from '../units/ailments.ts';
import { SOL, type Soldier } from '../units/units.ts';
import { type Cast, cast, type Member, splash } from './court.ts';
import { type Foe, foe, foesNear, hurt, shove, stun } from './foes.ts';

const FLIGHT = {
  lance: { ...TIDE.lance, far: 19 },
  pearl: { ...TIDE.pearl, far: 17 },
  spear: { ...TIDE.spear, far: 18 },
  pierce: { ...TIDE.pierce, far: TIDE.pierce.length },
} as const;
type Flyer = keyof typeof FLIGHT;

/** Looses a missile from (x, y, z) at foe `mark`, or at the point the move was aimed at. It leads a walking target. */
export function loose(kind: Flyer, by: Member, x: number, y: number, z: number): Cast {
  const { speed } = FLIGHT[kind];
  const q = foe(by.mark);
  const [tx, tz, ty] = q ? [q.x, q.z, q.y] : [by.x, by.z, 1];
  const d = Math.max(0.1, hypot(tx - x, tz - z));
  const yaw = Math.atan2(tx - x, tz - z);
  const flat = kind === 'pierce';
  return cast(kind, by, x, z, yaw, {
    y,
    vx: Math.sin(yaw) * speed,
    vz: Math.cos(yaw) * speed,
    vy: flat ? (1.1 - y) / (6 / speed) : ((ty - y) / d) * speed,
    loose: true,
  });
}

/** The first bodies on the way from here to there, in the order it meets them. */
function touched(c: Cast, dt: number, r: number): Foe[] {
  const step = hypot(c.vx, c.vz) * dt;
  const [ux, uz] = [Math.sin(c.yaw), Math.cos(c.yaw)];
  const along = (q: Foe) => (q.x - c.x) * ux + (q.z - c.z) * uz;
  return foesNear(c.f, c.x + (ux * step) / 2, c.z + (uz * step) / 2, step / 2 + r)
    .filter((q) => {
      const a = along(q);
      return (
        !c.struck.has(q.key) && a > -q.r && Math.abs((q.x - c.x) * uz - (q.z - c.z) * ux) <= r + q.r && a <= step + q.r
      );
    })
    .sort((a, b) => along(a) - along(b));
}

export function flyStep(c: Cast, dt: number): void {
  if (c.end >= 0) return;
  const kind = c.kind as Flyer;
  const { r, far, speed } = FLIGHT[kind];
  for (const q of touched(c, dt, r)) {
    c.struck.add(q.key);
    if (kind === 'pierce') {
      const nth = c.struck.size - 1;
      hurt(c.by, q, TIDE.pierce.dmg * TIDE.pierce.fade ** nth);
      shove(q.key, Math.sin(c.yaw), Math.cos(c.yaw), TIDE.pierce.push);
      splash('burst', c.by, q.x, q.y, q.z, 0.9, c.yaw);
      continue;
    }
    land(c, q);
    return;
  }
  c.x += c.vx * dt;
  c.z += c.vz * dt;
  c.y = Math.max(kind === 'pierce' ? 1.1 : 0.15, c.y + c.vy * dt);
  if (c.t * speed > far) c.end = c.t;
}
function land(c: Cast, q: Foe): void {
  const { dmg } = c.by.s.def;
  Object.assign(c, { end: c.t, x: q.x, z: q.z, y: q.y });
  hurt(c.by, q, dmg);
  splash('burst', c.by, q.x, q.y, q.z, c.kind === 'lance' ? 1.6 : 0.8, c.yaw);
  if (c.kind !== 'lance' && c.kind !== 'pearl') return;
  const { splash: r, part } = TIDE[c.kind];
  for (const o of foesNear(c.f, q.x, q.z, r)) if (o.key !== q.key) hurt(c.by, o, dmg * part);
}

/** From body to body: each leap looks for the nearest one not yet touched. */
export function arcStep(c: Cast): void {
  const { hop, jumps, leap, fade } = TIDE.arc;
  while (c.end < 0 && c.t >= c.stage * hop) {
    const q = c.stage ? foesNear(c.f, c.x, c.z, leap).find((o) => !c.struck.has(o.key)) : foe(c.by.mark);
    if (!q || c.stage > jumps) {
      c.end = c.t;
      return;
    }
    c.struck.add(q.key);
    c.path.push(q.x, q.y, q.z, c.t);
    Object.assign(c, { x: q.x, z: q.z, y: q.y });
    hurt(c.by, q, c.by.s.def.dmg * fade ** c.stage);
    splash('burst', c.by, q.x, q.y, q.z, 0.5);
    c.stage++;
  }
}

const worst = (a: Soldier, b: Soldier) => a.hp / a.def.hp - b.hp / b.def.hp || a.id - b.id;
/** The friend within `r` who needs water most; the dead and the whole need none. */
export function wounded(f: number, x: number, z: number, r: number, but?: ReadonlySet<number>): Soldier | undefined {
  return SOL.filter(
    (s) => s.alive && s.f === f && s.hp < s.def.hp - 1 && !but?.has(-s.id) && hypot(s.x - x, s.z - z) <= r,
  ).sort(worst)[0];
}
/** The water travels one leap at a time and picks its next patient when it arrives, so nobody healed meanwhile and
 *  nobody dead is visited. */
export function mendStep(c: Cast): void {
  const { hop, leap, heal } = TIDE.mend;
  while (c.end < 0 && c.t >= (c.stage + 1) * hop) {
    const s = wounded(c.f, c.x, c.z, c.stage ? leap : 14, c.struck);
    if (!s || c.stage >= heal.length) {
      c.end = c.t;
      return;
    }
    c.struck.add(-s.id);
    c.path.push(s.x, 1.1, s.z, c.t);
    c.x = s.x;
    c.z = s.z;
    splash('heal', c.by, s.x, 1.4, s.z, mend(s, heal[c.stage]));
    c.stage++;
  }
}

/** Mine: flies `fly`, lies and tightens until its fuse ends or a neighbour's blast reaches it, goes off once. */
export function mineStep(c: Cast, all: readonly Cast[]): void {
  const M = TIDE.mines;
  if (c.end >= 0) {
    if (c.stage === 1 && c.t >= c.end + M.after) after(c);
    return;
  }
  const u = Math.min(1, c.t / M.fly);
  c.y = 0.45 + (1 - u) * 1.6 + Math.sin(u * Math.PI) * 1.4;
  if (c.t < c.size) return;
  c.end = c.t;
  c.stage = 1;
  for (const q of foesNear(c.f, c.x, c.z, M.r)) {
    hurt(c.by, q, M.dmg);
    stun(c.by, q, M.stun);
  }
  splash('boom', c.by, c.x, 0.5, c.z, M.r);
  // the blast runs on: whoever lies near follows, the nearer the sooner, and never before it has landed
  for (const o of all) {
    if (o === c || o.kind !== 'mine' || o.by !== c.by || o.end >= 0) continue;
    const d = hypot(o.x - c.x, o.z - c.z);
    if (d <= M.link) o.size = Math.min(o.size, Math.max(M.fly, o.t + M.hop * (0.5 + d / M.link)));
  }
}
/** The water falls back into the crater and strikes once more, lightly. */
function after(c: Cast): void {
  c.stage = 2;
  for (const q of foesNear(c.f, c.x, c.z, TIDE.mines.r * 0.8)) hurt(c.by, q, TIDE.mines.wake);
  splash('ring', c.by, c.x, 0.1, c.z, TIDE.mines.r * 0.8);
}
