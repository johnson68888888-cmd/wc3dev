// Launcher Guide tab: 4 visual gameplay pillar cards + 4 Warcraft keycap quick-reference cards (live keybinds).
import type { JSX } from 'preact';
import { heroKindDef } from '../game-state.ts';
import { hotkey, skillHotkey } from './hotkeys.ts';
import { Icon, type IconName } from './icons/icon.tsx';
import { gameMenu } from './state.ts';
import { tipHandlers, tipOf } from './tooltip.tsx';

interface Pillar {
  icon: IconName;
  title: string;
  body: string;
  tip: string;
}

const PILLARS: readonly Pillar[] = [
  {
    icon: 'tower',
    title: '领土扩充与倒塌废墟',
    body: '箭塔、瞭望塔与火盆大幅延伸建造领土，支持全图建造与倒塌原地重建。',
    tip: '指挥中心提供 22 格基础领土，箭塔/瞭望塔/兵营/火盆等均可向外扩充；建筑倒塌后按规则保留废墟或立即腾空',
  },
  {
    icon: 'house',
    title: '建筑驻军与防线协同',
    body: '选中士兵右键指挥中心、箭塔或瞭望塔进驻，获得射程、攻击与减伤加成。',
    tip: '驻军士兵会在城楼与阳台模型上现身射击；选中建筑可一键撤出全员，起火时会自动撤离避免伤亡',
  },
  {
    icon: 'hero',
    title: '英雄技能与 12 格背包',
    body: 'F1 选中英雄施放技能；上 6 格提供属性，下 6 格背包支持拖地丢弃与拖店出售。',
    tip: '长按物品栏装备拖至战场地面直接丢弃，拖到 3D 商店直接出售；整理按钮自动归类且将备用物品放进下 6 格',
  },
  {
    icon: 'zombie',
    title: '昼夜尸潮与野怪清野',
    body: '夜间尸潮更猛且视野缩减；清剿野外营地赢取神装，守住最终尸王总攻即胜。',
    tip: '野怪营地随地图尺寸与「野怪营地」规则动态分布，击杀首领必掉高阶装备并触发全屏光柱',
  },
];

interface KeyEntry {
  keys: readonly string[];
  label: string;
  tip?: string;
}

interface KeyGroup {
  icon: IconName;
  title: string;
  rows: readonly KeyEntry[];
}

function keyGroups(): KeyGroup[] {
  const pan = (['camUp', 'camLeft', 'camDown', 'camRight'] as const).map((a) => hotkey(a)).join('');
  const skills = heroKindDef().skills.map((_, i) => skillHotkey(i));
  return [
    {
      icon: 'stat:sight',
      title: '镜头控制',
      rows: [
        { keys: [pan, '屏边'], label: '平移视角', tip: '方向键或鼠标贴近窗口边缘移动镜头' },
        { keys: ['滚轮', `${hotkey('camRotLeft')}/${hotkey('camRotRight')}`], label: '缩放 · 旋转视角' },
        { keys: [hotkey('home'), hotkey('focusSelection')], label: '警报回基地 · 聚焦跟随' },
      ],
    },
    {
      icon: 'build',
      title: '快速建造',
      rows: [
        { keys: ['1–0', '[ ] \\ ;'], label: '未选中单位直接速建', tip: '空选状态下直接按数字与符号键放置建筑' },
        { keys: [hotkey('buildMenu'), '拖动'], label: '建造栏 · 连续成排铺设' },
        { keys: [hotkey('repair'), hotkey('upgrade'), hotkey('demolish')], label: '修理 / 升级 / 拆除' },
      ],
    },
    {
      icon: 'allsol',
      title: '单位与英雄',
      rows: [
        {
          keys: [hotkey('selectHero'), ...skills],
          label: '选英雄 · 施放技能',
          tip: '双击 F1 跳转至英雄；Shift+技能开关自动施放',
        },
        { keys: [hotkey('selectArmy'), hotkey('selectIdle'), hotkey('subgroup')], label: '全军 / 闲置 / 切子组' },
        { keys: ['右键移动'], label: '暂停时右键直接 1× 启动', tip: '选中单位右键移动或攻击会自动解除暂停' },
      ],
    },
    {
      icon: 'callWave',
      title: '战局与存档',
      rows: [
        { keys: [hotkey('pause'), hotkey('speedUp'), hotkey('speedDown')], label: '暂停 · 加速 / 减速' },
        { keys: [hotkey('callWave'), hotkey('msgLog')], label: '提前来袭 · 消息记录' },
        { keys: [hotkey('quickSave'), hotkey('quickLoad')], label: '快速存档 / 读档' },
      ],
    },
  ];
}

export function LauncherGuide(): JSX.Element {
  return (
    <div class="guide-pane">
      <div class="guide-pillars">
        {PILLARS.map((p) => (
          <section
            key={p.title}
            class="lcard well guide-pillar"
            {...tipHandlers(tipOf(p.title, undefined, () => [p.tip]))}
          >
            <header class="lcard-head">
              <Icon name={p.icon} />
              <h3>{p.title}</h3>
            </header>
            <p>{p.body}</p>
          </section>
        ))}
      </div>

      <div class="guide-keys-grid">
        {keyGroups().map((g) => (
          <section key={g.title} class="lcard well guide-kcard">
            <header class="lcard-head">
              <Icon name={g.icon} />
              <h3>{g.title}</h3>
            </header>
            <div class="gk-rows">
              {g.rows.map((r) => (
                <div
                  key={r.label}
                  class={r.tip ? 'gk-row has-tip' : 'gk-row'}
                  {...(r.tip ? tipHandlers(tipOf(r.label, undefined, () => [r.tip as string])) : {})}
                >
                  <span class="gk-caps">
                    {r.keys.map((k) => (
                      <kbd key={k}>{k}</kbd>
                    ))}
                  </span>
                  <span class="gk-lbl">{r.label}</span>
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>

      <div class="guide-foot">
        <span class="guide-note">
          触屏设备：单指平移 · 双指缩放旋转 · 点选单位或建筑 · 长按地面下令；悬停上方卡片可查看进阶说明。
        </span>
        <button
          type="button"
          class="link-btn"
          onClick={() => {
            gameMenu.value = 'settings';
          }}
        >
          打开设置自定义按键与查看完整机制 →
        </button>
      </div>
    </div>
  );
}
