// WC3-style iconic stats for a selected building: attack/armor badges, economy/special pills and garrison slots.
import type { JSX } from 'preact';
import { sawDryText } from '../alerts.ts';
import type { Building } from '../buildings.ts';
import { BUILDING_ARMOR } from '../data/damage.ts';
import { ECO_TICK } from '../data/game.ts';
import { OIL } from '../data/oil.ts';
import { GARRISON } from '../data/units.ts';
import { WELL } from '../data/well.ts';
import { buildingInfo } from './describe.ts';
import { ArmorBadge, AttackBadge, StatPill } from './stat-chips.tsx';

function GarrisonPill({ b }: { b: Building }): JSX.Element | null {
  const n = b.def.garrison ?? 0;
  if (!n) return null;
  const armPct = Math.round((b.garN || 1) * GARRISON.armor * 100);
  const bonus = b.garN
    ? `当前加成：射程 +${b.garN * GARRISON.range}、攻击 +${b.garN * GARRISON.dmg}、减伤 ${armPct}%`
    : `每名驻军：射程 +${GARRISON.range}、攻击 +${GARRISON.dmg}、减伤 ${armPct}%`;
  return (
    <StatPill
      icon="stat:garrison"
      text={`${b.garN}/${n}`}
      tone={b.garN ? 'good' : undefined}
      tip={`驻守 ${b.garN} / ${n}`}
      lines={() => [bonus, '右键建筑让选中的士兵进驻；着火时自动撤出']}
    >
      <span class="gar-pips">
        {Array.from({ length: n }, (_, i) => (
          <i key={i} class={i < b.garN ? 'on' : undefined} />
        ))}
      </span>
    </StatPill>
  );
}

function economyPills(b: Building): JSX.Element[] {
  const d = b.def;
  const out: JSX.Element[] = [];
  if (d.ig)
    out.push(
      <StatPill key="ig" icon="gold" text={`+${d.ig}`} tone="gold" tip={`每 ${ECO_TICK} 秒产出 +${d.ig} 金币`} />,
    );
  if (d.iw)
    out.push(
      <StatPill key="iw" icon="wood" text={`+${d.iw}`} tone="good" tip={`每 ${ECO_TICK} 秒产出 +${d.iw} 木材`} />,
    );
  if (d.pop) out.push(<StatPill key="pop" icon="pop" text={`+${d.pop}`} tip={`提供 +${d.pop} 人口上限`} />);
  if (d.key === 'saw') {
    out.push(
      b.woodRate ? (
        <StatPill
          key="saw"
          icon="stat:tree"
          text={`${b.trees.length}棵 → +${b.woodRate}`}
          tone="good"
          tip={`范围内 ${b.trees.length} 棵树，每 ${ECO_TICK} 秒产 +${b.woodRate} 木`}
        />
      ) : (
        <StatPill
          key="saw"
          icon="stat:tree"
          text="林地枯竭"
          tone="warn"
          tip="林地已枯竭"
          lines={() => [sawDryText()]}
        />
      ),
    );
  }
  return out;
}

function specialPills(b: Building): JSX.Element[] {
  const d = b.def;
  const out: JSX.Element[] = [];
  if (d.key === 'lookout' && d.sight)
    out.push(<StatPill key="sight" icon="stat:sight" text={`视野 ${d.sight}`} tip={`侦察视野 ${d.sight} 米`} />);
  if (d.key === 'well')
    out.push(<StatPill key="well" icon="stat:water" text={`灭火 ${WELL.r}m`} tip={`自动扑灭 ${WELL.r} 米内火势`} />);
  if (d.key === 'brazier')
    out.push(<StatPill key="fire" icon="stat:flame" text="照明 · 暖源" tip="驱散夜暗、侦测幽影并提供温暖" />);
  if (d.key === 'oil')
    out.push(
      <StatPill
        key="oil"
        icon="stat:flame"
        text={`引爆 ${OIL.fuse}s · 伤${OIL.dmg}`}
        tone="warn"
        tip={`着火 ${OIL.fuse} 秒后引爆，${OIL.r} 米内造成 ${OIL.dmg} 点伤害`}
      />,
    );
  if (d.shop) out.push(<StatPill key="shop" icon="shop" text="英雄交易" tip="英雄靠近后可买卖物品、锻造与镶嵌" />);
  if (d.trains) {
    const msg = b.rallyUnit !== null ? '集结：跟随友军' : b.rally ? '集结点已设' : '右键设集结点';
    out.push(
      <StatPill key="rally" icon="stat:state" text={msg} tip="集结点" lines={() => ['右键地面或友军设置集结点']} />,
    );
  }
  return out;
}

function weaponPills(b: Building, garRng: number): JSX.Element[] {
  const range = b.st.range ?? 0;
  const rate = b.st.rate ?? 0;
  if (range <= 0) return [];
  return [
    <StatPill
      key="rng"
      icon="stat:range"
      text={String(range)}
      bonus={garRng ? `+${garRng}` : undefined}
      tip={`射程 ${range}${garRng ? `（驻守 +${garRng}）` : ''} 米`}
    />,
    <StatPill key="rate" icon="stat:rate" text={`${+rate.toFixed(2)}s`} tip={`攻击间隔 ${+rate.toFixed(2)} 秒`} />,
    ...(b.st.splash
      ? [<StatPill key="spl" icon="stat:splash" text={`溅射 ${b.st.splash}`} tip={`溅射半径 ${b.st.splash} 米`} />]
      : []),
  ];
}

/** WC3-style iconic stats for a selected building. */
export function BuildingStats({ b }: { b: Building }): JSX.Element {
  const d = b.def;
  const info = (): string[] => [buildingInfo(d)];
  if (!b.done) {
    return (
      <div class="stats">
        <div class="stat-pills">
          <StatPill icon="build" text={`建造中 ${Math.floor(b.prog * 100)}%`} tone="gold" tip={d.name} lines={info} />
        </div>
      </div>
    );
  }
  const range = b.st.range ?? 0;
  const dmg = b.st.dmg ?? 0;
  const garDmg = b.garN * GARRISON.dmg;
  const garRng = b.garN * GARRISON.range;
  const garArm = Math.round(b.garN * GARRISON.armor * 100);
  const atkExtra = [
    ...(b.st.splash ? [`溅射半径 ${b.st.splash} 米`] : []),
    ...(b.st.minRange ? [`近处盲区 ${b.st.minRange} 米`] : []),
    ...(garDmg ? [`驻守加成：攻击 +${garDmg}、射程 +${garRng}`] : []),
  ];
  return (
    <div class="stats">
      <div class="wc3-combat">
        {range > 0 && (
          <AttackBadge dmg={dmg} bonus={garDmg || undefined} atkType={d.atkType ?? 'normal'} extra={atkExtra} />
        )}
        <ArmorBadge
          armorType={BUILDING_ARMOR}
          sub={garArm ? `减伤 ${garArm}%` : d.wood ? '木制' : '石制'}
          subGood={garArm > 0}
          extra={info()}
        />
      </div>
      <div class="stat-pills">
        {weaponPills(b, garRng)}
        {economyPills(b)}
        {specialPills(b)}
        <GarrisonPill b={b} />
        {b.rep > 0 && <StatPill icon="repair" text="修理中" tone="gold" tip="正在修复建筑生命" />}
      </div>
    </div>
  );
}
