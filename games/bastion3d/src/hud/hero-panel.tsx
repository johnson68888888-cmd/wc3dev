// Hero selection panel (WC3): level and xp bar, skill levels, stats, and the six-slot inventory. Click uses an item,
// Shift+click sells it at a shop nearby (purifies cursed gear), Ctrl+click puts gear down, right click picks it up
// and the next click on a slot puts it there.
import type { JSX } from 'preact';
import { critChance } from '../combat-stats.ts';
import { GEAR, type GearKind } from '../data/affixes.ts';
import { HERO } from '../data/hero.ts';
import { IDEF } from '../data/items.ts';
import { SKILL } from '../data/skills.ts';
import { G, heroKindDef } from '../game-state.ts';
import { type Carried, pickedTalents } from '../hero.ts';
import type { Soldier } from '../units.ts';
import { dropItem, forgeItem, moveItemTo, purifyItem, sellItem, useItem } from './actions.ts';
import { itemTip, soldierRows } from './describe.ts';
import { gearTip, matsText, stonesText } from './gear-text.ts';
import { Icon, type IconName } from './icons.tsx';
import { Act, HpLine, Portrait, StatRows } from './parts.tsx';
import { skillTip } from './skill-text.ts';
import { forgeMode, heldItem } from './state.ts';

/** XP into the current level over what the level needs (both 1 at the top level). */
function xpProgress(): [number, number] {
  const lv = G.hero.level;
  if (lv >= HERO.maxLevel) return [1, 1];
  const from = lv > 1 ? HERO.xpTo[lv - 2] : 0;
  return [G.hero.xp - from, HERO.xpTo[lv - 1] - from];
}

function slotClick(i: number, e: MouseEvent): void {
  const from = heldItem.value;
  const forge = forgeMode.value;
  heldItem.value = -1;
  forgeMode.value = '';
  if (forge) forgeItem(forge, i);
  else if (from >= 0) {
    if (from !== i) moveItemTo(from, i);
  } else if (e.shiftKey) {
    const it = G.hero.items[i];
    if (typeof it === 'object' && it?.curse) purifyItem(i);
    else sellItem(i);
  } else if (e.ctrlKey) dropItem(i);
  else useItem(i);
}

/** Gear shows the shop icon of its kind. */
const KIND_ICON = { weapon: 'sword', armor: 'armor', trinket: 'scope' } as const satisfies Record<GearKind, IconName>;
const slotIcon = (it: Carried): IconName =>
  typeof it === 'string' ? it : it.base === 'boots' ? 'boots' : KIND_ICON[GEAR[it.base].kind];
const slotTip = (it: Carried | null): string =>
  !it ? '空' : typeof it === 'string' ? `${IDEF[it].name}：${itemTip(IDEF[it])}` : gearTip(it);

function slotPick(e: MouseEvent, i: number): void {
  e.preventDefault();
  heldItem.value = heldItem.value === i || !G.hero.items[i] ? -1 : i;
}

function Inventory(): JSX.Element {
  return (
    <div id="inv" class="inv">
      {G.hero.items.map((k, i) => {
        const cls = heldItem.value === i ? 'slot held' : forgeMode.value && k ? 'slot forge' : 'slot';
        return (
          <Act
            // the slot index is the identity
            key={i}
            act="slot"
            class={cls}
            data-slot={i}
            data-item={k ? slotIcon(k) : ''}
            data-q={typeof k === 'object' && k ? k.q : undefined}
            data-cursed={typeof k === 'object' && k?.curse ? '' : undefined}
            title={`${slotTip(k)}（点击使用 · Shift+点击 出售 · Ctrl+点击 丢下 · 右键 拿起）`}
            onClick={(e) => slotClick(i, e)}
            onContextMenu={(e) => slotPick(e, i)}
          >
            {k && <Icon name={slotIcon(k)} />}
          </Act>
        );
      })}
    </div>
  );
}

/** Learnt skills: icon, level pips, cooldown shade; the tip names the talents picked. */
function SkillRow(): JSX.Element {
  const talents = pickedTalents().map((t) => t.name);
  return (
    <div class="skills" title={talents.length ? `天赋：${talents.join('、')}` : '尚未选择天赋'}>
      {heroKindDef().skills.map((k) => {
        const lv = G.hero.skills[k];
        const d = SKILL[k];
        const cd = G.hero.cd[k];
        const left = 'cd' in d && cd > 0 ? cd / d.cd[lv - 1] : 0;
        return (
          <span key={k} class={lv ? 'sk' : 'sk off'} data-skill={k} title={`${d.name} ${lv} 级：${skillTip(k)}`}>
            <Icon name={k} />
            {left > 0 && <i class="cd" style={{ height: `${Math.min(100, left * 100).toFixed(0)}%` }} />}
            {lv > 0 && <b>{lv}</b>}
          </span>
        );
      })}
    </div>
  );
}

export function HeroPanel({ s }: { s: Soldier }): JSX.Element {
  const [xp, need] = xpProgress();
  return (
    <>
      <Portrait icon="hero">
        <h3>
          {s.def.name}
          <small class="lv">{G.hero.level} 级</small>
        </h3>
        <HpLine hp={s.hp} mhp={s.def.hp} />
        <div class="xp" title={`经验 ${G.hero.xp}`}>
          <i style={{ width: `${((xp / need) * 100).toFixed(0)}%` }} />
        </div>
        <SkillRow />
        <StatRows
          rows={[
            ...soldierRows(s.def, s.kills, s.order.kind, critChance(s.def)),
            ['材料', matsText()],
            ['魂石', stonesText()],
          ]}
        />
      </Portrait>
      <Inventory />
    </>
  );
}
