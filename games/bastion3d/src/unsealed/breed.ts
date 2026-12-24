// Breeding: the grief that pays for it, whom the horde breeds next, the hour each is due, the way out that somebody
// has walled up, and the end of breeding when the last wave comes.
import { HORDE_F, hordeTier } from '../ai/horde-state.ts';
import { inHell } from '../boss/hell.ts';
import { bDamage } from '../buildings/buildings.ts';
import { conceive } from '../calamity/muster.ts';
import { GROWS, inNest, inTheWay, nestState } from '../calamity/nest.ts';
import { actorOf } from '../calamity/roll.ts';
import { KINDS } from '../data/calamity-nests.ts';
import { BREED, HARD, REWIND, WARHOST } from '../data/calamity-war.ts';
import type { Cost } from '../data/def-shape.ts';
import { INDUSTRY } from '../data/horde-industry.ts';
import { E, EV } from '../sim/events.ts';
import { canHit } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { why } from '../sim/reason.ts';
import { shoveSoldier } from '../units/ailments.ts';
import { SOL } from '../units/units.ts';
import { order } from './likes.ts';
import { before, isOut, lastChapter, nestOf, raiseAgain, sink, siteOf } from './seal.ts';
import type { Cradle } from './state.ts';

/** Steps between two orders. */
const LOOKS = 20;
const PURSE = ['essence', 'bone', 'soul'] as const;
const costOf = (d: Cost, k: number): number => d[PURSE[k]] ?? 0;
const tier = (): number => hordeTier();
const slots = (): number => (lastChapter() ? KINDS.length : BREED.slots[tier()]);
/** Seconds one breeding takes now, and the free one. */
const each = (): number => (lastChapter() ? REWIND.each : BREED.each[tier()]);
const first = (): number => (G.unsealed.by === 'father' ? REWIND.first : BREED.first[tier()]);
/** How many times its price the next breeding of c costs: every fall makes it dearer. */
export const taxOf = (c: Cradle): number => Math.min(INDUSTRY.maxTax, 1 + c.dead * INDUSTRY.rebirth);

/**
 * Grief per second, a third of it from each purse's price: so much that the fifth is paid for in time for BREED.all.
 */
function grief(): number {
  const { all, each: one } = lastChapter() ? REWIND : { all: BREED.all[tier()], each: BREED.each[tier()] };
  const nests = G.unsealed.cradles.filter(siteOf).length;
  return ((KINDS.length - 1) / (all - one)) * (1 - BREED.perNest * (KINDS.length - nests));
}
function mourn(dt: number): void {
  const { fund, closed } = G.unsealed;
  if (closed) return;
  const by = grief() * dt;
  for (let k = 0; k < fund.length; k++) {
    const cost = costOf(BREED.price, k);
    fund[k] = Math.min(cost * BREED.hoard, fund[k] + cost * by);
  }
}
const affords = (times: number): boolean => G.unsealed.fund.every((v, k) => v >= costOf(BREED.price, k) * times);
function spend(times: number): void {
  const { fund } = G.unsealed;
  for (let k = 0; k < fund.length; k++) fund[k] -= costOf(BREED.price, k) * times;
}
/** Why c cannot be bred now, or ''. */
export function breedCheck(c: Cradle): string {
  const u = G.unsealed;
  if (!u.freed || u.closed || !siteOf(c) || c.who || c.due || c.until > G.time) return why('badMutation');
  if (lastChapter() && c.dead) return why('badMutation');
  if (breeding() >= slots()) return why('badMutation');
  return !u.gift || affords(taxOf(c)) ? '' : why('noRes');
}
/** Begins to breed c; the first of a match costs nothing. */
export function breed(c: Cradle): string {
  const no = breedCheck(c);
  if (no) return no;
  const u = G.unsealed;
  const seconds = u.gift ? each() : first();
  if (u.gift) spend(taxOf(c));
  u.gift = true;
  c.start = G.time;
  c.due = G.time + seconds;
  c.share = 1;
  c.struck = c.told = 0;
  return '';
}
/** Only before the last chapter a nest that was torn down is paid for again; it takes a while to be fit. */
function rebuild(c: Cradle): void {
  const cost = BREED.rebuild;
  if (siteOf(c) || c.who || c.until > G.time || lastChapter() || G.unsealed.closed || !affords(cost)) return;
  if (!raiseAgain(c)) return;
  spend(cost);
  c.until = G.time + BREED.again;
}
/** The nests in the order they are wanted: those who never came come first, then as the city looks. */
function wanted(): Cradle[] {
  const wish = order();
  return [...G.unsealed.cradles].sort((a, b) => a.dead - b.dead || wish.indexOf(a.kind) - wish.indexOf(b.kind));
}
const fit = (c: Cradle): boolean => !!siteOf(c) && !c.who && !c.due && c.until <= G.time && !(lastChapter() && c.dead);
const breeding = (): number => G.unsealed.cradles.filter((o) => o.due).length;
/** Whom the horde would breed now if only it had the grief. */
export const savedFor = (): Cradle | undefined =>
  G.unsealed.closed || breeding() >= slots() ? undefined : wanted().find(fit);
/** One order at most: whoever is wanted most is saved for. */
function command(): void {
  const list = wanted();
  const next = list.find(fit);
  if (next) {
    breed(next);
    return;
  }
  const lost = list.find((c) => !siteOf(c) && !c.who);
  if (lost) rebuild(lost);
}
/** Beats on what is built in the way out of c, and throws aside who stands there. */
function batter(c: Cradle): void {
  const nest = nestOf(c);
  if (!nest || G.time - nest.at < BREED.patience || G.time - c.struck < BREED.batter) return;
  c.struck = G.time;
  for (const b of inNest(nest, inTheWay)) bDamage(b, BREED.blow, 'siege', HORDE_F);
  const at = before(c, 3);
  for (const s of SOL) {
    const [dx, dz] = [s.x - at.x, s.z - at.z];
    const d = Math.hypot(dx, dz);
    if (s.alive && canHit(HORDE_F, s.f) && d < 9) shoveSoldier(s, dx / (d || 1), dz / (d || 1), BREED.push);
  }
}
/** The hour of c: it stirs, waits before a blocked way, and comes out. */
function ripen(c: Cradle): void {
  const nest = nestOf(c);
  if (!nest) return;
  if (nest.state === 'off' && G.time >= c.due - GROWS) {
    const k = tier();
    const m = conceive(nest, HORDE_F, HARD.life[k], HARD.might[k]);
    m.hp = m.full * c.share;
    if (m.duty) m.duty.post = { ...before(c, WARHOST.post), how: 'hold' };
    c.who = m.who;
    inNest(nest, () => nestState('grow'));
  } else if (nest.state === 'wait') batter(c);
  else if (nest.state === 'out') {
    c.start = c.due = 0;
    c.born = G.time;
    EV.emit(E.calamityBorn, c.x, 0, c.z, KINDS.indexOf(c.kind), c.who);
  }
}
/** Its creature has gone its way: the nest rests, or sinks when nothing will come out of it again. */
function settle(c: Cradle): void {
  const nest = nestOf(c);
  if (nest?.state !== 'out' || actorOf(c.who)?.buried || G.time - nest.at < 9) return;
  inNest(nest, () => nestState('off'));
  nest.at = G.time - 60;
  if (G.unsealed.closed) sink(c);
}
/** One word for all that come out at about the same time. */
function foretell(): void {
  const { told } = BREED;
  for (const [k, left] of told.entries()) {
    const now = G.unsealed.cradles.filter((c) => c.due && c.told <= k && c.due - G.time <= left + 1e-6);
    if (!now.length) continue;
    const soon = G.unsealed.cradles.filter((c) => c.due && c.told <= k && c.due - G.time <= left + 6);
    let bits = 0;
    for (const c of soon) {
      c.told = k + 1;
      bits |= 1 << KINDS.indexOf(c.kind);
    }
    EV.emit(E.calamityDue, 0, 0, 0, left, bits);
  }
}
/** The last wave is here: what is half done and more may be driven out before its time, the rest is given up. */
function close(): void {
  const u = G.unsealed;
  u.closed = true;
  for (const c of u.cradles) {
    const done = c.due ? (G.time - c.start) / (c.due - c.start) : 0;
    if (c.due && BREED.forced[tier()] && done > BREED.forcedAt) {
      if (nestOf(c)?.state !== 'off') continue;
      c.share = done;
      c.due = G.time + GROWS;
      c.told = BREED.told.length;
    } else if (!isOut(c) || !c.who) sink(c);
    else if (nestOf(c)?.state === 'off') sink(c);
  }
}
export function breedStep(dt: number): void {
  const u = G.unsealed;
  // in hell the father has the last word
  if (G.finalSpawned && !u.closed && !inHell()) close();
  mourn(dt);
  if (!u.closed && G.step % LOOKS === 0) command();
  for (const c of u.cradles) {
    if (c.due) ripen(c);
    else settle(c);
  }
  foretell();
}
