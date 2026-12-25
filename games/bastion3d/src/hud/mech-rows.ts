// What the HUD tells of the player's machines: the grid's account, a machine's rows and its statuses.
import { BLD, type Building } from '../buildings/buildings.ts';
import { BDEF, type BuildingDef } from '../data/buildings.ts';
import { MECH_KEYS, OVERLOAD, SHRINE_POWER, WARD } from '../data/sky-grid.ts';
import { t } from '../i18n/t.ts';
import { gridNow, WORKS, type Works, worksOf } from '../sky/grid.ts';
import { TOWERS } from '../sky/roster.ts';
import type { StatRow } from './sel-card.tsx';
import { spireRows } from './spire-rows.ts';
import type { Shown } from './status-row.tsx';

/** The grid's account by kind: what gives, what takes, who was cut off. */
export function powerLines(): string[] {
  const { made, asked, cut } = gridNow();
  const lines: string[] = [];
  let ours = 0;
  for (const key of MECH_KEYS) {
    const { name, mech }: BuildingDef = BDEF[key];
    const all = WORKS.filter((w) => BLD[w.id].def.key === key);
    if (!mech || !all.length) continue;
    const on = all.filter((w) => !w.off);
    if (mech.power > 0) ours += mech.power * all.length;
    const dark = on.filter((w) => !w.run).length;
    const sum = `${mech.power > 0 ? '+' : ''}${mech.power * on.length}`;
    lines.push(t`${name} ×${all.length}  ${sum}${dark ? t`（缺电 ${dark}）` : ''}`);
  }
  if (made > ours) lines.unshift(t`苍穹能源圣殿  +${SHRINE_POWER}`);
  lines.push(t`发电 ${made} · 耗电 ${asked}`);
  if (cut) lines.push(t`停机顺序：超载装置、维修站、电网、机械塔、护盾塔`);
  return lines;
}
const rushedTower = (b: Building): Works | undefined =>
  TOWERS.some((w) => w.own === b.id && w.supply === 'over')
    ? WORKS.filter((w) => w.rush > 0 && near(BLD[w.id], b)).sort((p, q) => q.rush - p.rush)[0]
    : undefined;
const near = (a: Building, b: Building): boolean => Math.hypot(a.x - b.x, a.z - b.z) <= OVERLOAD.r;

/** Its statuses: no current, switched off, driven past its pace. */
export function mechStatus(b: Building): Shown[] {
  const w = worksOf(b);
  if (!w) return [];
  if (w.off) return [{ k: 'switchedOff', left: -1, share: 1, n: 1 }];
  if (!w.run) return [{ k: 'unpowered', left: -1, share: 1, n: 1 }];
  const by = w.rush > 0 ? w : rushedTower(b);
  return by ? [{ k: 'overdrive', left: by.rush, share: by.rush / OVERLOAD.lasts, n: 1 }] : [];
}
/** Its rows in the panel: current, and what a shield still bears. */
export function mechRows(b: Building): StatRow[] {
  const { mech }: BuildingDef = b.def;
  if (!mech) return spireRows(b);
  const row: StatRow = {
    label: mech.power > 0 ? t`发电` : t`耗电`,
    value: String(Math.abs(mech.power)),
    tip: () => [t`全图共用一套电力，不用接线`],
  };
  const w = worksOf(b);
  if (!w || mech.id !== 'P06') return [row];
  const broken = w.gone > 0;
  const shield: StatRow = {
    label: t`护盾`,
    value: broken ? '0' : String(Math.ceil(w.left)),
    bad: broken,
    tip: () => [t`最多吸收 ${WARD.bears}`, t`打破后 ${WARD.down} 秒重启`],
  };
  return [row, shield];
}
