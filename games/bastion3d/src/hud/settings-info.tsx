// Settings 操作 and 机制 tabs: WC3-style icon & keycap reference grids with hover tooltips for full details.
import { keyLabel } from '@wc3dev/input';
import type { JSX } from 'preact';
import { BDEF } from '../data/buildings.ts';
import { SKILL } from '../data/skills.ts';
import { UDEF } from '../data/units.ts';
import { BINDINGS } from '../input/keymap.ts';
import { heroKindDef } from '../sim/game-state.ts';
import { groupKey, hotkey, skillHotkey, trainKey } from './hotkeys.ts';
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
      title: '镜头与视角',
      icon: 'stat:sight',
      rows: [
        { keys: [pan, '屏边'], desc: '平移镜头', tip: '方向键或鼠标移至屏幕边缘平移' },
        { keys: ['滚轮'], desc: '缩放镜头距离' },
        { keys: [hotkey('camRotLeft'), hotkey('camRotRight')], desc: '左右旋转视角', tip: '按住鼠标中键拖动亦可旋转' },
        { keys: [hotkey('home')], desc: '跳至最近警报 / 回基地' },
        {
          keys: [focus, `${keyLabel(BINDINGS, 'camRecall', 0)}–${keyLabel(BINDINGS, 'camRecall', 3)}`],
          desc: '聚焦选中 · 镜头书签',
          tip: `Shift+${focus} 或双击 ${focus} 持续跟随单位；Shift+书签键存储当前视角`,
        },
      ],
    },
    {
      title: '单位与编队',
      icon: 'allsol',
      rows: [
        {
          keys: [hotkey('move'), hotkey('attack'), hotkey('stop'), hotkey('hold'), hotkey('patrol')],
          desc: '移动 / 攻击 / 停止 / 保持 / 巡逻',
        },
        {
          keys: [gRange],
          desc: '选中编队（双击跳转）',
          tip: `Shift+${gRange} 加入编队；${keyLabel(BINDINGS, 'groupSet', 0)}–${groupKey(BINDINGS.group.length - 1)} 覆盖编队`,
        },
        {
          keys: [hotkey('subgroup')],
          desc: '多兵种切换高亮子组',
          tip: '指令卡与技能跟随高亮子组，命令仍下达给全体；Ctrl+点击单位格只保留同类',
        },
        {
          keys: [hotkey('selectHero'), hotkey('selectArmy'), hotkey('selectIdle')],
          desc: '选中英雄 / 全军 / 闲置士兵',
          tip: `双击 ${hotkey('selectHero')} 镜头直接跳至英雄`,
        },
        { keys: ['左键', '右键'], desc: '框选单位 · 移动或攻击' },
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
      title: '建造与生产',
      icon: 'build',
      rows: [
        {
          keys: [hotkey('buildMenu'), '1–0 [ ] \\ ;'],
          desc: '快速建造 / 打开建造菜单',
          tip: `未选中目标时直接按 1–0、[、]、\\、; 快速放置；任意状态按 ${hotkey('buildMenu')} 打开建造菜单，右键或 ${hotkey('cancel')} 取消`,
        },
        {
          keys: ['按住拖动'],
          desc: '成排放置建筑 / 城墙',
          tip: '按住 Shift 放置完毕后保持建造状态，最多连续 20 座',
        },
        { keys: [hotkey('repair'), hotkey('upgrade'), hotkey('demolish')], desc: '修理 / 升级 / 拆除' },
        { keys: BDEF.barracks.trains.map((_, i) => trainKey(i)), desc: '兵营训练四种士兵', tip: trains },
      ],
    },
    {
      title: '英雄与战局',
      icon: 'hero',
      rows: [
        {
          keys: heroKindDef().skills.map((_, i) => skillHotkey(i)),
          desc: '施放英雄技能',
          tip: `${skills}（Shift+键或右键按钮开关自动施放）`,
        },
        {
          keys: [hotkey('learnMenu'), 'Num1–8'],
          desc: '学习天赋 · 装备与 6 格背包',
          tip: '上方 6 格提供属性与快捷使用，整理下方 6 格为无属性背包；长按拖到地板丢弃，拖到 3D 商店直接出售',
        },
        { keys: [hotkey('pause'), hotkey('speedUp'), hotkey('speedDown')], desc: '暂停 / 加速 / 减速' },
        {
          keys: [hotkey('callWave'), hotkey('quickSave'), hotkey('quickLoad'), hotkey('msgLog')],
          desc: '提前来袭 · 存读档 · 消息',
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
      <p class="note">所有快捷键均实时跟随「按键」页自定义结果；悬停带高亮行可查看进阶用法。</p>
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
      <p class="note">悬停任意词条查看完整规则公式与判定条件（所有数值均来自战局实时规则表）。</p>
    </div>
  );
}
