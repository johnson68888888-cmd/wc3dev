// Top-bar resource strip: gold, wood, population, living zombies, kills, damaged buildings (click to focus camera).

import type { JSX } from 'preact';
import { BLD } from '../buildings/buildings.ts';
import { damagedBuildings } from '../buildings/repair.ts';
import { ECO_TICK } from '../data/game.ts';
import { STORAGE } from '../data/storage.ts';
import { t } from '../i18n/t.ts';
import { IN_COUNT, ledgerSpan, RS, RUN, recentFlow } from '../meta/run-stats.ts';
import { siteIncome } from '../scenario/sites.ts';
import { HUMAN } from '../sim/faction.ts';
import { G, wallet } from '../sim/game-state.ts';
import { fullness, spaceFor, stockLimit } from '../sim/storage.ts';
import { gridNow, WORKS } from '../sky/grid.ts';
import { popUsed } from '../units/units.ts';
import { ZS } from '../zombies/zombies.ts';
import { focusGame } from './actions.ts';
import { jumpDamaged, jumpGold, jumpPop, jumpThreat, jumpWood } from './cam-actions.ts';
import { resFlash } from './deny.ts';
import { Icon, type IconName } from './icons/icon.tsx';
import { breakdown, earnedLines, type IncomeSource, incomeLines } from './income.ts';
import { powerLines } from './mech-rows.ts';
import { tipHandlers, tipOf } from './tooltip.tsx';
import { WeatherBadge } from './weather-badge.tsx';

/** Tip lines of the gold / wood chip: income by building kind, total, last-minute actual. */
function incomeTip(res: 'gold' | 'wood'): string[] {
  const sources: IncomeSource[] = BLD.filter((b) => b.f === HUMAN && b.alive && b.done).map((b) => ({
    key: b.def.key,
    name: b.def.name,
    gold: b.st.ig ?? b.def.ig ?? 0,
    wood: (b.st.iw ?? b.def.iw ?? 0) + (b.def.key === 'saw' ? b.woodRate : 0),
  }));
  sources.push({ key: 'site', name: t`据点`, ...siteIncome() });
  const by = breakdown(sources, ECO_TICK);
  for (const row of by.rows) row[res] *= G.rules.incomeMul;
  by[res] = (G.income[HUMAN][res] * 60) / ECO_TICK;
  const at = res === 'gold' ? RS.goldBy : RS.woodBy;
  return [
    t`库存 ${Math.floor(wallet(HUMAN)[res])} / ${stockLimit(HUMAN, res)}`,
    spaceFor(HUMAN, res) ? t`建造物资仓库可提高上限` : t`仓储已满，暂停入库`,
    ...incomeLines(by, res, ledgerSpan(), recentFlow(res, 'in'), recentFlow(res, 'out')),
    ...earnedLines(res, RUN.subarray(at, at + IN_COUNT)),
  ];
}

interface ResProps {
  id?: string;
  icon: IconName;
  label: string;
  value: string | number;
  inc?: number;
  flash?: number;
  warn?: boolean;
  onClick?: () => void;
  lines?: () => readonly string[];
}

/** One resource chip on the strip; clickable chips jump camera on click. */
function Res(p: ResProps): JSX.Element {
  const cls = `res${p.flash ? ' res-short' : ''}${p.warn ? ' res-warn' : ''}${p.onClick ? ' res-btn' : ''}`;
  const tip = tipHandlers(tipOf(p.label, undefined, p.lines));
  const body = (
    <>
      <Icon name={p.icon} />
      <b class="num">{p.value}</b>
      {p.inc !== undefined && <small class="num">+{p.inc}</small>}
    </>
  );
  // a new key remounts the counter, which replays the blink
  if (p.onClick) {
    const click = (): void => {
      p.onClick?.();
      focusGame();
    };
    return (
      <button type="button" key={p.flash} class={cls} id={p.id} onClick={click} {...tip}>
        {body}
      </button>
    );
  }
  return (
    <div key={p.flash} class={cls} id={p.id} {...tip}>
      {body}
    </div>
  );
}

function damagedChip(): JSX.Element | null {
  const dmg = damagedBuildings().length;
  if (!dmg) return null;
  return (
    <Res
      id="c-damaged"
      icon="repair"
      label={t`受损建筑`}
      value={dmg}
      warn
      onClick={jumpDamaged}
      lines={() => [t`当前有 ${dmg} 处受损建筑 · 点击循环定位`]}
    />
  );
}

/** The power grid, once the player has a machine: red while something waits for current. */
function powerChip(): JSX.Element | null {
  if (!WORKS.length) return null;
  const { made, asked } = gridNow();
  return (
    <Res
      id="c-power"
      icon="power"
      label={t`耗电 / 发电`}
      value={`${asked}/${made}`}
      warn={asked > made}
      lines={powerLines}
    />
  );
}

export function Resources(): JSX.Element {
  const w = wallet(HUMAN);
  const inc = G.income[HUMAN];
  return (
    <div class="strip frame resbar">
      <Res
        id="c-gold"
        icon="gold"
        label={t`金币 · 每 ${ECO_TICK} 秒`}
        value={Math.floor(w.gold)}
        inc={Math.min(inc.gold, spaceFor(HUMAN, 'gold'))}
        warn={fullness(HUMAN, 'gold') >= STORAGE.full}
        flash={resFlash.gold}
        onClick={jumpGold}
        lines={() => [...incomeTip('gold'), t`点击循环定位产金建筑`]}
      />
      <Res
        id="c-wood"
        icon="wood"
        label={t`木材 · 每 ${ECO_TICK} 秒`}
        value={Math.floor(w.wood)}
        inc={Math.min(inc.wood, spaceFor(HUMAN, 'wood'))}
        warn={fullness(HUMAN, 'wood') >= STORAGE.full}
        flash={resFlash.wood}
        onClick={jumpWood}
        lines={() => [...incomeTip('wood'), t`点击循环定位伐木场 / 基地`]}
      />
      <Res
        id="c-pop"
        icon="pop"
        label={t`人口 / 上限`}
        value={`${popUsed(HUMAN)}/${G.popCap[HUMAN]}`}
        onClick={jumpPop}
        lines={() => [t`点击循环定位民居 / 兵营`]}
      />
      {powerChip()}
      <Res
        id="c-zombies"
        icon="zombie"
        label={t`存活僵尸`}
        value={ZS.live}
        onClick={jumpThreat}
        lines={() => [ZS.live ? t`点击定位离基地最近的威胁僵尸` : t`当前场上无存活僵尸`]}
      />
      <Res icon="kills" label={t`击杀`} value={G.kills} lines={() => [t`本局我方击杀的敌人总数`]} />
      {damagedChip()}
      <WeatherBadge />
    </div>
  );
}
