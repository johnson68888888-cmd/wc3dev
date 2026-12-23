// The forge's step: one clock for the towers, the fighters, everything in flight and every blow that is still to come.
import { addHouse } from '../units/guest.ts';
import { runLate } from './deeds.ts';
import { flyAll } from './flight.ts';
import { settleLifts } from './lifted.ts';
import { FIGHTERS, TOWERS } from './roster.ts';
import { forget, WAR } from './war.ts';

export function warStep(dt: number): void {
  WAR.time += dt;
  for (let k = 0; k < TOWERS.length; k++) TOWERS[k].step(dt);
  for (let k = 0; k < FIGHTERS.length; k++) FIGHTERS[k].step(dt);
  flyAll(dt);
  runLate();
  settleLifts();
  forget();
}
addHouse({ after: warStep });
