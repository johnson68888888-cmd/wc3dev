// Zombies lifted off their feet: whoever lifts them says how high each stands above the ground; nobody does, as a rule.
export const ALOFT: { of?: (id: number) => number } = {};
/** Height of zombie `id` above the ground it would stand on (m). */
export const aloft = (id: number): number => ALOFT.of?.(id) ?? 0;
