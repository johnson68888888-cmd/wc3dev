// Bounded FIFO for the battle channel. A second turn can only be an already due step
// without commands. The first completed buffer is reusable as soon as its columns have been read.
import { BATTLE_THREAD } from '../data/settings.ts';
import type { Cmd } from '../sim/commands.ts';
import { SIM_HZ } from '../sim/sim.ts';
import type { Picture, Turn } from './protocol.ts';

// Only the display reads the clock. The worker receives an ordered request tied to an
// actual simulation step. Round trips intentionally overestimate cost with two turns in flight.
export class CheckpointCadence {
  private steps = 0;
  cost = 0;
  request(): boolean {
    this.steps++;
    const periodic = this.steps >= BATTLE_THREAD.checkpointSeconds * SIM_HZ;
    const busy = this.steps >= BATTLE_THREAD.checkpointMinSteps && this.cost >= BATTLE_THREAD.checkpointWorkMs;
    if (!periodic && !busy) return false;
    this.steps = this.cost = 0;
    return true;
  }
}

export class BattleTraffic {
  private readonly cadence = new CheckpointCadence();
  lastPicture = 0;
  private front?: number;
  private next?: number;
  private readonly pool: ArrayBuffer[] = [];
  steps = 0;
  get busy(): boolean {
    return this.front !== undefined;
  }

  send(port: Worker, step: boolean, commands: Cmd[]): void {
    const now = performance.now();
    if (this.busy && (this.next !== undefined || !this.steps || !step || commands.length))
      throw Error('Unexpected extra turn');
    const reuse = this.busy || this.pool.length === 2 ? this.pool.shift() : undefined;
    if (this.busy) this.next = now;
    else this.front = now;
    this.steps += Number(step);
    const turn: Turn = { type: 'turn', step, commands, reuse };
    if (step && this.cadence.request()) turn.checkpoint = true;
    port.postMessage(turn, reuse ? [reuse] : []);
  }

  /** Check the order before changing the visible state. A queued step after a terminal result is an empty reply. */
  arrive(m: Picture, now: number, settled: number, finished: boolean): number {
    const step = this.steps > 0 && !finished;
    if (this.front === undefined || m.step !== step || m.frame.world.step !== settled + Number(step))
      throw Error('Stale picture');
    const delay = now - this.front;
    this.lastPicture = now;
    if (step) this.cadence.cost += delay;
    this.front = this.next;
    this.next = undefined;
    if (this.steps) this.steps--;
    this.pool.push(m.frame.bytes);
    return delay;
  }

  close(): void {
    this.pool.length = this.steps = 0;
    this.front = this.next = undefined;
  }
}
