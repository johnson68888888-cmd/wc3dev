// Preview a quality upgrade or imprinted legendary effect before paying or consuming a donor.
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { PROMOTE } from '../data/forge.ts';
import { LEGEND, type LegendKey } from '../data/legend.ts';
import { Q } from '../data/quality.ts';
import { gearAt } from '../gear/forge.ts';
import { type Gear, gearName, isGrowth } from '../gear/gear.ts';
import { candidates, canOffer } from '../gear/promote.ts';
import { slotLevel } from '../gear/upgrade.ts';
import { t } from '../i18n/t.ts';
import { command } from '../sim/commands.ts';
import { G } from '../sim/game-state.ts';
import { report } from './actions.ts';
import { Mat } from './forge-panel.tsx';
import { gearTip } from './gear-text.ts';
import { carriedIcon } from './icons/carried.ts';
import { Icon } from './icons/icon.tsx';
import { legendText } from './legend-text.ts';
import { promotedTip } from './promote-text.ts';
import { tick } from './state.ts';
import { tipHandlers, tipOf } from './tooltip.tsx';

interface Props {
  slot: number;
  g: Gear;
  close: () => void;
}
function routes(pool: LegendKey[], legend: LegendKey | undefined, choose: (k: LegendKey) => void, offer: () => void) {
  return (
    <fieldset class="anvil-plans paths" aria-label={t`传奇`}>
      {pool.map((k) => (
        <button
          type="button"
          class="bev"
          key={k}
          data-legend={k}
          aria-pressed={k === legend}
          onClick={() => choose(k)}
          {...tipHandlers(tipOf(LEGEND[k].name, undefined, () => [legendText(k)]))}
        >
          <Icon name={`leg:${k}`} frame={Q.orange} />
          {LEGEND[k].name}
        </button>
      ))}
      <button
        type="button"
        data-imprint=""
        onClick={offer}
        {...tipHandlers(tipOf(t`献祭刻印`, undefined, () => [t`消耗一件未锁定的橙装，转移其传奇效果，退还宝石`]))}
      >
        <Icon name="mat:essence" />
        {t`献祭`}
      </button>
    </fieldset>
  );
}
function offerings(items: Gear[], chosen: Gear | undefined, choose: (g: Gear | null) => void) {
  return (
    <>
      <fieldset class="donor-grid" aria-label={t`选择祭品`}>
        {items.map((g) => {
          const i = G.hero.items.indexOf(g);
          return (
            <button
              key={i}
              type="button"
              class="bev"
              data-donor={i}
              aria-label={gearName(g)}
              aria-pressed={chosen === g}
              onClick={() => choose(g)}
              {...tipHandlers(tipOf(gearName(g), undefined, () => [legendText(g.leg as LegendKey)]))}
            >
              <Icon {...carriedIcon(g)} />
            </button>
          );
        })}
      </fieldset>
      <div class="anvil-row">
        {chosen ? (
          <span class="loss">{t`永久消耗 · ${gearName(chosen)}`}</span>
        ) : items.length ? (
          t`选择祭品`
        ) : (
          t`无可用祭品`
        )}
        <button type="button" onClick={() => choose(null)}>
          {t`返回`}
        </button>
      </div>
    </>
  );
}
function perform({ slot, g, close }: Props, legend?: LegendKey, donor?: Gear): void {
  if (gearAt(slot) !== g || (donor && !G.hero.items.includes(donor))) {
    close();
    return;
  }
  const reason = command({
    t: 'promote',
    slot,
    legend,
    sacrifice: donor ? G.hero.items.indexOf(donor) : undefined,
    confirmed: !!donor,
  });
  if (reason) report(reason);
  else close();
}
function Result({ g, legend }: { g: Gear; legend?: LegendKey }): JSX.Element {
  const badge = slotLevel(g) ? `+${slotLevel(g)}` : undefined;
  return (
    <div class="anvil-flow">
      <span data-before="" {...tipHandlers(() => ({ liveItem: () => gearTip(g, '', true) }))}>
        <Icon {...carriedIcon(g)} badge={badge} />
      </span>
      →
      <span data-after="" {...tipHandlers(() => ({ rich: promotedTip(g, legend) }))}>
        <Icon name={legend ? `leg:${legend}` : `gear:${g.base}`} frame={g.q + 1} badge={badge} />
      </span>
      <small>{legend ? legendText(legend) : g.q === Q.purple ? t`选择传奇效果` : t`保留强化与词条`}</small>
    </div>
  );
}
function blocked(g: Gear): boolean {
  return !PROMOTE[g.q] || !!g.art || !!g.set || isGrowth(g) || !!g.ink;
}
function activeDonor(item: Gear | null): Gear | undefined {
  return item && G.hero.items.includes(item) && canOffer(item) ? item : undefined;
}
function promoteTip(offer: boolean, cost: number, lack: boolean, noLeg: boolean): string {
  if (lack) return t`需要 ${cost} 颗升品石，当前仅有 ${G.mats.essence} 颗`;
  if (noLeg) return offer ? t`请先选择一件未锁定的橙装作为祭品` : t`请先选择一项传奇效果`;
  return offer ? t`消耗选中的橙装祭品转移传奇效果并升品` : t`消耗 ${cost} 颗升品石提升装备品质`;
}
function PromoteConfirm({
  cost,
  offer,
  needLeg,
  confirm,
}: {
  cost: number;
  offer: boolean;
  needLeg: boolean;
  confirm: () => void;
}): JSX.Element {
  const lack = G.mats.essence < cost;
  const off = lack || needLeg;
  const title = offer ? t`确认献祭` : t`确认升品`;
  const tip = () => [promoteTip(offer, cost, lack, needLeg)];
  return (
    <div class="anvil-row">
      <Mat id="essence" n={cost} />
      <button
        type="button"
        data-rise=""
        data-sacrifice={offer ? '' : undefined}
        onClick={() => {
          if (!off) confirm();
        }}
        aria-disabled={off ? 'true' : undefined}
        {...tipHandlers(tipOf(title, undefined, tip))}
      >
        {lack ? t`升品石不足` : title}
      </button>
    </div>
  );
}
export function Promote({ slot, g, close }: Props): JSX.Element {
  tick.value;
  const pool = candidates(g);
  const [path, pick] = useState<LegendKey | 'offer' | undefined>(pool[0]);
  const [item, choose] = useState<Gear | null>(null);
  const cost = PROMOTE[g.q];
  const orange = g.q === Q.purple;
  if (blocked(g)) return <small>{g.ink ? t`请先完成铭刻` : t`仅限普通蓝装、紫装`}</small>;
  const offer = path === 'offer';
  const donor = offer ? activeDonor(item) : undefined;
  const legend = orange ? (offer ? donor?.leg : path) : undefined;
  const donors = G.hero.items.filter((x): x is Gear => !!x && typeof x === 'object' && canOffer(x));
  return (
    <>
      <Result g={g} legend={legend} />
      {orange &&
        (offer
          ? offerings(donors, donor, (x) => {
              choose(x);
              if (!x) pick(pool[0]);
            })
          : routes(pool, legend, pick, () => pick('offer')))}
      <PromoteConfirm
        cost={cost}
        offer={offer}
        needLeg={orange && !legend}
        confirm={() => perform({ slot, g, close }, legend, donor)}
      />
    </>
  );
}
