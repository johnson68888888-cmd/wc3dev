// What the player is told of the five calamities (the 灾厄苏醒 panel, their boss bars, the wave plaque and the minimap
// read it): whose turn it is, how long until each comes, who is out and how strong. The hour is known to everybody,
// where a nest stands only once it is scouted or in its last seconds. No DOM.
import type { Calamity } from '../calamity/calamity.ts';
import { through, worldX, worldZ } from '../calamity/lens.ts';
import { actorOf } from '../calamity/roll.ts';
import { bond } from '../calamity/war-mind.ts';
import type { CalamityId } from '../data/calamity.ts';
import { type CalamityKind, kindOf } from '../data/calamity-nests.ts';
import { BREED } from '../data/calamity-war.ts';
import { FIEND_STATS } from '../data/calamity-wild.ts';
import { t } from '../i18n/t.ts';
import { G } from '../sim/game-state.ts';
import { savedFor } from '../unsealed/breed.ts';
import { calamitiesFree, calamitiesLoom, isOut, lastChapter, nestOf, siteOf } from '../unsealed/seal.ts';
import type { Cradle } from '../unsealed/state.ts';
import { inSight } from '../world/vision.ts';

export const FATES = {
  sleeps: t`沉睡`,
  saves: t`等待资源`,
  grows: t`培育中`,
  barred: t`被堵`,
  out: t`已出世`,
  dead: t`已死亡`,
  razed: t`巢穴已毁`,
} as const;
type Fate = keyof typeof FATES;
interface Spot {
  x: number;
  z: number;
}
export interface WatchRow {
  kind: CalamityKind;
  form: CalamityId;
  name: string;
  fate: Fate;
  /** Whole seconds until it comes out; -1: no hour is set. */
  left: number;
  /** Its last seconds. */
  soon: boolean;
  /** Where the camera may go for it. */
  at: Spot | undefined;
}
export interface FiendBar {
  who: number;
  form: CalamityId;
  name: string;
  woken: boolean;
  hp: number;
  mhp: number;
  share: number;
  /** How many of its kin strengthen it. */
  bond: number;
  at: Spot | undefined;
}
const SOON = BREED.told[BREED.told.length - 1];

const beast = (c: Cradle): Calamity | undefined => (c.who ? (actorOf(c.who) as Calamity | undefined) : undefined);
const spotOf = (m: Calamity): Spot => through(m.hand.lens, () => ({ x: worldX(m.x), z: worldZ(m.z) }));

/** Where the nest of c stands, if the player may know. */
export function knownNest(c: Cradle): Spot | undefined {
  const b = siteOf(c);
  if (!b) return undefined;
  const near = c.due > 0 && c.due - G.time <= BREED.shown;
  return near || b.seen ? { x: b.x, z: b.z } : undefined;
}
function seenBeast(c: Cradle): Spot | undefined {
  const m = isOut(c) ? beast(c) : undefined;
  const at = m && !m.buried ? spotOf(m) : undefined;
  return at && inSight(at.x, at.z) ? at : undefined;
}
function fateOf(c: Cradle, next: Cradle | undefined): Fate {
  if (c.due) return nestOf(c)?.state === 'wait' ? 'barred' : 'grows';
  if (c.who) return 'out';
  if (c === next) return 'saves';
  if (c.dead) return 'dead';
  return siteOf(c) ? 'sleeps' : 'razed';
}
/** One row for each of the five, or none while nobody has to be watched. */
export function watchRows(): WatchRow[] {
  const u = G.unsealed;
  if (!calamitiesFree() || G.over || (u.closed && !calamitiesLoom())) return [];
  const next = savedFor();
  return u.cradles.map((c) => {
    const form = beast(c)?.form ?? c.kind;
    const left = c.due ? Math.max(0, Math.ceil(c.due - G.time - 1e-6)) : -1;
    return {
      kind: c.kind,
      form,
      name: FIEND_STATS[form].name,
      fate: fateOf(c, next),
      left,
      soon: left >= 0 && left <= SOON,
      at: seenBeast(c) ?? knownNest(c),
    };
  });
}
/** A bar for each that is out and lives. */
export function fiendBars(): FiendBar[] {
  const bars: FiendBar[] = [];
  for (const c of G.unsealed.cradles) {
    const m = isOut(c) ? beast(c) : undefined;
    if (!m || m.down) continue;
    bars.push({
      who: m.who,
      form: m.form,
      name: FIEND_STATS[m.form].name,
      woken: kindOf(m.form) !== m.form,
      hp: m.hp,
      mhp: m.full,
      share: Math.max(0, Math.min(1, m.hp / m.full)),
      bond: bond(m),
      at: seenBeast(c),
    });
  }
  return bars;
}
/** What the wave plaque says once no more waves come: the last chapter, or those of the five that still stand. */
export function chapterChip(): { label: string; value: string; alarm: boolean } | undefined {
  if (G.unsealed.kneels) return { label: t`终章`, value: t`逆时`, alarm: true };
  if (!calamitiesLoom()) return undefined;
  const n = G.unsealed.cradles.filter((c) => c.who > 0 || siteOf(c)).length;
  if (lastChapter()) return { label: t`终章`, value: t`${n} 灾`, alarm: true };
  return G.bossDead && !G.waveLeft ? { label: t`灾厄未灭`, value: t`${n} 灾`, alarm: true } : undefined;
}
/** Folds what of this changes on the screen into the HUD's signature. */
export function calamitySign(mix: (n: number) => void): void {
  const u = G.unsealed;
  if (!u.freed) return;
  mix(u.kneels ? 1 : 0);
  for (const r of watchRows()) {
    mix(r.fate.length * 31 + r.fate.charCodeAt(0));
    mix(r.left);
    mix(r.at ? 1 : 0);
  }
  for (const b of fiendBars()) {
    mix(b.who);
    mix(Math.ceil(b.hp / 20));
    mix(b.bond * 2 + +b.woken);
    mix(b.at ? 1 : 0);
  }
}
