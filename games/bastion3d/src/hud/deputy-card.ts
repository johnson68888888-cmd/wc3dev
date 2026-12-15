// The build deputy's buttons on the command center's card: switch, reserve and return delay.

import { controlOn, playerDeputy, returnSeconds } from '../ai/control-state.ts';
import { DEPUTY, RETURN_TIMES } from '../data/ai.ts';
import { command } from '../sim/commands.ts';
import { report } from './actions.ts';
import type { CardCmd } from './card-cmd.ts';
import { returnHint } from './control-ui.tsx';
import { msg } from './state.ts';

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
    tip: `自动交还（点击切换） · 建筑${returnHint(returnSeconds('building'))} · 英雄${returnHint(returnSeconds('hero'))}`,
    run: nextDelay,
  };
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
        `城建副官（${d.on ? '开' : '关'}）：修理耐久低于 ${DEPUTY.repairBelow * 100}% 的建筑，` +
        `建筑倒下 ${DEPUTY.rebuildDelay} 秒后原地重建，人口将满时补造民居；只花保留线以上的钱，你下的命令优先`,
      run: toggleDeputy,
      on: d.on,
    },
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
  return cmds;
}
