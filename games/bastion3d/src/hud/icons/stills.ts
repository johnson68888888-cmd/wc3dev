// Icon atlases cut from the reference paintings by tools/still-atlas.mjs, in its order: the forge's works and machines,
// those who rise for the pale widow and the horde's helpers, the arcane court, and the horde's own buildings.

import colonyHd from '../../assets/icons/2x/colony.webp';
import machinesHd from '../../assets/icons/2x/machines.webp';
import magesHd from '../../assets/icons/2x/mages.webp';
import mechHd from '../../assets/icons/2x/mech.webp';
import retinueHd from '../../assets/icons/2x/retinue.webp';
import spiresHd from '../../assets/icons/2x/spires.webp';
import colony from '../../assets/icons/colony.webp';
import machines from '../../assets/icons/machines.webp';
import mages from '../../assets/icons/mages.webp';
import mech from '../../assets/icons/mech.webp';
import retinue from '../../assets/icons/retinue.webp';
import spires from '../../assets/icons/spires.webp';
import { SPIRE_KEYS } from '../../data/arcane-spires.ts';
import { ARCANE_KEY, type ArcaneGuard } from '../../data/arcane-wild.ts';
import { MECH_KEYS, MECH_TABLE } from '../../data/sky-grid.ts';
import { SKY_KEY } from '../../data/sky-wild.ts';

const WORKS = 'P01 P02 P03 P04 P05 P06 T01 T02 T03 T07 T04 T05 T06 T08 T09 T10'.split(' ');
const MACHINES = ['U01', 'U02', 'U03', 'U04', 'U05', 'U06', 'U07', 'U08', 'J2', 'J3'] as const;
const COURT = 'U01 U02 U03 U04 U05 U06 E01S E02R E03R E04R E05R F1 S03A S07'.split(' ');
const COLONY =
  'S01 S03 S05 B01 B02 B03 B04 B05 B06 E01 E03 E05 F01 F03 F05 F07 ' +
  'R01 R02 R03 R04 R05 R06 T01 T02 T03 T04 T05 D01 D02 D03 D04 D05';

/** Both sizes of a sheet, its columns and rows, and what each tile shows. */
export const STILLS: readonly (readonly [readonly [string, string], number, number, readonly string[]])[] = [
  [[mech, mechHd], 4, 4, WORKS.map((id) => MECH_KEYS.find((k) => MECH_TABLE[k].mech.id === id) ?? '')],
  [[machines, machinesHd], 5, 2, MACHINES.map((id) => SKY_KEY[id])],
  [
    [retinue, retinueHd],
    4,
    2,
    ['blood-guard', 'blood-warlock', 'blood-headsman', 'blood-coffin', 'H01', 'H02', 'H03', 'H04'],
  ],
  [[mages, magesHd], 5, 3, COURT.map((id) => ARCANE_KEY[`arc-${id}` as ArcaneGuard])],
  [[spires, spiresHd], 4, 2, SPIRE_KEYS],
  [[colony, colonyHd], 8, 4, COLONY.split(' ')],
];
