// Status effect icons (data/status.ts) of the selected zombie, soldier or hero: a sweep shades the time left, the tip
// names the effect and the seconds left.

import { Fragment, type JSX } from 'preact';
import { poolJob } from '../ai/horde-research.ts';
import { HORDE_F, horde } from '../ai/horde-state.ts';
import { wallSetTake } from '../buildings/bld-mods.ts';
import type { Building } from '../buildings/buildings.ts';
import { inspectable } from '../buildings/scout.ts';
import { HUNTERS } from '../calamity/roll.ts';
import { bond } from '../calamity/war-mind.ts';
import { BOND } from '../data/calamity-war.ts';
import { CALDERA, CALDERA_BLOW } from '../data/caldera.ts';
import { ELITE_PASSIVE } from '../data/host-skills.ts';
import { MUTATIONS } from '../data/mutations.ts';
import { HERO_STATUS, STATUS, type StatusKey, Z_STATUS } from '../data/status.ts';
import { STREAK_WINDOW } from '../data/streak.ts';
import { STAG_CAST, STAG_CASTS, THORN_TIDE } from '../data/thornwood-skills.ts';
import { ZRANK } from '../data/zombies.ts';
import { bBurning } from '../fire/building-fire.ts';
import { auraRate } from '../heroes/hero-skills.ts';
import { inMendAura, mendBoostHps } from '../heroes/iron-skills.ts';
import { inDeathAura } from '../heroes/lich-skills.ts';
import { soulStacks } from '../heroes/summon-souls.ts';
import { t } from '../i18n/t.ts';
import { G } from '../sim/game-state.ts';
import { drainedZombie, sunderLeft } from '../thornwood/marks.ts';
import { bloodDrained } from '../units/ailments.ts';
import { campHps } from '../units/camp-heal.ts';
import { restHps } from '../units/unit-orders.ts';
import { guarded, type Soldier } from '../units/units.ts';
import { zStatusLeft, zStatusShare } from '../zombies/status.ts';
import { Z } from '../zombies/zombies.ts';
import { Icon, type IconName } from './icons/icon.tsx';
import { mechStatus } from './mech-rows.ts';
import { fmt } from './sel-stats.ts';
import { type TipContent, tipHandlers } from './tooltip.tsx';

/** A shown status: s left and the share of its full time still to run; left < 0 for a lasting aura. */
export type Shown = { k: StatusKey; left: number; share: number; n: number };

const icon = (k: StatusKey): IconName => STATUS[k].icon;

const KIND_NAME = { buff: t`增益`, debuff: t`减益`, aura: t`光环` } as const;

/** The tip of a shown status: kind · time left · stacks, the effect, where it comes from and how it ends early. */
function statusTip({ k, left, n }: Shown): TipContent {
  const d: { name: string; tip: string; kind: keyof typeof KIND_NAME; from: string; cure?: string } = STATUS[k];
  const label = STATUS[k].on === 'mutation' ? (left >= 0 ? t`变异中` : t`永久变异`) : KIND_NAME[d.kind];
  const sub = [label, ...(left >= 0 ? [t`剩余 ${fmt(left)} 秒`] : []), ...(n > 1 ? [t`${n} 层`] : [])];
  return {
    rich: {
      title: d.name,
      sub: { text: sub.join(' · '), tone: d.kind },
      lines: [d.tip],
      rows: [{ k: t`来源`, v: d.from }, ...(d.cure ? [{ k: t`解除`, v: d.cure }] : [])],
    },
  };
}

/** Reused by both builders: one status row shows at a time and reads the list in the same render pass. */
const shown: Shown[] = [];

function heatStatus(id: number, boss: boolean, soldier: boolean): void {
  const c = G.furnace;
  if (!c) return;
  const contact = c.contacts[id];
  if (boss) shown.push({ k: 'furnace', left: -1, share: 1, n: 1 });
  else if (soldier === c.ally < 0 && contact?.seen === G.step && contact.inside)
    shown.push({ k: 'scorched', left: -1, share: 1, n: 1 });
}

/** What the kin of a calamity in row i give it. */
function calamityStatus(i: number): void {
  const m = HUNTERS.find((o) => o.key === Z.id[i]);
  if (!m?.duty) return;
  const n = bond(m);
  if (n) shown.push({ k: 'resonance', left: -1, share: 1, n });
  const left = m.duty.wrath - G.time;
  if (left > 0) shown.push({ k: 'grudge', left, share: left / BOND.wrath, n: 1 });
}
/** Statuses on zombie row i. */
export function zombieStatus(i: number): Shown[] {
  shown.length = 0;
  heatStatus(Z.id[i], Z.rank[i] === ZRANK.caldera, false);
  if (Z.rank[i] === ZRANK.stag) shown.push({ k: 'bloodthirst', left: -1, share: 1, n: 1 });
  if (drainedZombie(i)) shown.push({ k: 'drained', left: -1, share: 1, n: 1 });
  const left = sunderLeft(i);
  if (left) shown.push({ k: 'sundered', left, share: Math.min(1, left / STAG_CASTS[STAG_CAST.rush].sunderTime), n: 1 });
  calamityStatus(i);
  const done = horde()?.mutations;
  if (done && Z.f[i] === HORDE_F) for (const k of done) shown.push({ k, left: -1, share: 1, n: 1 });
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
  const lasting: [StatusKey, boolean][] = [
    ['aura', auraRate(s) < 1],
    ['deathaura', inDeathAura(s)],
    ['mend', mendBoostHps() > 0 && inMendAura(s.x, s.z)],
    ['guard', guarded(s)],
    ['camp', campHps(s) > 0 && s.hp < s.def.hp],
    ['rest', restHps(s) > 0 && s.hp < s.def.hp],
  ];
  for (const [k, on] of lasting) if (on) out.push({ k, left: -1, share: 1, n: 1 });
  soulStatus(s, out);
  bossMarks(s, out);
}
const LONGEST_DAZE = Math.max(STAG_CASTS[STAG_CAST.tide].daze + THORN_TIDE.bite.daze, CALDERA_BLOW.stun);
/** What the field bosses' skills and the stag's aura do to s. */
function bossMarks(s: Soldier, out: Shown[]): void {
  const { rush } = STAG_CAST;
  if (bloodDrained(s)) out.push({ k: 'drained', left: -1, share: 1, n: 1 });
  if (s.daze > 0) out.push({ k: 'dazed', left: s.daze, share: Math.min(1, s.daze / LONGEST_DAZE), n: 1 });
  if (s.bleed > 0)
    out.push({ k: 'bleeding', left: s.bleed, share: Math.min(1, s.bleed / ELITE_PASSIVE.bleedTime), n: 1 });
  if (s.hush > 0) out.push({ k: 'hushed', left: s.hush, share: Math.min(1, s.hush / 3), n: 1 });
  if (s.bind > 0) out.push({ k: 'slowed', left: s.bind, share: Math.min(1, s.bind / 2.5), n: 1 });
  if (s.sunder > 0)
    out.push({ k: 'sundered', left: s.sunder, share: Math.min(1, s.sunder / STAG_CASTS[rush].sunderTime), n: 1 });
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
  const job = b.def.key === 'pool' && inspectable(b) && poolJob(b.id);
  if (job) {
    const left = Math.max(0, job.end - G.time);
    shown.push({ k: job.key, left, share: left / MUTATIONS[job.key].time, n: 1 });
  }
  if (b.done && inMendAura(b.x, b.z)) shown.push({ k: 'mend', left: -1, share: 1, n: 1 });
  if (wallSetTake() < 1) shown.push({ k: 'wallset', left: -1, share: 1, n: 1 });
  shown.push(...mechStatus(b));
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
  if (s.def.key === 'crown-stag') out.push({ k: 'bloodthirst', left: -1, share: 1, n: 1 });
  heatStatus(s.id, s.def.key === CALDERA, true);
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
          {STATUS[x.k].on === 'mutation' && x.left >= 0 && (
            <span>
              {STATUS[x.k].name} {Math.floor((1 - x.share) * 100)}%
            </span>
          )}
        </Fragment>
      ))}
    </div>
  );
}
