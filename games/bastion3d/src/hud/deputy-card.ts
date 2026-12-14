// The build deputy's buttons on the command center's card: switch it on or off, step through the reserve it keeps.

import { playerDeputy } from '../ai/deputy-cmd.ts';
import { DEPUTY } from '../data/ai.ts';
import { command } from '../sim/commands.ts';
import { report } from './actions.ts';
import type { CardCmd } from './card-cmd.ts';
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

export function deputyCmds(): CardCmd[] {
  const d = playerDeputy();
  return [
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
}
