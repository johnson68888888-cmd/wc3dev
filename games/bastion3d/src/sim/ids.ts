// Entity id kinds: building ids index BLD, soldier, zombie and ground item ids are issued once and never reused.
import type { Id } from '@wc3dev/core';

export type BuildingId = Id<'building'>;
export type SoldierId = Id<'soldier'>;
export type ZombieId = Id<'zombie'>;
export type DropId = Id<'drop'>;
