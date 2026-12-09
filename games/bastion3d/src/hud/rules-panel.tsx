// ARK-style custom world & match rules tab inside the launcher: presets + 2×2 categorized rule cards.
import type { JSX } from 'preact';
import { MAP_CHOICES, type MapSpec } from '../data/map.ts';
import {
  DEFAULT_RULES,
  estMatchMinutes,
  type GameRules,
  isDefaultRules,
  RULE_OPTIONS,
  RULE_PRESETS,
  type RuleKey,
  type RuleOption,
  type RulePreset,
} from '../data/rules.ts';
import { Icon, type IconName } from './icons/icon.tsx';
import { mapChoice, pressed, rulesChoice, setRulesChoice } from './state.ts';
import { tipHandlers, tipOf } from './tooltip.tsx';

function setRule<K extends RuleKey>(k: K, v: GameRules[K]): void {
  setRulesChoice({ ...rulesChoice.value, [k]: v });
}

function applyPreset(p: RulePreset): void {
  setRulesChoice({ ...p.rules });
  if (p.trees) mapChoice.value = { ...mapChoice.value, trees: p.trees };
}

function activePresetKey(): string {
  const r = rulesChoice.value;
  const trees = mapChoice.value.trees;
  for (const p of RULE_PRESETS) {
    const matchRules = (Object.keys(DEFAULT_RULES) as RuleKey[]).every((k) => r[k] === p.rules[k]);
    if (matchRules && (!p.trees || p.trees === trees)) return p.key;
  }
  return '';
}

function RuleRow<K extends RuleKey>({ k, label, tip }: { k: K; label: string; tip: string }): JSX.Element {
  const now = rulesChoice.value[k];
  const opts = RULE_OPTIONS[k] as unknown as readonly RuleOption<GameRules[K]>[];
  return (
    <div class="rrow" {...tipHandlers(tipOf(label, undefined, () => [tip]))}>
      <span class="rlbl">{label}</span>
      <div class="rseg">
        {opts.map((o) => (
          <button
            type="button"
            class="bev"
            key={String(o.v)}
            data-rule={`${k}:${String(o.v)}`}
            aria-pressed={pressed(now === o.v)}
            onClick={() => setRule(k, o.v)}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function ForestRow(): JSX.Element {
  const now = mapChoice.value.trees;
  return (
    <div
      class="rrow"
      {...tipHandlers(
        tipOf('森林树木密度', undefined, () => ['直接影响全图森林覆盖率与营地周边树林数量（同步更新地图预览）']),
      )}
    >
      <span class="rlbl">树木密度</span>
      <div class="rseg">
        {Object.entries(MAP_CHOICES.trees.options).map(([v, name]) => (
          <button
            type="button"
            class="bev"
            key={v}
            data-rule={`trees:${v}`}
            aria-pressed={pressed(now === v)}
            onClick={() => {
              mapChoice.value = { ...mapChoice.value, trees: v as MapSpec['trees'] };
            }}
          >
            {name}
          </button>
        ))}
      </div>
    </div>
  );
}

function Card({
  icon,
  title,
  children,
}: {
  icon: IconName;
  title: string;
  children: JSX.Element | JSX.Element[];
}): JSX.Element {
  return (
    <section class="rcard well">
      <header class="rcard-head">
        <Icon name={icon} />
        <h3>{title}</h3>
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
          {...tipHandlers(tipOf(p.name, undefined, () => [p.desc]))}
          onClick={() => applyPreset(p)}
        >
          <b>{p.name}</b>
          {!compact && <small>{p.desc}</small>}
        </button>
      ))}
    </fieldset>
  );
}

export function RulesPane(): JSX.Element {
  const r = rulesChoice.value;
  const custom = !isDefaultRules(r) || mapChoice.value.trees !== 'normal';
  return (
    <div class="rules-pane">
      <div class="rules-top">
        <PresetStrip />
        <div class="rules-meta">
          <span class="est-chip num">预计局时 ~{estMatchMinutes(r)} 分</span>
          <button
            type="button"
            class="bev reset-btn"
            id="b-rules-reset"
            disabled={!custom}
            onClick={() => {
              setRulesChoice({ ...DEFAULT_RULES });
              mapChoice.value = { ...mapChoice.value, trees: 'normal' };
            }}
          >
            恢复默认
          </button>
        </div>
      </div>

      <div class="rules-grid">
        <Card icon="stat:rate" title="时长与波次">
          <RuleRow k="waves" label="总波次数" tip="设置本局总尸潮波数，最后一波将触发全图总攻与尸王降临" />
          <RuleRow k="firstWave" label="开局备战" tip="第一波尸潮到来前的和平发育时长" />
          <RuleRow k="waveGap" label="波次间隔" tip="每两波尸潮之间的休整与建设时间" />
          <RuleRow k="nightLen" label="黑夜时长" tip="夜晚持续时长倍率（夜间僵尸更强、视野缩小）" />
        </Card>

        <Card icon="wood" title="资源与森林">
          <ForestRow />
          <RuleRow k="woodPerTree" label="单树含木" tip="每棵树可开采的木材总量；选「无限」则森林永不枯竭" />
          <RuleRow k="startGold" label="初始金币" tip="开局指挥中心自带的启动金币数量" />
          <RuleRow k="startWood" label="初始木材" tip="开局指挥中心自带的启动木材数量" />
          <RuleRow k="incomeMul" label="产出倍率" tip="民居税收、指挥中心与伐木场的每轮产出倍率" />
        </Card>

        <Card icon="tower" title="建造与领土">
          <RuleRow
            k="terrMul"
            label="领土扩充"
            tip="各建筑提供的可建造领土半径倍率（基础范围已全面增强）；选「全图」可随时随地自由建造"
          />
          <RuleRow
            k="rubble"
            label="倒塌废墟"
            tip="建筑被摧毁后原地是否残留阻挡废墟：「原地重建」立即可在原址补建，「永久废墟」则永远占格"
          />
          <RuleRow k="buildSpeed" label="建造速度" tip="建筑施工进度与兵营/祭坛训练速度倍率" />
        </Card>

        <Card icon="zombie" title="战斗与掉落">
          <RuleRow k="zombieHp" label="僵尸血量" tip="全体僵尸与尸王的生命值倍率（叠加在难度与试炼之上）" />
          <RuleRow k="lootRate" label="装备掉率" tip="野怪营地、精英与尸潮掉落装备的概率与额外件数倍率" />
        </Card>
      </div>
    </div>
  );
}
