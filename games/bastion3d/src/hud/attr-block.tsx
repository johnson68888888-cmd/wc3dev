// The hero's three attributes (strength, agility, intelligence): a colour bar, the name (the primary one marked by a
// small diamond and 主属性), points now and the gain per level; the tip says what the points gained so far add.
import type { JSX } from 'preact';
import { HERO } from '../data/hero.ts';
import { ATTR_NAME, ATTRS, type Attr, HERO_ATTRS, PER_POINT } from '../data/vitals.ts';
import { heroAttrs, heroPrimary } from '../heroes/hero-attrs.ts';
import { t } from '../i18n/t.ts';
import { G } from '../sim/game-state.ts';
import { pctOf } from './format.ts';
import { fmt } from './sel-stats.ts';
import type { TipContent } from './tooltip.tsx';
import { tipHandlers } from './tooltip.tsx';

const GIVES: Readonly<Record<Attr, string>> = {
  str: t`每点 +${PER_POINT.hp} 生命、+${PER_POINT.regen} 生命恢复/秒`,
  agi: t`每点 +${PER_POINT.armor} 护甲、+${PER_POINT.aspd * 100}% 攻速`,
  int: t`每点 +${PER_POINT.mana} 魔法、+${PER_POINT.manaRegen} 魔法恢复/秒`,
};

/** What `p` points gained past level 1 add (level-1 points are in the unit's base numbers). */
function gainedRows(a: Attr, p: number): { k: string; v: string; good: boolean }[] {
  const row = (k: string, v: string): { k: string; v: string; good: boolean } => ({ k, v: `+${v}`, good: true });
  if (a === 'str') return [row(t`生命`, fmt(p * PER_POINT.hp, 0)), row(t`生命恢复`, t`${fmt(p * PER_POINT.regen)}/秒`)];
  if (a === 'agi') return [row(t`护甲`, fmt(p * PER_POINT.armor)), row(t`攻速`, pctOf(p * PER_POINT.aspd))];
  return [row(t`魔法`, fmt(p * PER_POINT.mana, 0)), row(t`魔法恢复`, t`${fmt(p * PER_POINT.manaRegen)}/秒`)];
}

/** XP still needed for the next level, '' at the top level. */
function nextLevel(): string {
  const lv = G.hero.level;
  return lv >= HERO.maxLevel ? '' : t`升到 ${lv + 1} 级还差 ${Math.max(0, HERO.xpTo[lv - 1] - G.hero.xp)} 经验`;
}

function attrTip(a: Attr, now: number): TipContent {
  const main = a === heroPrimary();
  const gain = HERO_ATTRS[G.hero.kind].gain[a];
  const gained = gain * (G.hero.level - 1);
  const rows = gainedRows(a, gained);
  if (main) rows.push({ k: t`攻击`, v: `+${fmt(gained * PER_POINT.dmg, 0)}`, good: true });
  return {
    rich: {
      title: `${ATTR_NAME[a]} ${Math.floor(now)}`,
      sub: { text: main ? t`主属性 · 每级 +${gain}` : t`每级 +${gain}` },
      lines: [GIVES[a], ...(main ? [t`主属性：每点再 +${PER_POINT.dmg} 攻击`] : [])],
      rows,
      foot: nextLevel() || undefined,
    },
  };
}

export function AttrBlock(): JSX.Element {
  const now = heroAttrs();
  const main = heroPrimary();
  const gain = HERO_ATTRS[G.hero.kind].gain;
  return (
    <div class="attrs">
      {ATTRS.map((a) => (
        <div key={a} class={a === main ? `attr ${a} main` : `attr ${a}`} {...tipHandlers(() => attrTip(a, now[a]))}>
          <span class="an">
            {ATTR_NAME[a]}
            {a === main && <small class="mk">{t`主属性`}</small>}
          </span>
          <span class="av">
            <b class="num">{Math.floor(now[a])}</b>
            <small class="num">{t`+${gain[a]}/级`}</small>
          </span>
        </div>
      ))}
    </div>
  );
}
