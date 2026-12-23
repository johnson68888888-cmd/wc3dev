// The sunken court in the player's pay: what each of the six costs, who sells it and how many may serve at once.
// Their numbers are the wild guards' own (court-wild.ts).
import { COURT_KEY, COURT_STATS, type CourtId, EMPRESS } from './court-wild.ts';

/** The mercenary camp sells these while the temple is held. */
export const COURT_TROOPS = ['tide-priest', 'ray-hunter', 'scarlet-veil', 'reef-pincer'] as const;
/** The lords' altar raises these once the empress has fallen. */
export const COURT_PACT = ['drowned-guard', EMPRESS] as const;
/** How many of a kind may serve or train at once, where that is more than one of a lord's pact. */
export const UNIT_CAP: Partial<Record<string, number>> = { 'scarlet-veil': 2, 'reef-pincer': 2 };

const pay = (id: CourtId, gold: number, pop: number, bt: number, melee = false) => ({
  ...COURT_STATS[id],
  gold,
  wood: 0,
  pop,
  bt,
  melee,
  sight: id === 'QE' ? 20 : 16,
  tint: [1, 1, 1] as const,
  guest: { id, body: COURT_STATS[id].body },
});
export const COURT_UNITS = {
  [COURT_KEY.PB]: pay('PB', 150, 2, 10),
  [COURT_KEY.HB]: pay('HB', 160, 2, 10),
  [COURT_KEY.JA]: pay('JA', 240, 3, 14),
  [COURT_KEY.C2]: pay('C2', 260, 3, 14, true),
  [COURT_KEY.T1]: { ...pay('T1', 350, 4, 16, true), taunt: 6 },
  [COURT_KEY.QE]: pay('QE', 1000, 10, 28),
};
