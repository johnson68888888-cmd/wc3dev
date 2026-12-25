// What the panel of a tower of the court tells: whom a spring joins, what a barrier still bears, how full the high
// tower is.
import { WELLS, wellAt } from '../arcane/marks.ts';
import { spireOf } from '../arcane/spire-roll.ts';
import { SPIRES } from '../arcane/spires.ts';
import type { Building } from '../buildings/buildings.ts';
import { SENTENCE, SPIRE, SPIRE_DOME } from '../data/arcane-lab.ts';
import { t } from '../i18n/t.ts';
import type { StatRow } from './sel-card.tsx';

const joined = (x: number, z: number): number =>
  SPIRES.filter((o) => o.id !== 'T01' && Math.hypot(o.x - x, o.z - z) <= SPIRE.T01.range).length;
export function spireRows(b: Building): StatRow[] {
  const s = b.def.spire && spireOf(b);
  if (!s) return [];
  if (s.id === 'T01')
    return [{ label: t`接力`, value: t`${joined(s.x, s.z)} 座`, tip: () => [t`${SPIRE.T01.range} 米内的奥术塔`] }];
  const linked = WELLS.length > 0 && !!wellAt(s.f, s.x, s.z);
  const rows: StatRow[] = [
    {
      label: t`魔力源泉`,
      value: linked ? t`已连接` : t`未连接`,
      tip: () => [t`在 ${SPIRE.T01.range} 米内建一座魔力源泉即可接力`],
    },
  ];
  if (s.id === 'T06') {
    const left = s.dome ? Math.ceil(SPIRE_DOME.bears - s.dome.held) : 0;
    rows.push({ label: t`护盾`, value: String(left), bad: !left, tip: () => [t`打破后 ${SPIRE_DOME.back} 秒重启`] });
  }
  if (s.id === 'T07')
    rows.push({
      label: t`蓄能`,
      value: `${Math.floor(s.charge * 100)}%`,
      tip: () => [t`${SENTENCE.alone} 秒蓄满，每次接力加 ${100 / SENTENCE.needs}%`],
    });
  return rows;
}
