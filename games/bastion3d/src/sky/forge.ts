// The forge on its lab page: the war's step and the working yard's, and an empty field for the next round.
import { clearRoster } from './roster.ts';
import { warStep } from './step.ts';
import { clearWar } from './war.ts';
import { clearYard, yardStep } from './yard.ts';

export function stepForge(dt: number): void {
  warStep(dt);
  yardStep(dt);
}
export function clearForge(): void {
  clearRoster();
  clearWar();
  clearYard();
}
