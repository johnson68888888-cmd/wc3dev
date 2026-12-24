// What hangs about the court while it fights: power gathering where a spell will leave the hand, the master's six
// lights, a drawn bowstring, frost, embers and seals on those they have marked, ground that burns.
import { LIGHTS, mageClip } from '../data/arcane.ts';
import { dice } from '../fx/dice.ts';
import type { Tint } from '../fx/fire-stage.ts';
import { crawl } from '../sky/volt.ts';
import { foe } from '../units/foes.ts';
import { groundY } from '../world/heights.ts';
import { firewallAt } from './archmage-show.ts';
import { ELITE_GARB, type Garb } from './garb-show.ts';
import type { Loom } from './loom.ts';
import type { Mage } from './mage.ts';
import type { MageBody } from './mage-view.ts';
import { EMBERS, FROST, SEALS } from './marks.ts';
import { REALM } from './realm.ts';
import { LORD_GARB } from './regalia-show.ts';
import { easedTo, HUES, partWay, span, streamer, VIOLET_BOLT } from './spells.ts';
import { follow, type Worn } from './wake.ts';

const TAU7 = Math.PI * 2;
type At = [number, number, number];
interface Focus {
  /** Weapon and metres up its haft where the power gathers; without one the right hand. */
  gear?: string;
  up?: number;
  tint: Tint;
  size: number;
}
const FOCI: Record<Mage['id'], Focus> = {
  F1: { gear: 'W01', up: 1.55, tint: HUES.star, size: 1.5 },
  S03A: { tint: HUES.arcane, size: 1.4 },
  S07: { tint: HUES.sun, size: 1.5 },
  E01S: { gear: 'W03', up: 1.2, tint: HUES.fire, size: 1.1 },
  E02R: { gear: 'W04', up: 1.2, tint: HUES.frost, size: 1.1 },
  E03R: { tint: HUES.arcane, size: 0.9 },
  E04R: { tint: HUES.thunder, size: 1 },
  E05R: { tint: HUES.arcane, size: 0.9 },
  U01: { gear: 'W06', up: 0.75, tint: HUES.fire, size: 0.7 },
  U02: { gear: 'W07', up: 0.75, tint: HUES.thunder, size: 0.7 },
  U03: { gear: 'W08', up: 0.75, tint: HUES.frost, size: 0.7 },
  U04: { tint: HUES.arcane, size: 0.4 },
  U05: { tint: HUES.arcane, size: 0.5 },
  U06: { tint: HUES.dawn, size: 0.6 },
};
const focusOf = (m: Mage, b: MageBody): At => {
  const { gear, up = 0 } = FOCI[m.id];
  return (gear ? b.haft(gear, up) : undefined) ?? b.at('HandR');
};
/** Motes drawn in from all sides until the spell goes. */
function charge(l: Loom, m: Mage, b: MageBody, t: number): void {
  const { hits } = mageClip(m.id, m.clip);
  if (!hits || m.down || m.turning) return;
  const next = hits.find((h) => h > t);
  if (next === undefined) return;
  const u = easedTo(t, Math.max(0, next - 0.6), next);
  if (u <= 0.02) return;
  const { tint, size } = FOCI[m.id];
  const p = focusOf(m, b);
  const big = size * (m.clip === 'Attack' ? 0.8 : 1.35);
  l.glint(p, big * (0.6 + 1.3 * u), tint, 0.4 + 1.3 * u);
  for (let k = 0; k < 8; k++) {
    const v = (t * 2.6 + k / 8) % 1;
    const [a, c] = [dice(k + m.who, 621) * TAU7, dice(k + m.who, 622) * 2 - 1];
    const r = (1 - v) * (0.6 + big);
    l.glint([p[0] + Math.cos(a) * r, p[1] + c * r, p[2] + Math.sin(a) * r], 0.28 * big, tint, u * v * 1.3);
  }
  if (tint === HUES.thunder) crawl(p[0], p[1], p[2], 0.3 * big + 0.15, l.time, m.who, 5, u, VIOLET_BOLT);
  if (tint === HUES.fire) l.storm.fire.flame(p[0], p[1] - 0.1, p[2], big * u, big * 0.55, m.who, 0.95);
}
/** What burns, freezes or sparks at the head of a staff at rest. */
function pilot(l: Loom, m: Mage, b: MageBody): void {
  const { tint, size, gear } = FOCI[m.id];
  if (!gear || m.down || m.ghost) return;
  const p = focusOf(m, b);
  if (tint === HUES.fire) l.storm.fire.flame(p[0], p[1] - 0.05, p[2], 0.5 * size, 0.34 * size, m.who + 3, 0.85);
  else l.glint(p, size * (0.5 + 0.08 * Math.sin(l.time * 3 + m.who)), tint, 0.35);
}
/** Six stars in an arc over her shoulders; those that are lit burn. */
function lights(l: Loom, m: Mage): void {
  if (m.down || m.ghost || m.clip === 'Ultimate' || m.turning || !['F1', 'S03A', 'S07'].includes(m.id)) return;
  for (let k = 0; k < LIGHTS; k++) {
    const turn = ((k - (LIGHTS - 1) / 2) / LIGHTS) * 2.5;
    const r = m.kin.tall * 0.42;
    const p = m.spot(
      -0.7,
      m.kin.tall * 0.62 + Math.cos(turn) * r + 0.06 * Math.sin(l.time * 2 + k),
      Math.sin(turn) * r * 1.15,
    );
    const on = k < m.lights;
    l.glint(p, on ? 1.15 : 0.42, on ? HUES.star : HUES.arcane, on ? 1.5 + 0.3 * Math.sin(l.time * 6 + k) : 0.4);
  }
}
/** The string of the bow, and the arrow on it until it goes. */
function bowstring(m: Mage, b: MageBody, t: number): void {
  const [top, low] = [b.haft('W09', 0.72, -0.02), b.haft('W09', -0.72, -0.02)];
  if (!top || !low) return;
  const [release] = mageClip(m.id, m.clip).hits ?? [0];
  const drawn =
    m.clip === 'Attack' || m.clip === 'Skill' ? easedTo(t, release * 0.3, release * 0.4) * (t < release ? 1 : 0) : 0;
  const snap =
    release && t >= release && t < release + 0.25
      ? Math.sin((t - release) * 90) * 0.06 * (1 - (t - release) / 0.25)
      : 0;
  const rest = partWay(top, low, 0.5) as At;
  const hand = b.at('Index2L');
  const mid = partWay(rest, hand, drawn + snap);
  streamer((u) => partWay(top, mid, u), 1, 0.012, HUES.arcane, 1, false);
  streamer((u) => partWay(low, mid, u), 1, 0.012, HUES.arcane, 1, false);
  if (drawn < 0.5) return;
  const way = b.haft('W09', 0, 0.75) ?? rest;
  streamer((u) => partWay(mid, way, u), 2, 0.035, HUES.star, 1, false);
}
const GARB: Partial<Record<Mage['id'], Garb>> = { ...ELITE_GARB, ...LORD_GARB };
/** What it wears of its element: it comes with her, goes out as she dies or turns, and flares with her spells. */
function garb(l: Loom, m: Mage, b: MageBody, t: number): void {
  const wear = GARB[m.id];
  if (!wear || m.ghost) return;
  let on = m.down ? 1 - span(t, 0.2, 1.1) : 1;
  if (m.clip === 'Arise') on = easedTo(t, 0.3, 1.1);
  if (m.clip === 'Change')
    on = 1 - easedTo(t, mageClip(m.id, 'Change').seconds - 0.7, mageClip(m.id, 'Change').seconds);
  const w: Worn = { m, b, t, now: l.time, on, surge: 0.86 + 0.32 * Math.min(3, b.power.value) };
  follow(w);
  if (on > 0.02) wear(l, w);
}
export function drawAura(l: Loom, m: Mage, b: MageBody, t: number): void {
  if (!b.root.visible) return;
  garb(l, m, b, t);
  pilot(l, m, b);
  charge(l, m, b, t);
  lights(l, m);
  if (m.id === 'U04' && !m.down) bowstring(m, b, t);
}
function chilled(l: Loom, now: number): void {
  for (const [key, until] of FROST) {
    const q = until > now ? foe(key) : undefined;
    if (!q) continue;
    const y = groundY(q.x, q.z);
    for (let k = 0; k < 3; k++) {
      const turn = k * 2.1 + key;
      l.ice.put(
        'shard',
        [q.x + Math.cos(turn) * q.r * 0.9, y + 0.12 + k * 0.05, q.z + Math.sin(turn) * q.r * 0.9],
        [Math.cos(turn) * 0.7, 1, Math.sin(turn) * 0.7],
        turn,
        0.55,
        0.4,
        0.9,
        0,
      );
    }
  }
}
function embers(l: Loom, now: number): void {
  for (const [key, own] of EMBERS) {
    const q = own.until > now ? foe(key) : undefined;
    if (!q) continue;
    const y = groundY(q.x, q.z) + q.y * 1.9 + 0.25;
    for (let k = 0; k < own.n; k++)
      l.storm.fire.spark(
        q.x + Math.cos(now * 3 + k * 1.26) * 0.45,
        y,
        q.z + Math.sin(now * 3 + k * 1.26) * 0.45,
        0.3,
        1,
        0.5,
      );
  }
}
export function drawHexes(l: Loom): void {
  const now = REALM.time;
  chilled(l, now);
  embers(l, now);
  for (const [key, own] of SEALS) {
    const q = own.until > now ? foe(key) : undefined;
    if (q) crawl(q.x, groundY(q.x, q.z) + q.y, q.z, q.r + 0.35, now, key, own.n * 2, 0.8, VIOLET_BOLT);
  }
  for (const s of REALM.strips) {
    const on = span(now, s.from, s.from + 0.2) * (1 - span(now, s.until - 0.5, s.until));
    if (s.long < 3) l.storm.fire.hearth(s.x, groundY(s.x, s.z), s.z, 0.9 * on, 1.2, s.seed, 0.85);
    else firewallAt(l, s.x, s.z, s.yaw, s.long, 2.4, s.seed, on);
  }
}
