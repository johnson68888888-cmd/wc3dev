// ARK-style custom world & match rules tab inside the launcher: presets + 2×2 categorized cards with live summaries.
import type { JSX } from 'preact';
import { BDEF } from '../data/buildings.ts';
import { HELL } from '../data/game.ts';
import { MAP_CHOICES, type MapSpec } from '../data/map.ts';
import {
  customRuleCount,
  DEFAULT_RULES,
  type GameRules,
  RULE_OPTIONS,
  RULE_PRESETS,
  type RuleKey,
  type RuleOption,
  type RulePreset,
} from '../data/rules.ts';
import { CycleDuration, DayCycleSwitch } from './day-cycle-rules.tsx';
import { Icon, type IconName } from './icons/icon.tsx';
import { difficulty, mapChoice, pressed, rulesChoice, setMapChoice, setRulesChoice } from './state.ts';
import { tipHandlers, tipOf } from './tooltip.tsx';

function setRule<K extends RuleKey>(k: K, v: GameRules[K]): void {
  setRulesChoice({ ...rulesChoice.value, [k]: v });
}

function applyPreset(p: RulePreset): void {
  setRulesChoice({ ...p.rules });
  if (p.trees) setMapChoice({ ...mapChoice.value, trees: p.trees });
}

function presetDesc(p: RulePreset): string {
  return difficulty.value === HELL.v ? p.desc.replace('9 波', `${HELL.waves} 波`) : p.desc;
}
function activePresetKey(): string {
  const r = rulesChoice.value;
  if (r.dayCycle) return '';
  const trees = mapChoice.value.trees;
  for (const p of RULE_PRESETS) {
    const matchRules = (Object.keys(DEFAULT_RULES) as RuleKey[]).every(
      (k) => (k === 'waves' && difficulty.value === HELL.v) || r[k] === p.rules[k],
    );
    if (matchRules && (!p.trees || p.trees === trees)) return p.key;
  }
  return '';
}

export function RuleRow<K extends RuleKey>({ k, label, tip }: { k: K; label: string; tip: string }): JSX.Element {
  const now = rulesChoice.value[k];
  const fixed = k === 'waves' && difficulty.value === HELL.v;
  const opts = RULE_OPTIONS[k] as unknown as readonly RuleOption<GameRules[K]>[];
  return (
    <div class="rrow">
      <span
        class="rlbl has-tip"
        {...tipHandlers(tipOf(label, undefined, () => [fixed ? '地狱固定 12 波。摧毁主巢会立即引发决战。' : tip]))}
      >
        {label}
      </span>
      <fieldset class="rseg">
        {opts.map((o) => (
          <button
            type="button"
            class="bev"
            key={String(o.v)}
            aria-disabled={fixed ? 'true' : undefined}
            data-rule={`${k}:${String(o.v)}`}
            aria-pressed={pressed(now === o.v)}
            {...(fixed
              ? tipHandlers(() => ({
                  rich: {
                    title: label,
                    need: '地狱难度固定 12 波',
                    lines: ['第 9 波尸王，第 12 波哀恸天父', '拆毁主巢，双首领和剩余尸潮立即出战'],
                  },
                }))
              : {})}
            onClick={() => {
              if (!fixed) setRule(k, o.v);
            }}
          >
            {o.label}
          </button>
        ))}
      </fieldset>
    </div>
  );
}

function CampaignTiming(): JSX.Element {
  return (
    <>
      <RuleRow k="firstWave" label="开局备战" tip="第一波尸潮到来前的准备时间" />
      <RuleRow k="waveGap" label="波次间隔" tip="两波尸潮开始时间的间隔" />
      <RuleRow k="nightLen" label="黑夜时长" tip="来袭后到天亮的时间倍率，夜间僵尸更强、视野缩小" />
    </>
  );
}

function ForestRow(): JSX.Element {
  const now = mapChoice.value.trees;
  return (
    <div class="rrow">
      <span
        class="rlbl has-tip"
        {...tipHandlers(
          tipOf('森林树木密度', undefined, () => ['直接影响全图森林覆盖率与营地周边树林数量（同步更新地图预览）']),
        )}
      >
        树木密度
      </span>
      <fieldset class="rseg">
        {Object.entries(MAP_CHOICES.trees.options).map(([v, name]) => (
          <button
            type="button"
            class="bev"
            key={v}
            data-rule={`trees:${v}`}
            aria-pressed={pressed(now === v)}
            onClick={() => setMapChoice({ ...mapChoice.value, trees: v as MapSpec['trees'] })}
          >
            {name}
          </button>
        ))}
      </fieldset>
    </div>
  );
}

function Card({
  icon,
  title,
  summary,
  children,
}: {
  icon: IconName;
  title: string;
  summary: string;
  children: JSX.Element | JSX.Element[];
}): JSX.Element {
  return (
    <section class="rcard well">
      <header class="rcard-head">
        <Icon name={icon} />
        <h3>{title}</h3>
        <small class="rcard-sum num">{summary}</small>
      </header>
      <div class="rcard-body">{children}</div>
    </section>
  );
}

export function PresetStrip({ compact = false }: { compact?: boolean }): JSX.Element {
  const active = activePresetKey();
  return (
    <fieldset class={compact ? 'presets compact' : 'presets'} aria-label="规则预设">
      {RULE_PRESETS.map((p) => (
        <button
          type="button"
          class="bev preset-btn"
          key={p.key}
          data-preset={p.key}
          aria-pressed={pressed(active === p.key)}
          {...tipHandlers(tipOf(p.name, undefined, () => [presetDesc(p)]))}
          onClick={() => applyPreset(p)}
        >
          <b>{p.name}</b>
          {!compact && <small>{presetDesc(p)}</small>}
        </button>
      ))}
    </fieldset>
  );
}

function terrSummary(r: GameRules): string {
  const terr = r.terrMul === 0 ? '全图建造' : `基地领土 ${Math.round(BDEF.cc.terr * r.terrMul)} 格`;
  return `${terr} · 建造 ${r.buildSpeed}×`;
}

export function RulesPane(): JSX.Element {
  const r = rulesChoice.value;
  const cycle = r.dayCycle;
  const timeSummary = cycle
    ? `昼 ${cycle.day}秒 · 夜 ${cycle.night}秒`
    : `首波 ${Math.round(r.firstWave / 60)}分 · ${r.waves} 波`;
  const count = customRuleCount(r, mapChoice.value.trees, difficulty.value);
  return (
    <div class="rules-pane">
      <div class="rules-top">
        <PresetStrip />
        <div class="rules-meta">
          <button
            type="button"
            class="bev reset-btn"
            id="b-rules-reset"
            aria-disabled={count === 0 ? 'true' : undefined}
            {...tipHandlers(() => ({
              rich: {
                title: '恢复默认规则',
                need: count === 0 ? '当前所有规则均为默认值' : undefined,
                lines: count > 0 ? [`重置 ${count} 项自定义规则`] : [],
              },
            }))}
            onClick={() => {
              if (!count) return;
              setRulesChoice({ ...DEFAULT_RULES });
              setMapChoice({ ...mapChoice.value, trees: 'normal' });
            }}
          >
            {count > 0 ? `恢复默认 (${count})` : '已为默认'}
          </button>
        </div>
      </div>

      <div class="rules-grid">
        <Card icon="stat:rate" title="时长与波次" summary={timeSummary}>
          <RuleRow k="waves" label="总波次数" tip="设置本局总尸潮波数，最后一波触发全图总攻与尸王降临" />
          <DayCycleSwitch enabled={!!cycle} />
          {cycle ? (
            <>
              <CycleDuration part="day" cycle={cycle} />
              <CycleDuration part="night" cycle={cycle} />
            </>
          ) : (
            <CampaignTiming />
          )}
        </Card>

        <Card icon="wood" title="资源与森林" summary={`${r.startGold}金 / ${r.startWood}木 · ${r.incomeMul}×产出`}>
          <ForestRow />
          <RuleRow k="woodPerTree" label="单树含木" tip="每棵树可开采木材量；选「无限」则森林永不枯竭" />
          <RuleRow k="startGold" label="初始金币" tip="开局指挥中心自带的启动金币数量" />
          <RuleRow k="startWood" label="初始木材" tip="开局指挥中心自带的启动木材数量" />
          <RuleRow k="incomeMul" label="产出倍率" tip="民居税收、指挥中心与伐木场的每轮产出倍率" />
        </Card>

        <Card icon="tower" title="建造与领土" summary={terrSummary(r)}>
          <RuleRow k="terrMul" label="领土扩充" tip="各建筑提供的可建造领土半径倍率；选「全图」可随时随地自由建造" />
          <RuleRow k="buildSpeed" label="建造速度" tip="建筑施工进度与兵营 / 祭坛训练速度倍率" />
          <RuleRow
            k="fireSpread"
            label="火势蔓延"
            tip="森林野火与建筑引燃蔓延速度；选「关闭」后火焰不再烧毁森林或引燃周围木质建筑"
          />
        </Card>

        <Card
          icon="zombie"
          title="战斗与掉落"
          summary={`${r.startRangers}兵 · 营地${r.campMul}× · 经验${r.heroXpMul}×`}
        >
          <RuleRow k="allies" label="联防" tip="盟友独立建城、募兵并驰援，共享视野。双方指挥中心都失守才会战败。" />
          <RuleRow k="startRangers" label="开局士兵" tip="开局指挥中心旁自带的游侠守军人数（2～8 名）" />
          <RuleRow k="campMul" label="野怪营地" tip="全图野外精英营地数量倍率；刷装与探索党推荐 1.5×～2×" />
          <RuleRow k="heroXpMul" label="英雄经验" tip="英雄击杀僵尸获取经验值的倍率，更快解锁高级技能与天赋" />
          <RuleRow k="zombieHp" label="僵尸血量" tip="全体僵尸与尸王的生命值倍率（叠加在难度与试炼之上）" />
          <RuleRow k="lootRate" label="装备掉率" tip="野怪营地、精英与尸潮掉落装备的概率与额外件数倍率" />
          <RuleRow
            k="horde"
            label="尸潮意志"
            tip="「随难度」困难及以上由尸潮指挥官挑方向、佯攻、在塔外集结后冲锋，普通及以下固定波次；也可固定选一种"
          />
        </Card>
      </div>
    </div>
  );
}
