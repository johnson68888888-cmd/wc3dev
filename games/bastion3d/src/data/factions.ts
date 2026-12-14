// Factions of a game and how each pair stands (design/faction-ai.md 4.7): rules ask the relation, never an id.

/** Faction ids: index into G.factions and the relation table. */
export const FACTION = { player: 0, horde: 1, neutral: 2 } as const;
export type FactionId = (typeof FACTION)[keyof typeof FACTION];
export const FACTION_COUNT = 3;

export const RELATION = { ally: 0, enemy: 1, neutral: 2 } as const;
export type Relation = (typeof RELATION)[keyof typeof RELATION];

const { ally: A, enemy: E, neutral: N } = RELATION;
/** Row: one faction, column: the other; symmetric, fixed for a game (a map or world rule may swap the table). */
export const RELATIONS: readonly (readonly Relation[])[] = [
  [A, E, N],
  [E, A, N],
  [N, N, A],
];
