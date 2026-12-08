// Soul stones: kinds and their bonuses, where they come from, sockets on gear. Balance changes go here.

/** A soul stone: its name and the bonus it gives while socketed in carried gear (like an item's; rate multiplies
 *  seconds per shot). Kinds do not stack: two fire stones give one fire bonus. */
export interface StoneDef {
  name: string;
  hp?: number;
  dmg?: number;
  armor?: number;
  rate?: number;
  crit?: number;
}
const STONE_TABLE = {
  fire: { name: '火魂石', dmg: 6 },
  life: { name: '生魂石', hp: 150 },
  iron: { name: '铁魂石', armor: 3 },
  swift: { name: '迅魂石', rate: 0.92 },
  hawk: { name: '鹰魂石', crit: 0.05 },
} as const satisfies Record<string, StoneDef>;
export type StoneKey = keyof typeof STONE_TABLE;
export const STONE: Readonly<Record<StoneKey, StoneDef>> = STONE_TABLE;
export const STONE_KEYS = Object.keys(STONE_TABLE) as StoneKey[];

export const STONES = {
  /** odds that a kill of these sources also yields a random stone (straight into the forge's stock) */
  drop: { chief: 0.25, midBoss: 0.5, king: 1 },
  /** this many soul stone shards (salvaged purple gear) fuse into one random stone */
  fuse: 3,
  /** orange gear always has a socket; purple gear (set pieces too) has one with these odds */
  purpleSocket: 0.3,
} as const;
