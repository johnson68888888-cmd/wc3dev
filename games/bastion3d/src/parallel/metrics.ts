// Diagnostics only. None of these times influence combat or the replay log.
import type { Picture } from './protocol.ts';

export class BattleStats {
  boot = 0;
  copy = 0;
  switchMs = 0;
  verify = 0;
  verifyMax = 0;
  queue = 0;
  rounds = 0;
  steps = 0;
  checkpoints = 0;
  checkpointStep = 0;
  checkpointHostMax = 0;
  checkpointDelayMax = 0;
  recoverySteps = 0;
  recoveryMs = 0;
  frames = 0;
  events = 0;
  prefetches = 0;
  errors = 0;
  peakBytes = 0;
  apply = 0;
  applyMax = 0;
  travel = 0;
  travelMax = 0;
  orders = 0;
  response = 0;
  responseMax = 0;
  reason = '';

  measure(delay: number, cost: number, m: Picture, click: number): void {
    this.frames++;
    this.steps += Number(m.step);
    this.events += m.frame.events;
    this.errors += m.errors.length;
    this.peakBytes = Math.max(this.peakBytes, m.frame.used);
    this.apply += cost;
    this.applyMax = Math.max(this.applyMax, cost);
    this.travel += delay;
    this.travelMax = Math.max(this.travelMax, delay);
    if (click) {
      const r = performance.now() - click;
      this.orders++;
      this.response += r;
      this.responseMax = Math.max(this.responseMax, r);
    }
  }
}
