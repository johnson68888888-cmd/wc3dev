// The garrison column of a building's panel: 驻军 n / max (the tip gives the bonus), one socket per slot holding the
// soldier inside (click lets it out) and 全部撤出 while anyone is inside.
import type { JSX } from 'preact';
import type { Building } from '../buildings/buildings.ts';
import { RANKS, UDEF, type UnitKey } from '../data/units.ts';
import { t } from '../i18n/t.ts';
import { rankedDef, rankOf } from '../units/soldier-rank.ts';
import { UNIT_KEYS } from '../units/units.ts';
import { unloadAll, unloadOne } from './garrison-actions.ts';
import { Icon } from './icons/icon.tsx';
import { hpTone } from './parts.tsx';
import { garrisonLines } from './sel-stats.ts';
import { tipHandlers, tipOf } from './tooltip.tsx';

function Inside({ b, i }: { b: Building; i: number }): JSX.Element {
  const k = UNIT_KEYS[b.garU[i] as number] as UnitKey;
  const kills = b.garKills[i] as number;
  const rk = rankOf(kills);
  const def = rankedDef(UDEF[k], rk, b.f);
  const hp = Math.ceil(b.garHp[i] as number);
  const f = Math.max(0, Math.min(1, hp / def.hp));
  return (
    <button
      type="button"
      class="slot gar-unit"
      data-gar-slot={i}
      {...tipHandlers(
        tipOf(def.name, undefined, () => [
          t`生命 ${hp} / ${def.hp} · 击杀 ${kills}${rk > 0 ? ` · ${RANKS[rk - 1].name}` : ''}`,
          t`点击撤出`,
        ]),
      )}
      onClick={() => unloadOne(b, i)}
      onContextMenu={(e) => {
        e.preventDefault();
        unloadOne(b, i);
      }}
    >
      <Icon name={k} />
      {rk > 0 && <b class="stars">{'★'.repeat(rk)}</b>}
      <i class={`hpb ${hpTone(f)}`} style={{ '--f': Math.min(1, Math.max(0, f)) }} />
    </button>
  );
}

const EMPTY_TIP = tipHandlers(
  tipOf(t`空驻军位`, undefined, () => [t`选中士兵后右键这座建筑，让他们进驻`, t`驻军受到保护，并从建筑里射击`]),
);

export function GarrisonRoster({ b }: { b: Building }): JSX.Element {
  const max = b.st.garrison ?? 0;
  const cells: JSX.Element[] = [];
  for (let i = 0; i < max; i++)
    cells.push(i < b.garN ? <Inside key={i} b={b} i={i} /> : <span key={i} class="slot empty" {...EMPTY_TIP} />);
  return (
    <div class="gar">
      <div class="inv-head" {...tipHandlers(tipOf(t`驻军`, undefined, () => garrisonLines(b)))}>
        <span>{t`驻军`}</span>
        <b class="num">
          {b.garN} / {max}
        </b>
      </div>
      <div class="gar-slots">{cells}</div>
      {b.garN > 0 && (
        <button type="button" class="bev gar-out" data-act="unload-all" onClick={() => unloadAll(b)}>
          <Icon name="unload" />
          <span>{t`全部撤出`}</span>
        </button>
      )}
    </div>
  );
}
