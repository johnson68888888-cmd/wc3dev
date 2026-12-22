// Contact paths sampled from the shipped rigs. X points forward, Z to the attacker's left.
import tracks from './legion-tracks.json' with { type: 'json' };
export interface Strike {
  kind: string;
  time: number;
  x: number;
  z: number;
  r: number;
  amount: number;
  once?: number;
  inner?: number;
  stop?: number;
  head?: number;
  push?: number;
  pull?: number;
  draw?: number;
  radial?: number;
  stack?: number;
  lift?: number;
}
export interface Technique {
  key: string;
  index: number;
  duration: number;
  skill: { name: string; amount: number; cd?: number; text?: string };
  events: Strike[];
}
export interface HostType {
  id: string;
  name: string;
  site: string;
  title: string;
  height: number;
  stride: number;
  range: number;
  speed: number;
  hp: number;
  boss: boolean;
  passive?: { name: string; text: string };
  moves: Technique[];
}
export const HOST: readonly HostType[] = tracks;
export const hostType = (slot: number): HostType | undefined => HOST[slot - 1];
export const HOST_WAVES = [11, 12, 5, 6, 7, 8, 9, 10, 13, 14, 15, 16];
export const HOST_BOSSES = [4, 2, 3, 1];
export const HOST_WEAPONS: Record<string, string> = { F02: 'W03', U05: 'W01', E02: 'W02' };
export interface HostState {
  move: number;
  ready: number[];
  reach: number;
  hits: number[];
  count: number;
  marks: Record<number, { until: number; count: number; tick: number }>;
  after: { x: number; z: number; time: number }[];
}

// Combat and HUD apply the same scaling before armour and wave bonuses.
export const hostDamage = (difficulty: number, siege = false): number =>
  Math.min(1, difficulty * 0.42) * (siege ? 0.45 : 1);
export function strikeDistance(unit: HostType, e: Strike, reach: number): number {
  if (unit.id === 'F04') return (e.x * reach) / unit.range;
  return unit.boss ? e.x : reach;
}
