// Status effect icons (data/status.ts) of the selected zombie, soldier or hero: a sweep shades the time gone, the tip
// names the effect and the seconds left.
import type { JSX } from 'preact';
import { HERO_STATUS, STATUS, type StatusKey, Z_STATUS } from '../data/status.ts';
import { G } from '../game-state.ts';
import { auraRate } from '../hero-skills.ts';
import { inDeathAura } from '../lich-skills.ts';
import { zStatusLeft, zStatusShare } from '../status.ts';
import { guarded, type Soldier } from '../units.ts';
import { Icon, type IconName } from './icons/icon.tsx';
import { tipHandlers, tipOf } from './tooltip.tsx';

/** A shown status: s left and the share of its full time still to run; left < 0 for a lasting aura. */
export type Shown = { k: StatusKey; left: number; share: number };

const icon = (k: StatusKey): IconName => STATUS[k].icon;

function statusLines({ k, left }: Shown): string[] {
  const d = STATUS[k];
  return left < 0 ? [d.tip] : [d.tip, `剩余 ${left.toFixed(1)} 秒`];
}

/** Reused by both builders: one status row shows at a time and reads the list in the same render pass. */
const shown: Shown[] = [];

/** Statuses on zombie row i. */
export function zombieStatus(i: number): Shown[] {
  shown.length = 0;
  for (const k of Z_STATUS) {
    const left = zStatusLeft(i, k);
    if (left > 0) shown.push({ k, left, share: zStatusShare(i, k) });
  }
  return shown;
}

/** Lasting and army-wide statuses derived from where and how soldier s stands. */
function derivedStatus(s: Soldier, out: Shown[]): void {
  const b = G.buffs;
  if (b.haste > 0)
    out.push({ k: 'haste', left: b.haste, share: b.hasteFull > 0 ? Math.min(1, b.haste / b.hasteFull) : 1 });
  if (b.dmg2x > 0)
    out.push({ k: 'dmg2x', left: b.dmg2x, share: b.dmg2xFull > 0 ? Math.min(1, b.dmg2x / b.dmg2xFull) : 1 });
  const lasting: [StatusKey, boolean][] = [
    ['aura', auraRate(s) < 1],
    ['deathaura', inDeathAura(s)],
    ['guard', guarded(s)],
  ];
  for (const [k, on] of lasting) if (on) out.push({ k, left: -1, share: 1 });
}

/** Statuses on soldier s: the hero's own timed ones, then the lasting ones. */
export function soldierStatus(s: Soldier): Shown[] {
  const out = shown;
  out.length = 0;
  if (s.def.hero) {
    const { st, stFull } = G.hero;
    for (const k of HERO_STATUS) {
      if (st[k] > 0) out.push({ k, left: st[k], share: stFull[k] > 0 ? Math.min(1, st[k] / stFull[k]) : 1 });
    }
  }
  derivedStatus(s, out);
  return out;
}

export function StatusRow({ list }: { list: readonly Shown[] }): JSX.Element | null {
  if (!list.length) return null;
  return (
    <div class="status">
      {list.map((x) => (
        <span
          key={x.k}
          class="st"
          data-status={x.k}
          {...tipHandlers(tipOf(STATUS[x.k].name, undefined, () => statusLines(x)))}
        >
          <Icon name={icon(x.k)} />
          {x.left >= 0 && (
            <i
              class="sweep"
              style={{
                background: `conic-gradient(rgb(0 0 0 / 0.6) ${((1 - x.share) * 360).toFixed(0)}deg, transparent 0)`,
              }}
            />
          )}
        </span>
      ))}
    </div>
  );
}
