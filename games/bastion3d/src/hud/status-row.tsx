// Status effect icons (data/status.ts) of the selected zombie, soldier or hero: a sweep shades the time gone, the tip
// names the effect and the seconds left.
import { Fragment, type JSX } from 'preact';
import { wallSetTake } from '../buildings/bld-mods.ts';
import type { Building } from '../buildings/buildings.ts';
import { HERO_STATUS, STATUS, type StatusKey, Z_STATUS } from '../data/status.ts';
import { STREAK_WINDOW } from '../data/streak.ts';
import { bBurning } from '../fire/building-fire.ts';
import { cursed } from '../gear/curses.ts';
import { auraRate } from '../heroes/hero-skills.ts';
import { inMendAura, mendBoostHps } from '../heroes/iron-skills.ts';
import { inDeathAura } from '../heroes/lich-skills.ts';
import { soulStacks } from '../heroes/summon-souls.ts';
import { G } from '../sim/game-state.ts';
import { campHps } from '../units/camp-heal.ts';
import { restHps } from '../units/unit-orders.ts';
import { guarded, type Soldier } from '../units/units.ts';
import { zStatusLeft, zStatusShare } from '../zombies/status.ts';
import { Icon, type IconName } from './icons/icon.tsx';
import { fmt } from './sel-stats.ts';
import { type TipContent, tipHandlers } from './tooltip.tsx';

/** A shown status: s left and the share of its full time still to run; left < 0 for a lasting aura. */
export type Shown = { k: StatusKey; left: number; share: number; n: number };

const icon = (k: StatusKey): IconName => STATUS[k].icon;

const KIND_NAME = { buff: '增益', debuff: '减益', aura: '光环' } as const;

/** The tip of a shown status: kind · time left · stacks, the effect, where it comes from and how it ends early. */
function statusTip({ k, left, n }: Shown): TipContent {
  const d: { name: string; tip: string; kind: keyof typeof KIND_NAME; from: string; cure?: string } = STATUS[k];
  const sub = [KIND_NAME[d.kind], ...(left >= 0 ? [`剩余 ${fmt(left)} 秒`] : []), ...(n > 1 ? [`${n} 层`] : [])];
  return {
    rich: {
      title: d.name,
      sub: { text: sub.join(' · '), tone: d.kind },
      lines: [d.tip],
      rows: [{ k: '来源', v: d.from }, ...(d.cure ? [{ k: '解除', v: d.cure }] : [])],
    },
  };
}

/** Reused by both builders: one status row shows at a time and reads the list in the same render pass. */
const shown: Shown[] = [];

/** Statuses on zombie row i. */
export function zombieStatus(i: number): Shown[] {
  shown.length = 0;
  for (const k of Z_STATUS) {
    const left = zStatusLeft(i, k);
    if (left > 0) shown.push({ k, left, share: zStatusShare(i, k), n: 1 });
  }
  return shown;
}

/** Lasting and army-wide statuses derived from where and how soldier s stands. */
function derivedStatus(s: Soldier, out: Shown[]): void {
  const b = G.buffs;
  if (b.haste > 0)
    out.push({ k: 'haste', left: b.haste, share: b.hasteFull > 0 ? Math.min(1, b.haste / b.hasteFull) : 1, n: 1 });
  if (b.dmg2x > 0)
    out.push({ k: 'dmg2x', left: b.dmg2x, share: b.dmg2xFull > 0 ? Math.min(1, b.dmg2x / b.dmg2xFull) : 1, n: 1 });
  if (G.streakTier >= 0)
    out.push({ k: 'streak', left: G.streakT, share: Math.min(1, G.streakT / STREAK_WINDOW), n: 1 });
  const hero = !!s.def.hero;
  const lasting: [StatusKey, boolean][] = [
    ['aura', auraRate(s) < 1],
    ['deathaura', inDeathAura(s)],
    ['mend', mendBoostHps() > 0 && inMendAura(s.x, s.z)],
    ['guard', guarded(s)],
    ['camp', campHps(s) > 0 && s.hp < s.def.hp],
    ['rest', restHps(s) > 0 && s.hp < s.def.hp],
    ['thirst', hero && cursed('noHeal')],
    ['bleed', hero && cursed('drain')],
  ];
  for (const [k, on] of lasting) if (on) out.push({ k, left: -1, share: 1, n: 1 });
  soulStatus(s, out);
}

/** 魂火 stacks on the frost knight and its Ghouls. */
function soulStatus(s: Soldier, out: Shown[]): void {
  const n = soulStacks();
  if (n > 0 && (s.def.summon || (s.def.hero && G.hero.kind === 'lichking')))
    out.push({ k: 'soulfire', left: -1, share: 1, n });
}

/** Statuses of building b: the mending aura and the wall set, burning, being repaired. */
export function buildingStatus(b: Building): Shown[] {
  shown.length = 0;
  if (b.done && inMendAura(b.x, b.z)) shown.push({ k: 'mend', left: -1, share: 1, n: 1 });
  if (wallSetTake() < 1) shown.push({ k: 'wallset', left: -1, share: 1, n: 1 });
  if (bBurning(b)) shown.push({ k: 'fire', left: -1, share: 1, n: 1 });
  if (b.rep > 0) shown.push({ k: 'repair', left: -1, share: 1, n: 1 });
  return shown;
}

/** Statuses on soldier s: the hero's own timed ones, then the lasting ones. */
export function soldierStatus(s: Soldier): Shown[] {
  const out = shown;
  out.length = 0;
  if (s.def.hero) {
    const { st, stFull } = G.hero;
    for (const k of HERO_STATUS) {
      if (st[k] > 0) out.push({ k, left: st[k], share: stFull[k] > 0 ? Math.min(1, st[k] / stFull[k]) : 1, n: 1 });
    }
  }
  derivedStatus(s, out);
  return out;
}

function Status({ x }: { x: Shown }): JSX.Element {
  const kind = STATUS[x.k].kind;
  return (
    <span class={`st ${kind}`} data-status={x.k} {...tipHandlers(() => statusTip(x))}>
      <Icon name={icon(x.k)} />
      {x.left >= 0 && <i class="sweep" style={{ '--gone': `${((1 - x.share) * 360).toFixed(0)}deg` }} />}
      {x.left >= 0 && <b class="sec num">{Math.ceil(x.left)}s</b>}
      {x.n > 1 && <b class="stk num">{x.n}</b>}
    </span>
  );
}

const ORDER = { aura: 0, buff: 1, debuff: 2 } as const;

/** One row, left to right: auras, buffs, a thin separator, debuffs. */
export function StatusRow({ list }: { list: readonly Shown[] }): JSX.Element | null {
  if (!list.length) return null;
  const sorted = [...list].sort((a, b) => ORDER[STATUS[a.k].kind] - ORDER[STATUS[b.k].kind]);
  const firstBad = sorted.findIndex((x) => STATUS[x.k].kind === 'debuff');
  return (
    <div class="status">
      {sorted.map((x, i) => (
        <Fragment key={x.k}>
          {i === firstBad && i > 0 && <i class="st-sep" />}
          <Status x={x} />
        </Fragment>
      ))}
    </div>
  );
}
