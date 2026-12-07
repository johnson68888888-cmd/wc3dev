// Selection panel for soldiers (one: stats; many: a unit grid; then the command card) and for a looked-at zombie.
import type { JSX } from 'preact';
import type { UnitDef } from '../data/units.ts';
import { ZT } from '../data/zombies.ts';
import { sel, selZombieRow, type ZombieRef } from '../selection.ts';
import type { Soldier } from '../units.ts';
import { Z, ZSTATE } from '../zombies.ts';
import { selectKind, selectUnit } from './actions.ts';
import { CommandCard } from './command-card.tsx';
import { soldierRows, zombieRows } from './describe.ts';
import { Act, HpBar, hpColor, StatRows } from './parts.tsx';

function HpLine({ hp, mhp, colored }: { hp: number; mhp: number; colored: boolean }): JSX.Element {
  return (
    <>
      <div class="sub num">
        {Math.ceil(hp)} / {mhp}
      </div>
      <HpBar f={hp / mhp} colored={colored} />
    </>
  );
}

function SoldierPanel({ s }: { s: Soldier }): JSX.Element {
  return (
    <>
      <h3>{s.def.name}</h3>
      <HpLine hp={s.hp} mhp={s.def.hp} colored />
      <StatRows rows={soldierRows(s.def, s.kills, s.order.kind)} />
    </>
  );
}

/** One cell per soldier: click keeps only it, Shift-click drops it from the selection. */
function UnitGrid({ units }: { units: readonly Soldier[] }): JSX.Element {
  return (
    <div class="ugrid">
      {units.map((s) => (
        <Act
          key={s.id}
          act="unit"
          class="u"
          title={`${s.def.name}（Shift 点击：移出选择）`}
          onClick={(e) => selectUnit(s, e.shiftKey)}
        >
          {s.def.name[0]}
          <i style={{ width: `${((s.hp / s.def.hp) * 100).toFixed(0)}%`, background: hpColor(s.hp / s.def.hp) }} />
        </Act>
      ))}
    </div>
  );
}

function GroupPanel({ units }: { units: readonly Soldier[] }): JSX.Element {
  const count = new Map<UnitDef, number>();
  for (const s of units) count.set(s.def, (count.get(s.def) ?? 0) + 1);
  const title = count.size === 1 ? `${units[0].def.name} ×${units.length}` : `已选 ${units.length} 名士兵`;
  return (
    <>
      <h3>{title}</h3>
      <UnitGrid units={units} />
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

export function UnitsPanel({ units }: { units: readonly Soldier[] }): JSX.Element {
  return (
    <>
      {units.length === 1 ? <SoldierPanel s={units[0]} /> : <GroupPanel units={units} />}
      <CommandCard />
    </>
  );
}

/** A selected zombie: looked at only, it takes no orders. */
function ZombiePanel({ r }: { r: ZombieRef }): JSX.Element | null {
  const i = selZombieRow(r);
  if (i < 0) return null;
  const t = ZT[Z.type[i]];
  return (
    <>
      <h3 class="foe">{t.name}</h3>
      <HpLine hp={Z.hp[i]} mhp={Z.mhp[i]} colored />
      <StatRows rows={zombieRows(t, Z.state[i] === ZSTATE.dormant)} />
    </>
  );
}

/** The selected zombie's panel, or null when none is selected (or it just died). */
export function selectedZombie(): JSX.Element | null {
  return sel.z && selZombieRow(sel.z) >= 0 ? <ZombiePanel r={sel.z} /> : null;
}
