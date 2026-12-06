// Entity id kinds: building ids index BLD, soldier and zombie ids are issued once and never reused.
import type { Id } from '@wc3dev/core';

export type BuildingId = Id<'building'>;
export type SoldierId = Id<'soldier'>;
export type ZombieId = Id<'zombie'>;
