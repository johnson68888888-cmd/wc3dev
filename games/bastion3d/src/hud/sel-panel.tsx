// Selection panel: the selected building (stats, training, repair, upgrade, demolish), soldiers, or the idle help.
import type { ButtonHTMLAttributes, ComponentChildren, JSX } from 'preact';
import type { Building } from '../buildings.ts';
import { input } from '../camera.ts';
import { costText } from '../cost-text.ts';
import { ECO_TICK } from '../data/game.ts';
import { TRAIN_ORDER, UDEF, type UnitDef } from '../data/units.ts';
import { G } from '../game-state.ts';
import { damagedBuildings, repairQuote, repairTargets } from '../repair.ts';
import { sel } from '../selection.ts';
import type { Soldier } from '../units.ts';
import { maxLevel, statLine, upgradeInfo } from '../upgrade.ts';
import {
  demolishSelected,
  focusGame,
  repairSelected,
  selectAllSoldiers,
  selectKind,
  trainSelected,
  upgradeSelected,
} from './actions.ts';
import { buildingInfo, unitInfo } from './describe.ts';
import { GroupBar } from './group-bar.tsx';
import { buildHelp, hotkey, trainKey } from './hotkeys.ts';
import { tick } from './state.ts';

const short = (c: { gold: number; wood: number }): boolean => G.gold < c.gold || G.wood < c.wood;

type ActProps = {
  act: string;
  onClick: () => void;
  children: ComponentChildren;
} & ButtonHTMLAttributes<HTMLButtonElement>;
function Act({ act, onClick, children, ...rest }: ActProps): JSX.Element {
  const run = (): void => {
    onClick();
    focusGame();
  };
  return (
    <button type="button" data-act={act} onClick={run} {...rest}>
      {children}
    </button>
  );
}

/** Health fractions above which a coloured bar is high (green) or mid (amber); below both it is low (red). */
const HP_COLOR = { high: 0.5, mid: 0.25 } as const;

function hpColor(f: number): string {
  return f > HP_COLOR.high ? 'var(--hp-high)' : f > HP_COLOR.mid ? 'var(--hp-mid)' : 'var(--hp-low)';
}
function HpBar({ f, colored }: { f: number; colored: boolean }): JSX.Element {
  const background = colored ? hpColor(f) : undefined;
  return (
    <div class="hp">
      <i style={{ width: `${(f * 100).toFixed(0)}%`, background }} />
    </div>
  );
}

function buildingText(b: Building): string {
  const d = b.def;
  if (!b.done) return `建造中 ${Math.floor(b.prog * 100)}%`;
  let text = buildingInfo(d);
  if (b.st.range) text = `${statLine(b.st)}。`;
  else if (d.key === 'saw') text = `范围内树木 ${b.trees.length} 棵 → 每 ${ECO_TICK} 秒 +${b.woodRate} 木`;
  else if (d.key === 'barracks')
    text = b.queue.length
      ? `训练中：${b.queue.map((q) => UDEF[q].name).join('、')}（${Math.floor(b.qt)}/${UDEF[b.queue[0]].bt} 秒）`
      : '右键地面设置集结点';
  return b.rep > 0 ? `修理中… ${text}` : text;
}

function BuildingActs({ b }: { b: Building }): JSX.Element {
  const d = b.def;
  const repair = b.done ? repairTargets(b) : [];
  const q = repairQuote(repair);
  const up = upgradeInfo(b);
  const train = d.key === 'barracks' && b.done ? TRAIN_ORDER : [];
  return (
    <div class="acts">
      {train.map((k) => (
        <Act key={k} act="train" data-train={k} disabled={short(UDEF[k])} onClick={() => trainSelected(k)}>
          {UDEF[k].name}
          <span class="hk">（{trainKey(k)}）</span>
          {costText(UDEF[k])}
        </Act>
      ))}
      {repair.length > 0 && (
        <Act
          act="repair"
          title={d.wall ? `修理相连的 ${q.n} 段墙` : '修复到满血'}
          class={short(q) ? 'short' : undefined}
          onClick={repairSelected}
        >
          修理{d.wall && q.n > 1 ? ` ${q.n} 段` : ''}
          <span class="hk">（{hotkey('repair')}）</span>
          {costText(q)}
        </Act>
      )}
      {up && (
        <Act act="upgrade" title={up.tip} disabled={short(up)} onClick={upgradeSelected}>
          {up.label}
          <span class="hk">（{hotkey('upgrade')}）</span>
          {costText(up)}
          {up.run ? '/段' : ''}
        </Act>
      )}
      {d.key !== 'cc' && (
        <Act act="demolish" onClick={demolishSelected}>
          拆除<span class="hk">（{hotkey('demolish')}）</span>
        </Act>
      )}
    </div>
  );
}

function BuildingPanel({ b }: { b: Building }): JSX.Element {
  const d = b.def;
  const top = maxLevel(d.key);
  return (
    <>
      <h3>
        {d.name}
        {top > 1 && (
          <small class="lv">
            {b.lv} / {top} 级
          </small>
        )}
      </h3>
      <div class="sub num">
        {Math.ceil(b.hp)} / {b.mhp}
      </div>
      <HpBar f={b.hp / b.mhp} colored />
      <div class="sub">{buildingText(b)}</div>
      <BuildingActs b={b} />
    </>
  );
}

function UnitsPanel({ units }: { units: readonly Soldier[] }): JSX.Element {
  const count = new Map<UnitDef, number>();
  let hp = 0;
  let mhp = 0;
  for (const s of units) {
    count.set(s.def, (count.get(s.def) ?? 0) + 1);
    hp += s.hp;
    mhp += s.def.hp;
  }
  const one = units.length === 1 ? units[0] : null;
  const how = input.pointer.touch ? '长按地面' : '右键地面';
  return (
    <>
      <h3>
        {count.size === 1 ? `${units[0].def.name}${one ? '' : ` ×${units.length}`}` : `已选 ${units.length} 名士兵`}
      </h3>
      <HpBar f={hp / mhp} colored={false} />
      <div class="sub">{one ? unitInfo(one.def) : `${how}：攻击移动（遇到僵尸停下射击）`}</div>
      {count.size > 1 && (
        <div class="acts">
          {[...count].map(([d, n]) => (
            <Act key={d.key} act="kind" title={`只选${d.name}`} onClick={() => selectKind(d)}>
              {d.name} ×{n}
            </Act>
          ))}
        </div>
      )}
    </>
  );
}

function IdlePanel(): JSX.Element {
  const touch = input.pointer.touch;
  const q = repairQuote(damagedBuildings());
  return (
    <>
      <h3>尸潮孤城</h3>
      <div class="sub">
        {touch
          ? '点选单位或建筑，单指拖动平移，双指缩放 / 旋转，长按地面下令。'
          : `左键选择单位或建筑，拖动框选士兵，右键下令。${buildHelp}。`}
      </div>
      <div class="acts">
        {touch && (
          <Act act="allsol" onClick={selectAllSoldiers}>
            选中全部士兵
          </Act>
        )}
        {q.n > 0 && (
          <Act act="repairall" class={short(q) ? 'short' : undefined} onClick={repairSelected}>
            全部修理 {q.n} 处<span class="hk">（{hotkey('repair')}）</span>
            {costText(q)}
          </Act>
        )}
      </div>
    </>
  );
}

export function SelPanel(): JSX.Element {
  tick.value;
  const units = [...sel.units].filter((s) => s.alive);
  const b = sel.b?.alive ? sel.b : null;
  return (
    <div id="sel">
      <GroupBar />
      {b ? <BuildingPanel b={b} /> : units.length ? <UnitsPanel units={units} /> : <IdlePanel />}
    </div>
  );
}
