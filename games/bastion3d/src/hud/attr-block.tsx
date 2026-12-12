// The hero's three attributes (strength, agility, intelligence) as framed cells: points now, gain per level, the
// primary one marked; the tip says what a point gives (data/vitals.ts).
import type { JSX } from 'preact';
import { ATTR_NAME, ATTRS, type Attr, HERO_ATTRS, PER_POINT } from '../data/vitals.ts';
import { G } from '../game-state.ts';
import { heroAttrs, heroPrimary } from '../hero-attrs.ts';
import { tipHandlers, tipOf } from './tooltip.tsx';

const GIVES: Readonly<Record<Attr, string>> = {
  str: `每点 +${PER_POINT.hp} 生命、+${PER_POINT.regen} 生命恢复/秒`,
  agi: `每点 +${PER_POINT.armor} 护甲、+${PER_POINT.aspd * 100}% 攻速`,
  int: `每点 +${PER_POINT.mana} 魔法、+${PER_POINT.manaRegen} 魔法恢复/秒`,
};

export function AttrBlock(): JSX.Element {
  const now = heroAttrs();
  const main = heroPrimary();
  const gain = HERO_ATTRS[G.hero.kind].gain;
  return (
    <div class="attrs">
      {ATTRS.map((a) => {
        const tip = [`每级 +${gain[a]}`, GIVES[a], ...(a === main ? [`主属性：每点再 +${PER_POINT.dmg} 攻击`] : [])];
        return (
          <div
            key={a}
            class={a === main ? `attr ${a} main` : `attr ${a}`}
            {...tipHandlers(tipOf(`${ATTR_NAME[a]} ${Math.floor(now[a])}`, undefined, () => tip))}
          >
            <span class="an">{ATTR_NAME[a]}</span>
            <b>{Math.floor(now[a])}</b>
            <small>+{gain[a]}</small>
          </div>
        );
      })}
    </div>
  );
}
