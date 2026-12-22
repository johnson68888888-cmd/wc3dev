// Saved state of the colony. Entity references survive packed row swaps.

import type { BuildingKey } from '../data/buildings.ts';
import type { Discipline, Helper } from '../data/horde-industry.ts';
import type { FactoryKey } from '../data/horde-sites.ts';
import type { TechKey } from '../data/research.ts';
import type { BuildingId, ZombieId } from '../sim/ids.ts';
export type Product = Discipline | FactoryKey | Helper | TechKey;
export interface WorkOrder {
  site: BuildingId;
  product: Product;
  serial: number;
  start: number;
  end: number;
  retry: number;
}
interface Report {
  id: BuildingId;
  key: BuildingKey;
  x: number;
  z: number;
  time: number;
  fire: number;
  range: number;
  worth: number;
  wall: boolean;
  pierce: boolean;
}
export interface Route {
  id: ZombieId;
  goal: number;
  path: [number, number][];
  index: number;
}
export interface Retainer extends Route {
  job: Helper;
  home: BuildingId;
  loaded: boolean;
}
export interface Rampart {
  x: number;
  z: number;
  vertical: boolean;
  wing: number;
  foregate?: boolean;
  court?: { id: number; x: number; z: number; paid: number };
}
const fresh = () => {
  return {
    tech: [] as Discipline[],
    /** refinement levels finished on each track */
    refined: { weapon: 0, armor: 0, fort: 0 } as Record<TechKey, number>,
    jobs: [] as WorkOrder[],
    serial: 0,
    reports: [] as Report[],
    helpers: [] as Retainer[],
    remainder: [0, 0, 0],
    stores: 0,
    mines: [] as number[],
    builder: -1,
    route: 0,
    lock: 0,
    scores: [0, 0, 0, 0],
    nextRaid: 0,
    nextOffering: 0,
    nextGate: 0,
    line: null as Rampart | null,
    nextWall: 0,
    nextTraining: 0,
    breach: 0,
    objective: -1,
    guard: -1,
    detachments: {} as Record<number, Route>,
    nextScout: 0,
    assault: 0,
    dead: [0, 0, 0, 0],
    until: [0, 0, 0, 0],
    live: [0, 0, 0, 0],
    selected: '',
    order: '',
  };
};
export function newIndustry(): ReturnType<typeof fresh> {
  return fresh();
}
