// The arcane court in the player's pay: what each of them costs and who sells it. Their numbers are the wild guards'
// own (arcane-wild.ts); only the lords' altar limits how many may serve.
import type { MageId } from './arcane.ts';
import { ARCANE_STATS, guardOfMage, ARCANE_KEY as KEY } from './arcane-wild.ts';

/** The mercenary camp sells these while the college is held. */
export const ARCANE_TROOPS = [
  KEY['arc-U01'],
  KEY['arc-U02'],
  KEY['arc-U03'],
  KEY['arc-U04'],
  KEY['arc-U05'],
  KEY['arc-U06'],
] as const;
/** The lords' altar raises these once the master's last form has fallen. */
export const ARCANE_PACT = [
  KEY['arc-E01S'],
  KEY['arc-E02R'],
  KEY['arc-E03R'],
  KEY['arc-E04R'],
  KEY['arc-E05R'],
  KEY['arc-F1'],
] as const;
const FORMS: readonly string[] = [KEY['arc-S03A'], KEY['arc-S07']];
/** The name a unit was hired under: whatever form she is in, there is one master. */
export const courtHire = (key: string): string => (FORMS.includes(key) ? KEY['arc-F1'] : key);

const pay = (id: MageId, gold: number, pop: number, bt: number) => {
  const guard = guardOfMage(id);
  return {
    ...ARCANE_STATS[guard],
    gold,
    wood: 0,
    pop,
    bt,
    melee: id === 'U05' || id === 'E03R',
    sight: gold > 2000 ? 22 : 16,
    tint: [1, 1, 1] as const,
    guest: { id: guard, body: ARCANE_STATS[guard].body },
  };
};
export const ARCANE_UNITS = {
  [KEY['arc-U01']]: pay('U01', 180, 2, 10),
  [KEY['arc-U02']]: pay('U02', 180, 2, 10),
  [KEY['arc-U03']]: pay('U03', 170, 2, 10),
  [KEY['arc-U04']]: pay('U04', 190, 2, 11),
  [KEY['arc-U05']]: pay('U05', 260, 3, 13),
  [KEY['arc-U06']]: pay('U06', 170, 2, 12),
  [KEY['arc-E01S']]: pay('E01S', 560, 6, 22),
  [KEY['arc-E02R']]: pay('E02R', 540, 6, 22),
  [KEY['arc-E03R']]: pay('E03R', 700, 7, 26),
  [KEY['arc-E04R']]: pay('E04R', 560, 6, 22),
  [KEY['arc-E05R']]: pay('E05R', 600, 6, 24),
  [KEY['arc-F1']]: pay('F1', 2800, 20, 45),
  // never sold: what the master turns into
  [KEY['arc-S03A']]: pay('S03A', 2800, 20, 45),
  [KEY['arc-S07']]: pay('S07', 2800, 20, 45),
};
