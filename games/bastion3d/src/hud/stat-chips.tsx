// WC3-style iconic stat badges and compact attribute pills for soldiers, heroes and zombies; hover reveals full
// multiplier tables and details so the panel stays crisp and uncluttered.
import type { OrderKind } from '@wc3dev/rts/sim';
import type { ComponentChildren, JSX } from 'preact';
import { ARMOR_NAME, type ArmorType, ATK_NAME, type AtkType } from '../data/damage.ts';
import { MAT_KEYS, MATS } from '../data/forge.ts';
import { STONE_KEYS } from '../data/stones.ts';
import type { UnitDef } from '../data/units.ts';
import type { ZombieType } from '../data/zombies.ts';
import { G } from '../game-state.ts';
import { armorTake } from '../units.ts';
import { atkMatrixLines, ORDER_NAME, pctOf } from './describe.ts';
import { matsText, stonesText } from './gear-text.ts';
import { Icon, type IconName } from './icons/icon.tsx';
import { tipHandlers, tipOf } from './tooltip.tsx';

export function AttackBadge(p: {
  dmg: number;
  bonus?: number;
  atkType: AtkType;
  extra?: readonly string[];
}): JSX.Element {
  const tipLines = (): string[] => [
    `基础攻击 ${p.dmg}${p.bonus ? `（+${p.bonus}）` : ''}`,
    ...atkMatrixLines(p.atkType),
    ...(p.extra ?? []),
  ];
  return (
    <div class="stat-badge" {...tipHandlers(tipOf(`攻击：${ATK_NAME[p.atkType]}`, undefined, tipLines))}>
      <span class="badge-ic well">
        <Icon name={`atk:${p.atkType}`} />
      </span>
      <span class="badge-txt">
        <b class="num">
          {p.dmg}
          {p.bonus ? <em>+{p.bonus}</em> : null}
        </b>
        <small>{ATK_NAME[p.atkType]}</small>
      </span>
    </div>
  );
}

export function ArmorBadge(p: {
  armorType: ArmorType;
  armor?: number;
  sub?: string;
  subGood?: boolean;
  extra?: readonly string[];
}): JSX.Element {
  const cut = p.armor ? pctOf(1 - armorTake({ armor: p.armor })) : '';
  const tipLines = (): string[] => [
    ...(p.armor ? [`护甲 ${p.armor}（普通/溅射减伤 ${cut}）`] : ['无额外数值护甲']),
    ...(p.extra ?? []),
  ];
  const top = p.armor !== undefined ? String(p.armor) : ARMOR_NAME[p.armorType];
  const bot = p.armor !== undefined ? ARMOR_NAME[p.armorType] : (p.sub ?? '建筑护甲');
  return (
    <div class="stat-badge" {...tipHandlers(tipOf(`护甲：${ARMOR_NAME[p.armorType]}`, undefined, tipLines))}>
      <span class="badge-ic well">
        <Icon name={`arm:${p.armorType}`} />
      </span>
      <span class="badge-txt">
        <b class="num">{top}</b>
        <small class={p.subGood ? 'good' : undefined}>{bot}</small>
      </span>
    </div>
  );
}

export function StatPill(p: {
  icon: IconName;
  text: string;
  bonus?: string;
  tone?: 'good' | 'warn' | 'gold' | 'frost';
  tip: string;
  lines?: () => readonly string[];
  children?: ComponentChildren;
}): JSX.Element {
  return (
    <span class={p.tone ? `stat-pill ${p.tone}` : 'stat-pill'} {...tipHandlers(tipOf(p.tip, undefined, p.lines))}>
      <Icon name={p.icon} />
      <span class="num">
        {p.text}
        {p.bonus ? <em>{p.bonus}</em> : null}
      </span>
      {p.children}
    </span>
  );
}

/** Hero forge materials and soul stones as two concise pills (hover lists every count). */
export function HeroResourcePills(): JSX.Element {
  const matParts = MAT_KEYS.flatMap((k) => (G.mats[k] ? [`${MATS[k]} ${G.mats[k]}`] : []));
  const stoneTotal = STONE_KEYS.reduce((n, k) => n + G.stones[k], 0);
  return (
    <>
      <StatPill
        icon="stat:mats"
        text={matParts.length ? matParts.join(' · ') : '材料 0'}
        tone={matParts.length ? 'gold' : undefined}
        tip="锻造材料"
        lines={() => [matsText(), '在商店附近可于技能页分解、强化、重铸']}
      />
      <StatPill
        icon="stat:stone"
        text={`魂石 ${stoneTotal}`}
        tone={stoneTotal ? 'gold' : undefined}
        tip="魂石库存"
        lines={() => [stonesText(), '在商店附近可于技能页镶嵌到有孔装备']}
      />
    </>
  );
}

/** WC3-style iconic stats for a soldier or hero. */
export function SoldierStats(p: {
  d: UnitDef;
  kills: number;
  order: OrderKind;
  crit: number;
  extra?: ComponentChildren;
}): JSX.Element {
  const { d, kills, order, crit } = p;
  return (
    <div class="stats">
      <div class="wc3-combat">
        <AttackBadge dmg={d.dmg} atkType={d.atkType} />
        <ArmorBadge armorType={d.armorType} armor={d.armor ?? 0} />
      </div>
      <div class="stat-pills">
        <StatPill icon="stat:range" text={String(d.range)} tip={`射程 ${d.range} 米`} />
        <StatPill icon="stat:rate" text={`${+d.rate.toFixed(2)}s`} tip={`攻击间隔 ${+d.rate.toFixed(2)} 秒`} />
        <StatPill icon="stat:speed" text={String(+d.spd.toFixed(2))} tip={`移动速度 ${+d.spd.toFixed(2)}`} />
        <StatPill icon="stat:sight" text={String(d.sight)} tip={`视野 ${d.sight} 米（夜里缩小）`} />
        {crit > 0 && (
          <StatPill
            icon="stat:crit"
            text={pctOf(crit)}
            tip={`暴击几率 ${pctOf(crit)}`}
            lines={() => [`暴击造成 ${d.critMul ?? 1} 倍伤害`]}
          />
        )}
        {!!d.evade && <StatPill icon="stat:evade" text={pctOf(d.evade)} tip={`闪避几率 ${pctOf(d.evade)}`} />}
        <StatPill icon="kills" text={`击杀 ${kills}`} tip={`击杀 ${kills} 只僵尸`} />
        <StatPill icon="stat:state" text={ORDER_NAME[order]} tip={`当前状态：${ORDER_NAME[order]}`} />
        {p.extra}
      </div>
    </div>
  );
}

/** WC3-style iconic stats for a selected zombie. */
export function ZombieStats(p: { t: ZombieType; asleep: boolean; pow: number }): JSX.Element {
  const { t, asleep, pow } = p;
  const dmg = Math.round(t.dmg * pow);
  const bdmg = Math.round(t.bdmg * pow);
  const extra = t.dmg !== t.bdmg ? [`对建筑攻击 ${bdmg}`] : undefined;
  return (
    <div class="stats">
      <div class="wc3-combat">
        <AttackBadge dmg={dmg} atkType={t.atkType} extra={extra} />
        <ArmorBadge armorType={t.armorType} armor={t.armor ?? 0} />
      </div>
      <div class="stat-pills">
        <StatPill icon="stat:rate" text={`${t.atk}s`} tip={`攻击间隔 ${t.atk} 秒`} />
        <StatPill icon="stat:speed" text={String(t.spd)} tip={`移动速度 ${t.spd}`} />
        {!!t.evade && <StatPill icon="stat:evade" text={pctOf(t.evade)} tip={`闪避几率 ${pctOf(t.evade)}`} />}
        <StatPill
          icon="stat:state"
          text={asleep ? '沉睡' : '进攻'}
          tone={asleep ? undefined : 'warn'}
          tip={asleep ? '沉睡中：听到枪声、火声或靠近会惊醒' : '进攻中'}
        />
      </div>
    </div>
  );
}
