// The display owns the clock. It can accrue several 20 Hz steps during one frame at 5x.
// At normal speed keep the channel clear for input unless two more steps are already due.
import type { StepLoop } from '@wc3dev/core';
import { MAX_FRAME_STEPS } from '../data/settings.ts';

export class BattleClock {
  private pending = 0;
  private speed = 1;
  private lag = 0;
  private last = 0;
  private shown = 0;
  private readonly add = () => {
    this.pending = Math.min(MAX_FRAME_STEPS, this.pending + 1);
  };
  get due(): boolean {
    return this.pending > 0;
  }
  get more(): boolean {
    return this.pending > (this.speed > 1 ? 1 : 2) && this.speed >= 1;
  }
  advance(loop: StepLoop, seconds: number, speed: number, issued: number): void {
    this.speed = speed;
    loop.advance(seconds, this.add);
    if (!speed) this.pause(issued);
  }
  pause(issued: number): void {
    this.speed = 0;
    this.pending = issued;
  }
  committed(roundTrip: number, dt: number): void {
    if (this.pending) this.pending--;
    this.shown++;
    // Keep a small cushion proportional to observed response time. No prediction of
    // combat outcomes, no rewind if a packet is several milliseconds late.
    const offset = Math.min(0.98, ((roundTrip + 4) * this.speed) / (1000 * dt));
    this.lag += (offset - this.lag) * (offset > this.lag ? 0.32 : 0.04);
  }
  alpha(fraction: number): number {
    // Dropped catch-up ticks must not move the interpolation origin. Only received steps advance it.
    const target = this.shown + this.pending + fraction - this.lag;
    this.last = Math.max(this.last, Math.min(this.shown + 1, target));
    return Math.max(0, this.last - this.shown);
  }
}
