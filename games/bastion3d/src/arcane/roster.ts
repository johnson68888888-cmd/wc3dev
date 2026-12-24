// Who of the court stands on the field.
import type { Mage } from './mage.ts';

export const MAGES: Mage[] = [];
export const mageBy = (who: number): Mage | undefined => MAGES.find((m) => m.who === who);
