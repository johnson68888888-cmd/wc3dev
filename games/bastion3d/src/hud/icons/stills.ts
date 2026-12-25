// Icon atlases cut from the reference paintings by tools/still-atlas.mjs, in its order: the forge's works and machines,
// those who rise for the pale widow and the horde's helpers, and the horde's own buildings.
import colonyHd from '../../assets/icons/2x/colony.webp';
import machinesHd from '../../assets/icons/2x/machines.webp';
import mechHd from '../../assets/icons/2x/mech.webp';
import retinueHd from '../../assets/icons/2x/retinue.webp';
import colony from '../../assets/icons/colony.webp';
import machines from '../../assets/icons/machines.webp';
import mech from '../../assets/icons/mech.webp';
import retinue from '../../assets/icons/retinue.webp';
import { MECH_KEYS, MECH_TABLE } from '../../data/sky-grid.ts';
import { SKY_KEY } from '../../data/sky-wild.ts';

const WORKS = 'P01 P02 P03 P04 P05 P06 T01 T02 T03 T07 T04 T05 T06 T08 T09 T10'.split(' ');
const MACHINES = ['U01', 'U02', 'U03', 'U04', 'U05', 'U06', 'U07', 'U08', 'J2', 'J3'] as const;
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
  [[colony, colonyHd], 8, 4, COLONY.split(' ')],
];
