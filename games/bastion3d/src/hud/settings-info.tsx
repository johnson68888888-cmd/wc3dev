// Settings 操作 and 机制 tabs: WC3-style icon & keycap reference grids with hover tooltips for full details.
import { keyLabel } from '@wc3dev/input';
import type { JSX } from 'preact';
import { BDEF } from '../data/buildings.ts';
import { SKILL } from '../data/skills.ts';
import { UDEF } from '../data/units.ts';
import { t } from '../i18n/t.ts';
import { BINDINGS } from '../input/keymap.ts';
import { heroKindDef } from '../sim/game-state.ts';
import { buildKeys, groupKey, hotkey, skillHotkey, trainKey } from './hotkeys.ts';
import { Icon, type IconName } from './icons/icon.tsx';
import { RULE_GROUPS, rulesHelpEntries } from './rules-help.ts';
import { tipHandlers, tipOf } from './tooltip.tsx';

interface HelpRow {
  keys: readonly string[];
  desc: string;
  tip?: string;
}
interface HelpGroup {
  title: string;
  icon: IconName;
  rows: readonly HelpRow[];
}

function cameraAndUnitGroups(): HelpGroup[] {
  const pan = (['camUp', 'camLeft', 'camDown', 'camRight'] as const).map((a) => hotkey(a)).join('');
  const gRange = `${groupKey(0)}–${groupKey(BINDINGS.group.length - 1)}`;
  const focus = hotkey('focusSelection');
  return [
    {
      title: t`镜头与视角`,
      icon: 'stat:sight',
      rows: [
        { keys: [pan, t`屏边`], desc: t`平移镜头`, tip: t`方向键或鼠标移至屏幕边缘平移` },
        { keys: [t`滚轮`], desc: t`缩放镜头距离` },
        {
          keys: [hotkey('camRotLeft'), hotkey('camRotRight')],
          desc: t`左右旋转视角`,
          tip: t`按住鼠标中键拖动亦可旋转`,
        },
        { keys: [hotkey('home')], desc: t`跳至最近警报 / 回基地` },
        {
          keys: [focus, `${keyLabel(BINDINGS, 'camRecall', 0)}–${keyLabel(BINDINGS, 'camRecall', 3)}`],
          desc: t`聚焦选中 · 镜头书签`,
          tip: t`Shift+${focus} 或双击 ${focus} 持续跟随单位；Shift+书签键存储当前视角`,
        },
      ],
    },
    {
      title: t`单位与编队`,
      icon: 'allsol',
      rows: [
        {
          keys: [hotkey('move'), hotkey('attack'), hotkey('stop'), hotkey('hold'), hotkey('patrol')],
          desc: t`移动 / 攻击 / 停止 / 保持 / 巡逻`,
        },
        {
          keys: [gRange],
          desc: t`选中编队（双击跳转）`,
          tip: t`Shift+${gRange} 加入编队；${keyLabel(BINDINGS, 'groupSet', 0)}–${groupKey(BINDINGS.group.length - 1)} 覆盖编队`,
        },
        {
          keys: [hotkey('subgroup')],
          desc: t`多兵种切换高亮子组`,
          tip: t`指令卡与技能跟随高亮子组，命令仍下达给全体；Ctrl+点击单位格只保留同类`,
        },
        {
          keys: [hotkey('selectHero'), hotkey('selectArmy'), hotkey('selectIdle')],
          desc: t`选中英雄 / 全军 / 闲置士兵`,
          tip: t`双击 ${hotkey('selectHero')} 镜头直接跳至英雄`,
        },
        { keys: [t`左键`, t`右键`], desc: t`框选单位 · 移动或攻击` },
      ],
    },
  ];
}

function buildAndHeroGroups(): HelpGroup[] {
  const trains = BDEF.barracks.trains.map((k, i) => `${trainKey(i)} ${UDEF[k].name}`).join(' · ');
  const skills = heroKindDef()
    .skills.map((k, i) => `${skillHotkey(i)} ${SKILL[k].name}`)
    .join(' · ');
  return [
    {
      title: t`建造与生产`,
      icon: 'build',
      rows: [
        {
          keys: [hotkey('buildMenu'), buildKeys],
          desc: t`按当前分类的格子建造`,
          tip: t`按 ${hotkey('buildMenu')} 打开常用。点击分类后每页从 1 开始，右键建筑加入或移出常用。未打开菜单时已编队的数字优先选择编队。`,
        },
        {
          keys: [t`按住拖动`],
          desc: t`成排放置建筑 / 城墙`,
          tip: t`按住 Shift 放置完毕后保持建造状态，最多连续 20 座`,
        },
        { keys: [hotkey('repair'), hotkey('upgrade'), hotkey('demolish')], desc: t`修理 / 升级 / 拆除` },
        { keys: BDEF.barracks.trains.map((_, i) => trainKey(i)), desc: t`兵营训练六种士兵`, tip: trains },
      ],
    },
    {
      title: t`英雄与战局`,
      icon: 'hero',
      rows: [
        {
          keys: heroKindDef().skills.map((_, i) => skillHotkey(i)),
          desc: t`施放英雄技能`,
          tip: t`${skills}（Shift+键或右键按钮开关自动施放）`,
        },
        {
          keys: [hotkey('learnMenu'), 'Num1–8'],
          desc: t`按住并按技能键加点 · 装备与 6 格背包`,
          tip: t`上方 6 格提供属性与快捷使用，整理下方 6 格为无属性背包；长按拖到地板丢弃，拖到 3D 商店直接出售`,
        },
        { keys: [hotkey('pause'), hotkey('speedUp'), hotkey('speedDown')], desc: t`暂停 / 加速 / 减速` },
        {
          keys: [hotkey('callWave'), hotkey('quickSave'), hotkey('quickLoad'), hotkey('msgLog')],
          desc: t`提前来袭 · 存读档 · 消息`,
        },
      ],
    },
  ];
}

export function HelpTab(): JSX.Element {
  const groups = [...cameraAndUnitGroups(), ...buildAndHeroGroups()];
  return (
    <div class="info-wrap">
      <div class="info-grid">
        {groups.map((g) => (
          <section key={g.title} class="set-card info-card">
            <h4>
              <Icon name={g.icon} />
              <span>{g.title}</span>
            </h4>
            <div class="help-rows">
              {g.rows.map((r) => (
                <div
                  key={r.desc}
                  class={r.tip ? 'help-row has-tip' : 'help-row'}
                  {...(r.tip ? tipHandlers(tipOf(r.desc, undefined, () => [r.tip as string])) : {})}
                >
                  <span class="help-keys">
                    {r.keys.map((k) => (
                      <kbd key={k}>{k}</kbd>
                    ))}
                  </span>
                  <span class="help-desc">{r.desc}</span>
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}

export function RulesTab(): JSX.Element {
  const all = rulesHelpEntries();
  return (
    <div class="info-wrap">
      <div class="info-grid">
        {RULE_GROUPS.map((g) => (
          <section key={g.key} class="set-card info-card">
            <h4>
              <Icon name={g.icon} />
              <span>{g.name}</span>
            </h4>
            <div class="rule-rows">
              {all
                .filter((r) => r.group === g.key)
                .map((r) => (
                  <div key={r.name} class="rule-row" {...tipHandlers(tipOf(r.name, undefined, () => [r.detail]))}>
                    <Icon name={r.icon} />
                    <b>{r.name}</b>
                    <span>{r.brief}</span>
                  </div>
                ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
