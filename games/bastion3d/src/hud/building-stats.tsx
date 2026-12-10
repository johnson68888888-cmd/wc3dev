// WC3-style iconic stats for a selected building: attack/armor badges, economy/special pills and garrison slots.
import type { JSX } from 'preact';
import { sawDryText } from '../alerts.ts';
import { type Building, sawStats } from '../buildings.ts';
import { BUILDING_ARMOR } from '../data/damage.ts';
import { ECO_TICK } from '../data/game.ts';
import { OIL } from '../data/oil.ts';
import { GARRISON, RANKS, UDEF, type UnitKey } from '../data/units.ts';
import { WELL } from '../data/well.ts';
import { rankedDef, rankOf } from '../soldier-rank.ts';
import { UNIT_KEYS } from '../units.ts';
import { buildingInfo } from './describe.ts';
import { unloadAll, unloadOne } from './garrison-actions.ts';
import { Icon } from './icons/icon.tsx';
import { ArmorBadge, AttackBadge, StatPill } from './stat-chips.tsx';
import { tipHandlers, tipOf } from './tooltip.tsx';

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
      lines={() => [bonus, '右键建筑让选中的士兵进驻；点击下方驻军头像逐个撤出，或点「全部撤出」；着火自动撤出']}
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
  const ig = b.st.ig ?? d.ig ?? 0;
  const iw = b.st.iw ?? d.iw ?? 0;
  const pop = b.st.pop ?? d.pop ?? 0;
  const out: JSX.Element[] = [];
  if (ig)
    out.push(<StatPill key="ig" icon="gold" text={`+${ig}`} tone="gold" tip={`每 ${ECO_TICK} 秒产出 +${ig} 金币`} />);
  if (iw)
    out.push(<StatPill key="iw" icon="wood" text={`+${iw}`} tone="good" tip={`每 ${ECO_TICK} 秒产出 +${iw} 木材`} />);
  if (pop) out.push(<StatPill key="pop" icon="pop" text={`+${pop}`} tip={`提供 +${pop} 人口上限`} />);
  if (d.key === 'saw') {
    const st = sawStats(b);
    out.push(
      b.woodRate ? (
        <StatPill
          key="saw"
          icon="stat:tree"
          text={`${b.trees.length}/${st.trees}棵 → +${b.woodRate}`}
          tone="good"
          tip={`采集半径 ${st.reach} 米：${b.trees.length}/${st.trees} 棵，每 ${ECO_TICK} 秒 +${b.woodRate} 木（上限 +${st.maxWood}）`}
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
    out.push(<StatPill key="fire" icon="stat:flame" text="照明 · 暖源" tip="驱散夜暗、保持视野并提供温暖" />);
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

/** Clickable garrisoned-soldier slots + one-click 全部撤出 (always visible on selected buildings, even on CC). */
export function GarrisonRoster({ b }: { b: Building }): JSX.Element | null {
  if (!b.garN) return null;
  return (
    <div class="gar-roster">
      {Array.from({ length: b.garN }, (_, i) => {
        const k = UNIT_KEYS[b.garU[i] as number] as UnitKey;
        const kills = b.garKills[i] as number;
        const rk = rankOf(kills);
        const def = rankedDef(UDEF[k], rk);
        const hp = Math.ceil(b.garHp[i] as number);
        const f = Math.max(0, Math.min(1, hp / def.hp));
        const rankLabel = rk > 0 ? ` · ${RANKS[rk - 1].name}` : '';
        return (
          <button
            type="button"
            key={i}
            class="well gar-unit"
            data-gar-slot={i}
            {...tipHandlers(
              tipOf(`${def.name}（驻守）`, undefined, () => [
                `生命 ${hp} / ${def.hp} · 击杀 ${kills}${rankLabel}`,
                '点击立即撤出该士兵',
              ]),
            )}
            onClick={() => unloadOne(b, i)}
            onContextMenu={(e) => {
              e.preventDefault();
              unloadOne(b, i);
            }}
          >
            <Icon name={k} frame="unit" badge={rk > 0 ? '★'.repeat(rk) : undefined} />
            <i
              class={`hpbar ${f > 0.6 ? 'high' : f > 0.3 ? 'mid' : 'low'}`}
              style={{ width: `${(f * 100).toFixed(0)}%` }}
            />
          </button>
        );
      })}
      <button
        type="button"
        class="bev gar-out"
        data-act="unload-all"
        {...tipHandlers(tipOf('全部撤出', undefined, () => [`将驻守的 ${b.garN} 名士兵全部撤出建筑`]))}
        onClick={() => unloadAll(b)}
      >
        <Icon name="unload" />
        <span>全部撤出</span>
      </button>
    </div>
  );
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
          <AttackBadge
            dmg={dmg}
            bonus={garDmg || undefined}
            atkType={b.st.atkType ?? d.atkType ?? 'normal'}
            extra={atkExtra}
          />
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
