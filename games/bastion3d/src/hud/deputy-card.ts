// The build deputy's buttons on the command center's card: switch, reserve and return delay.

import { controlOn, playerDeputy, returnSeconds } from '../ai/control-state.ts';
import { siteBlock } from '../ai/deputy-sites.ts';
import { footprint } from '../buildings/buildings.ts';
import { DEPUTY, DEPUTY_LEVELS, DEPUTY_STYLE, type DeputyStyle, PRIVATE_GOLD, RETURN_TIMES } from '../data/ai.ts';
import { BDEF } from '../data/buildings.ts';
import { command } from '../sim/commands.ts';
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
  const level = DEPUTY_LEVELS[d.level % DEPUTY_LEVELS.length];
  return {
    act: 'deputyLevel',
    icon: 'upgrade',
    name: d.level === 4 ? '全托管' : `L${d.level}`,
    key: '',
    tip: `${levels[d.level - 1]} · 点击切换至 ${levels[level - 1]}`,
    run: () => report(command({ t: 'deputy', level })),
  };
}

function planTip(): string {
  const plans = playerDeputy().plans;
  const p = plans[0];
  const hint = '左键绘制，拖动成排，右键移除。蓝图免费，副官按顺序施工';
  if (!p) return hint;
  const def = BDEF[p.key];
  const block = reasonText(siteBlock(def, footprint(def, p.x, p.z)));
  return `待建 ${plans.length} 项 · 首项${def.name}${block ? `（${block}）` : ''}。 ${hint}`;
}

function planButtons(): CardCmd[] {
  const d = playerDeputy();
  const accept = d.reviewing;
  return [
    {
      act: 'plan',
      icon: 'build',
      name: '绘制蓝图',
      key: '',
      tip: planTip(),
      run: () => {
        buildMenu.value = 'blueprint';
      },
    },
    {
      act: 'recommend',
      icon: 'tower',
      name: accept ? '确认施工' : '推荐防线',
      key: '',
      tip: accept ? '按蓝图顺序施工，开启副官后生效' : '先预览塔墙蓝图，绘制或移除后再确认',
      run: () => {
        const n = d.plans.length;
        const reason = command({ t: 'blueprint', op: accept ? 'accept' : 'recommend' });
        if (!reason && !accept) msg(d.plans.length === n ? '没有合适的防线' : '防线已标出，可编辑蓝图');
        report(reason);
      },
    },
  ];
}

function cityButtons(): CardCmd[] {
  const d = playerDeputy();
  const style = styles[(styles.indexOf(d.style) + 1) % styles.length];
  const reserve = PRIVATE_GOLD[((PRIVATE_GOLD as readonly number[]).indexOf(d.reserve) + 1) % PRIVATE_GOLD.length];
  return [
    {
      act: 'deputyStyle',
      icon: 'deputy',
      name: DEPUTY_STYLE[d.style].name,
      key: '',
      tip: `点击切换至${DEPUTY_STYLE[style].name}`,
      run: () => report(command({ t: 'deputy', style })),
    },
    {
      act: 'privateGold',
      icon: 'keep',
      name: `${d.reserve} 金`,
      key: '',
      tip: `英雄私房钱 · 与保留线取较高值，点击切换至 ${reserve} 金`,
      run: () => report(command({ t: 'deputy', reserve })),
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
  if (controlOn()) cmds.push(delayButton());
  if (d.level >= 2) cmds.push(...planButtons());
  if (d.level >= 3) cmds.push(...cityButtons());
  return cmds;
}
