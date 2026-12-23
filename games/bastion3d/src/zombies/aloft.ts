// Bodies lifted off their feet: whoever lifts them says how high each stands above the ground; nobody does, as a rule.
export const ALOFT: { of?: (key: number) => number } = {};
/** Height above the ground `key` would stand on (m): a zombie by its id, a soldier by his below 0 (units/foes.ts). */
export const aloft = (key: number): number => ALOFT.of?.(key) ?? 0;
