// The deputy toolbar changes levels directly. Its compact settings panel reuses logged commands.

import { controlOn, playerDeputy, returnSeconds } from '../ai/control-state.ts';
import { siteBlock } from '../ai/deputy-sites.ts';
import { footprint } from '../buildings/buildings.ts';
import {
  DEPUTY,
  DEPUTY_STYLE,
  type DeputyLevel,
  type DeputyStyle,
  PRIVATE_GOLD,
  RETURN_TIMES,
  type ReturnTime,
} from '../data/ai.ts';
import { BDEF } from '../data/buildings.ts';
import { t } from '../i18n/t.ts';
import { command } from '../sim/commands.ts';
import { HUMAN } from '../sim/faction.ts';
import { G, wallet } from '../sim/game-state.ts';
import { reasonText } from '../sim/reason.ts';
import { report } from './actions.ts';
import type { CardCmd } from './card-cmd.ts';
import { returnHint } from './control-ui.tsx';
import { buildMenu, msg } from './state.ts';

const keepText = (k: number): string => {
  const { gold, wood } = DEPUTY.keeps[k] ?? DEPUTY.keeps[DEPUTY.keepDefault];
  return gold + wood ? t`${gold} 金 ${wood} 木` : t`不保留`;
};

function nextKeep(): void {
  const keep = (playerDeputy().keep + 1) % DEPUTY.keeps.length;
  const why = command({ t: 'deputy', keep });
  if (!why) msg(t`副官保留线：${keepText(keep)}`);
  report(why);
}

function nextDelay(): void {
  const delay = RETURN_TIMES[(RETURN_TIMES.indexOf(playerDeputy().delay) + 1) % RETURN_TIMES.length];
  report(command({ t: 'deputy', delay }));
}

const delayLabel = (delay: ReturnTime): string =>
  delay === 'default' ? t`默认交还` : delay === 'never' ? t`不自动还` : delay ? t`${delay} 秒交还` : t`立即交还`;

const delayShort = (delay: ReturnTime): string =>
  delay === 'default' ? t`默认` : delay === 'never' ? t`不还` : delay ? `${delay}s` : t`立即`;

const STYLE_TIP: Record<DeputyStyle, string> = {
  balanced: t`均衡守望：箭塔、城墙与兵力均衡发展`,
  turtle: t`铁壁塔防：侧重箭塔、城墙与狙击手防御`,
  army: t`军团推进：侧重双兵营与大批步兵推进`,
};

function delayButton(): CardCmd {
  const { delay } = playerDeputy();
  return {
    act: 'deputyDelay',
    icon: 'returnTime',
    name: delayLabel(delay),
    key: '',
    tip: t`自动交还（点击切换） · 士兵和建筑${returnHint(returnSeconds('building'))} · 英雄${returnHint(returnSeconds('hero'))}`,
    run: nextDelay,
  };
}

const styles = Object.keys(DEPUTY_STYLE) as DeputyStyle[];
export function setDeputy(level: DeputyLevel | 0): void {
  const d = playerDeputy();
  if ((d.on ? d.level : 0) === level) return;
  const why = command(level ? { t: 'deputy', on: true, level } : { t: 'deputy', on: false }, () => {
    if (level === 4 && playerDeputy().plans.length) msg(t`全托管已接管蓝图 · ${planStatus()}`);
  });
  report(why);
}

export function planStatus(): string {
  const d = playerDeputy();
  const p = d.plans[0];
  if (!p) return t`暂无蓝图`;
  const def = BDEF[p.key];
  const head = t`待建 ${d.plans.length} 项 · 首项${def.name} · `;
  if (d.reviewing) return t`${head}等待确认施工`;
  if (!d.on) return t`${head}请开启副官`;
  if (d.level >= 3 && (G.dawnAt > 0 || G.finalSpawned)) return t`${head}防守中，清场后续建`;
  const block = reasonText(siteBlock(def, footprint(def, p.x, p.z)));
  if (block) return head + block;
  const keep = DEPUTY.keeps[d.keep];
  const gold = wallet(HUMAN).gold - Math.max(keep.gold, d.level >= 3 ? d.reserve : 0);
  const wood = wallet(HUMAN).wood - keep.wood;
  if (gold < def.gold || wood < def.wood) return t`${head}扣除保留金木后不足`;
  const budget = d.army?.city;
  if (budget && !d.army?.thinks) return t`${head}等待分配城建预算`;
  if (budget && (budget.gold < def.gold || budget.wood < def.wood)) return t`${head}城建预算不足`;
  return t`${head}等待副官施工`;
}

function planInfo() {
  const n = playerDeputy().plans.length;
  return { title: n ? t`蓝图 ${n}` : t`绘制蓝图`, lines: [t`${planStatus()}。左键绘制，拖动成排，右键移除。蓝图免费`] };
}

export function planButtons(): CardCmd[] {
  const d = playerDeputy();
  const info = planInfo();
  return [
    {
      act: 'plan',
      icon: 'build',
      name: info.title,
      liveTip: planInfo,
      key: '',
      tip: info.lines[0],
      run: () => {
        buildMenu.value = 'blueprint';
      },
    },
    {
      act: 'recommend',
      icon: 'tower',
      name: t`推荐防线`,
      key: '',
      disabled: d.reviewing,
      tip: d.reviewing ? t`请先确认当前防线` : t`预览一组塔墙，编辑后点击确认施工`,
      run: () => {
        if (d.reviewing) return;
        const n = d.plans.length;
        const reason = command({ t: 'blueprint', op: 'recommend' }, () => {
          msg(playerDeputy().plans.length === n ? t`没有合适的防线` : t`防线已标出 · ${planStatus()}`);
        });
        report(reason);
      },
    },
    {
      act: 'planAccept',
      icon: 'deputy',
      name: t`确认施工`,
      key: '',
      disabled: !d.reviewing,
      on: d.reviewing,
      tip: d.reviewing ? t`确认整份蓝图并开启副官` : t`先点击推荐防线生成预览`,
      run: () => {
        if (!d.reviewing) return;
        const reason = command({ t: 'blueprint', op: 'accept' }, () => {
          if (!playerDeputy().on) report(command({ t: 'deputy', on: true }, () => msg(planStatus())));
          else msg(planStatus());
        });
        report(reason);
      },
    },
  ];
}

function cityButtons(): CardCmd[] {
  const d = playerDeputy();
  const style = () => styles[(styles.indexOf(d.style) + 1) % styles.length];
  const reserve = () =>
    PRIVATE_GOLD[((PRIVATE_GOLD as readonly number[]).indexOf(d.reserve) + 1) % PRIVATE_GOLD.length];
  return [
    {
      act: 'deputyStyle',
      icon: 'deputy',
      name: DEPUTY_STYLE[d.style].name,
      key: '',
      tip: t`点击切换至${DEPUTY_STYLE[style()].name}`,
      run: () => report(command({ t: 'deputy', style: style() })),
    },
    {
      act: 'privateGold',
      icon: 'keep',
      name: t`${d.reserve} 金`,
      key: '',
      tip: t`英雄私房钱 · 与保留线取较高值，点击切换至 ${reserve()} 金`,
      run: () => report(command({ t: 'deputy', reserve: reserve() })),
    },
  ];
}

interface DeputyOption {
  val: string;
  label: string;
  on: boolean;
  tip: string;
  run: () => void;
}
export interface DeputyGroup {
  act: string;
  label: string;
  options: readonly DeputyOption[];
}

/** Direct-pick segmented setting groups for the deputy dropdown (replaces hidden cycle clicks). */
export function deputyOptionGroups(): DeputyGroup[] {
  const d = playerDeputy();
  const groups: DeputyGroup[] = [];
  if (d.level >= 3) {
    groups.push({
      act: 'deputyStyle',
      label: t`发展风格`,
      options: styles.map((s) => ({
        val: s,
        label: DEPUTY_STYLE[s].name,
        on: d.style === s,
        tip: STYLE_TIP[s],
        run: () => report(command({ t: 'deputy', style: s })),
      })),
    });
  }
  groups.push({
    act: 'deputyKeep',
    label: t`资源保留`,
    options: DEPUTY.keeps.map((k, i) => ({
      val: String(i),
      label: k.gold + k.wood ? `${k.gold}/${k.wood}` : t`不留`,
      on: d.keep === i,
      tip: t`副官动用金木时留下的底数：${keepText(i)}`,
      run: () => {
        const why = command({ t: 'deputy', keep: i });
        if (!why) msg(t`副官保留线：${keepText(i)}`);
        report(why);
      },
    })),
  });
  if (d.level >= 3) {
    groups.push({
      act: 'privateGold',
      label: t`英雄私房钱`,
      options: PRIVATE_GOLD.map((v) => ({
        val: String(v),
        label: String(v),
        on: d.reserve === v,
        tip: t`英雄私房钱 ${v} 金 · 与保留线取较高值`,
        run: () => report(command({ t: 'deputy', reserve: v })),
      })),
    });
  }
  if (controlOn()) {
    const scope = t`士兵和建筑${returnHint(returnSeconds('building'))} · 英雄${returnHint(returnSeconds('hero'))}`;
    groups.push({
      act: 'deputyDelay',
      label: t`闲置交还`,
      options: RETURN_TIMES.map((v) => ({
        val: String(v),
        label: delayShort(v),
        on: d.delay === v,
        tip: t`闲置交还：${delayLabel(v)} · ${scope}`,
        run: () => report(command({ t: 'deputy', delay: v })),
      })),
    });
  }
  return groups;
}

export function deputyCmds(): CardCmd[] {
  const d = playerDeputy();
  const cmds: CardCmd[] = [
    {
      act: 'deputyKeep',
      icon: 'keep',
      name: keepText(d.keep),
      key: '',
      tip: t`副官动用金木时留下的底数：${keepText(d.keep)}（点击切换）`,
      run: nextKeep,
    },
  ];
  if (d.level >= 3) {
    const [style, reserve] = cityButtons();
    cmds.unshift(style);
    cmds.push(reserve);
  }
  if (controlOn()) cmds.push(delayButton());
  if (d.level >= 2) cmds.push(...planButtons());
  return cmds;
}
