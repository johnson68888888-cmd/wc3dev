// Shared inventory flyout with live material shortcuts and identity-safe target selection.
import { signal } from '@preact/signals';
import type { ComponentChildren, JSX } from 'preact';
import { MATS, type MatKey } from '../data/forge.ts';
import { POT0 } from '../data/hero.ts';
import { Q } from '../data/quality.ts';
import { forgeCheck, gearAt } from '../gear/forge.ts';
import { type Gear, isGrowth } from '../gear/gear.ts';
import { t } from '../i18n/t.ts';
import { G } from '../sim/game-state.ts';
import { report } from './actions.ts';
import { Icon } from './icons/icon.tsx';
import { type ForgeAct, forgeMode, type HeroDrawer, heroDrawer, refresh, tick } from './state.ts';
import { hideTip, tipHandlers, tipOf } from './tooltip.tsx';

export const forgeTarget = signal<{ slot: number; g: Gear } | null>(null);
export function openWorkshop(slot: number): void {
  hideTip();
  const g = gearAt(slot);
  const reason = forgeCheck(slot);
  if (!g || reason) {
    report(reason);
    return;
  }
  if (forgeMode.peek() === 'reroll' && g.aff.length < 2) {
    report('noAffix');
    return;
  }
  forgeTarget.value = { slot, g };
}

export function closeWorkshop(): void {
  forgeTarget.value = null;
}
export function exitWorkshop(): void {
  hideTip();
  closeWorkshop();
  forgeMode.value = '';
  refresh();
}
function eligible(g: Gear, mode: ForgeAct): boolean {
  if (g.shop) return false;
  if (mode === 'reroll') return g.aff.length > 1;
  return (g.q === Q.blue || g.q === Q.purple) && !g.art && !g.set && !g.ink && !isGrowth(g);
}
export function closeHeroDrawer(): void {
  if (!heroDrawer.value) return;
  hideTip();
  heroDrawer.value = '';
}
export function toggleHeroDrawer(next: Exclude<HeroDrawer, ''>): void {
  hideTip();
  const opening = heroDrawer.value !== next;
  if (opening) {
    closeWorkshop();
    forgeMode.value = '';
  }
  heroDrawer.value = opening ? next : '';
  refresh();
}
export function switchForge(mode: ForgeAct): void {
  const old = forgeTarget.peek();
  hideTip();
  closeWorkshop();
  if (mode) heroDrawer.value = '';
  forgeMode.value = mode;
  if (mode === 'promote' || mode === 'reroll') {
    const slot =
      old && gearAt(old.slot) === old.g && eligible(old.g, mode)
        ? old.slot
        : G.hero.items.findIndex((g, i) => i < POT0 && !!g && typeof g !== 'string' && eligible(g, mode));
    if (slot >= 0) openWorkshop(slot);
  }
  refresh();
}
const shortcuts = [
  ['scrap', 'gearUp', t`强化`],
  ['dust', 'reroll', t`铭刻`],
  ['essence', 'promote', t`升品`],
] as const;
export function Mat({ id, n }: { id: MatKey; n: number }): JSX.Element {
  return (
    <span class="forge-mat" {...tipHandlers(tipOf(MATS[id], undefined, () => [t`库存 ${G.mats[id]}`]))}>
      <Icon name={`mat:${id}`} />×{n}
    </span>
  );
}
export function ForgePanel({ title, children }: { title: string; children: ComponentChildren }): JSX.Element {
  tick.value;
  return (
    <aside class="workshop anvil" aria-label={title}>
      <div class="anvil-row">
        <strong>{title}</strong>
        {shortcuts.map(([id, mode, label]) => (
          <button
            key={id}
            type="button"
            data-material={id}
            onClick={() => switchForge(mode)}
            {...tipHandlers(tipOf(MATS[id], undefined, () => [label]))}
          >
            <Icon name={`mat:${id}`} />
            {G.mats[id]}
          </button>
        ))}
        <button type="button" aria-label={t`收起`} onClick={exitWorkshop}>
          ×
        </button>
      </div>
      {children}
    </aside>
  );
}
