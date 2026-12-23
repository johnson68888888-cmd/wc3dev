// The forge's step: one clock for the towers, everything in flight and every wound that is still to come.
import { dismiss, stepFighters } from './decoy.ts';
import { flyAll } from './flight.ts';
import type { Tower } from './tower.ts';
import { dropBlasts, dropLate, lateBlasts, lateWounds } from './tower-acts.ts';
import { clearWar, forget, runLate, WAR } from './war.ts';
import { clearYard, yardStep } from './yard.ts';

/** The towers that are in the fight. */
export const TOWERS: Tower[] = [];

export function stepForge(dt: number): void {
  WAR.time += dt;
  for (const w of TOWERS) w.step(dt);
  stepFighters(dt);
  yardStep(dt);
  flyAll(dt);
  runLate();
  lateWounds();
  lateBlasts();
  forget();
}
export function clearForge(): void {
  TOWERS.length = 0;
  clearWar();
  dismiss();
  clearYard();
  dropLate();
  dropBlasts();
}
