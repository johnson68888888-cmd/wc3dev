// The build deputy's buttons on the command center's card: switch, reserve and return delay.

import { controlOn, playerDeputy, returnSeconds } from '../ai/control-state.ts';
import { siteBlock } from '../ai/deputy-sites.ts';
import { footprint } from '../buildings/buildings.ts';
import { DEPUTY, DEPUTY_LEVELS, DEPUTY_STYLE, type DeputyStyle, PRIVATE_GOLD, RETURN_TIMES } from '../data/ai.ts';
import { BDEF } from '../data/buildings.ts';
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
  return gold + wood ? `${gold} 金 ${wood} 木` : '不保留';
};

function toggleDeputy(): void {
  const on = !playerDeputy().on;
  const why = command({ t: 'deputy', on });
  if (!why) msg(on ? '城建副官已开启' : '城建副官已关闭');
  report(why);
}

function nextKeep(): void {
  const keep = (playerDeputy().keep + 1) % DEPUTY.keeps.length;
  const why = command({ t: 'deputy', keep });
  if (!why) msg(`副官保留线：${keepText(keep)}`);
  report(why);
}

function nextDelay(): void {
  const delay = RETURN_TIMES[(RETURN_TIMES.indexOf(playerDeputy().delay) + 1) % RETURN_TIMES.length];
  report(command({ t: 'deputy', delay }));
}

function delayButton(): CardCmd {
  const { delay } = playerDeputy();
  const label =
    delay === 'default' ? '默认交还' : delay === 'never' ? '不自动还' : delay ? `${delay} 秒交还` : '立即交还';
  return {
    act: 'deputyDelay',
    icon: 'returnTime',
    name: label,
    key: '',
    tip: `自动交还（点击切换） · 士兵和建筑${returnHint(returnSeconds('building'))} · 英雄${returnHint(returnSeconds('hero'))}`,
    run: nextDelay,
  };
}

const styles = Object.keys(DEPUTY_STYLE) as DeputyStyle[];
const levels = ['勤务官', '蓝图规划师', '城建副官', '全托管'];
function levelButton(): CardCmd {
  const d = playerDeputy();
  const nextLevel = () => DEPUTY_LEVELS[d.level % DEPUTY_LEVELS.length];
  return {
    act: 'deputyLevel',
    icon: 'upgrade',
    name: d.level === 4 ? '全托管' : `L${d.level}`,
    key: '',
    tip: `${levels[d.level - 1]} · 点击切换至 ${levels[nextLevel() - 1]}`,
    run: () => {
      const level = nextLevel();
      const why = command({ t: 'deputy', level });
      if (!why && level === 4 && d.plans.length) msg(`全托管已接管蓝图 · ${planStatus()}`);
      report(why);
    },
  };
}

function planStatus(): string {
  const d = playerDeputy();
  const p = d.plans[0];
  if (!p) return '暂无蓝图';
  const def = BDEF[p.key];
  const head = `待建 ${d.plans.length} 项 · 首项${def.name} · `;
  if (d.reviewing) return `${head}等待确认施工`;
  if (!d.on) return `${head}请开启副官`;
  if (d.level >= 3 && (G.dawnAt > 0 || G.finalSpawned)) return `${head}防守中，清场后续建`;
  const block = reasonText(siteBlock(def, footprint(def, p.x, p.z)));
  if (block) return head + block;
  const keep = DEPUTY.keeps[d.keep];
  const gold = wallet(HUMAN).gold - Math.max(keep.gold, d.level >= 3 ? d.reserve : 0);
  const wood = wallet(HUMAN).wood - keep.wood;
  if (gold < def.gold || wood < def.wood) return `${head}扣除保留金木后不足`;
  const budget = d.army?.city;
  if (budget && !d.army?.thinks) return `${head}等待分配城建预算`;
  if (budget && (budget.gold < def.gold || budget.wood < def.wood)) return `${head}城建预算不足`;
  return `${head}等待副官施工`;
}

function planInfo() {
  const n = playerDeputy().plans.length;
  return { title: n ? `蓝图 ${n}` : '绘制蓝图', lines: [`${planStatus()}。左键绘制，拖动成排，右键移除。蓝图免费`] };
}

function planButtons(): CardCmd[] {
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
      name: '推荐防线',
      key: '',
      disabled: d.reviewing,
      tip: d.reviewing ? '请先确认当前防线' : '预览一组塔墙，编辑后点击确认施工',
      run: () => {
        if (d.reviewing) return;
        const n = d.plans.length;
        const reason = command({ t: 'blueprint', op: 'recommend' });
        if (!reason) msg(d.plans.length === n ? '没有合适的防线' : `防线已标出 · ${planStatus()}`);
        report(reason);
      },
    },
    {
      act: 'planAccept',
      icon: 'deputy',
      name: '确认施工',
      key: '',
      disabled: !d.reviewing,
      on: d.reviewing,
      tip: d.reviewing ? '确认整份蓝图并开启副官' : '先点击推荐防线生成预览',
      run: () => {
        if (!d.reviewing) return;
        const reason = command({ t: 'blueprint', op: 'accept' }) || (!d.on ? command({ t: 'deputy', on: true }) : '');
        if (!reason) msg(planStatus());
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
      tip: `点击切换至${DEPUTY_STYLE[style()].name}`,
      run: () => report(command({ t: 'deputy', style: style() })),
    },
    {
      act: 'privateGold',
      icon: 'keep',
      name: `${d.reserve} 金`,
      key: '',
      tip: `英雄私房钱 · 与保留线取较高值，点击切换至 ${reserve()} 金`,
      run: () => report(command({ t: 'deputy', reserve: reserve() })),
    },
  ];
}

export function deputyCmds(): CardCmd[] {
  const d = playerDeputy();
  const cmds: CardCmd[] = [
    {
      act: 'deputy',
      icon: 'deputy',
      name: d.on ? '副官 开' : '副官 关',
      key: '',
      tip:
        d.level === 4
          ? '城建、英雄和军队全托管。超过半局不计成就和最佳成绩'
          : d.level === 3
            ? '蓝图优先，自动发展、布防、研究和募兵，波次中只修理'
            : d.level === 2
              ? '勤务之外，按蓝图顺序施工'
              : `城建副官（${d.on ? '开' : '关'}）：修理耐久低于 ${DEPUTY.repairBelow * 100}% 的建筑，` +
                `建筑倒下 ${DEPUTY.rebuildDelay} 秒后原地重建，人口将满时补造民居；只花保留线以上的钱，你下的命令优先`,
      run: toggleDeputy,
      on: d.on,
    },
    levelButton(),
    {
      act: 'deputyKeep',
      icon: 'keep',
      name: '保留线',
      key: '',
      tip: `副官动用金木时留下的底数：${keepText(d.keep)}（点击切换）`,
      run: nextKeep,
    },
  ];
  if (d.level >= 2) cmds.push(...planButtons());
  if (d.level >= 3) cmds.push(...cityButtons());
  if (controlOn()) cmds.push(delayButton());
  return cmds;
}
