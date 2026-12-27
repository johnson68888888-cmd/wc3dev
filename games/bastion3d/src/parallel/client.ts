// Host end of the battle channel. Do not send catch-up work ahead of input or saved games.
import { currentLang, type StepLoop } from '@wc3dev/core';
import { BATTLE_THREAD } from '../data/settings.ts';
import type { ReplayFile } from '../save/replay-play.ts';
import type { Save } from '../save/save.ts';
import { stateSlices } from '../save/state-hash.ts';
import { CMD, type Cmd, routeInput } from '../sim/commands.ts';
import { DEV, G } from '../sim/game-state.ts';
import { SIM_HZ } from '../sim/sim.ts';
import { followLog } from './authority.ts';
import BattleWorker from './battle-worker.ts?worker&inline';
import { captureCheckpoint, resumeCheckpoint } from './checkpoint.ts';
import { BattleClock } from './clock.ts';
import { BattleFiles } from './files.ts';
import { receiveFrame } from './frame.ts';
import { BattleStats } from './metrics.ts';
import type { Accepted, BattleReply, BattleRequest, CheckpointHeader, Picture, RecoveryPoint } from './protocol.ts';
import { BattleTraffic } from './traffic.ts';

type Click = { cmd: Cmd; done?: () => void; time: number };
type Phase = 'starting' | 'switching' | 'running' | 'failed' | 'closed';
export interface BattleHooks {
  local: (dt: number) => void;
  present: (seconds: number) => void;
  refuse: (reason: string) => void;
  changed: () => void;
  recovered: () => void;
  paused?: () => boolean;
}

export class BattleClient {
  private readonly port: Worker;
  private base?: () => RecoveryPoint;
  private header?: CheckpointHeader;
  private headerMs = 0;
  private boundary = 0;
  private readonly hooks: BattleHooks;
  private readonly files = new BattleFiles();
  private readonly clock = new BattleClock();
  private readonly started = performance.now();
  private readonly traffic = new BattleTraffic();
  private readonly commands: Click[] = [];
  private sent: Click[] = [];
  private receiving = false;
  private hash?: string;
  private readonly parts = stateSlices();
  private immediate = false;
  private previousTick = this.started;
  private waitMs = 0;
  private settled = 0;
  private delivered = 0;
  private readonly spec = G.map;
  spent = 0;
  phase: Phase = 'starting';
  readonly stats = new BattleStats();

  constructor(hooks: BattleHooks, port: Worker = new BattleWorker()) {
    this.hooks = hooks;
    this.port = port;
    this.port.onmessage = (e: MessageEvent<BattleReply>) => this.accept(e);
    this.port.onerror = (e) => {
      e.preventDefault();
      this.fail(e.message || 'Battle worker stopped');
    };
    this.port.onmessageerror = () => this.fail('Invalid battle message');
    this.post({ type: 'prepare', map: G.map });
  }

  get owns(): boolean {
    return this.phase === 'running' || this.phase === 'switching';
  }
  /** Stop local commits once. Until the hash matches, neither orders nor save requests leave the queue. */
  private handoff(): void {
    if (this.phase !== 'starting') throw Error('Duplicate battle preparation');
    this.boundary = performance.now();
    const save = captureCheckpoint();
    this.stats.checkpointStep = this.settled = G.step;
    this.delivered = CMD.log.length;
    const base: RecoveryPoint = { type: 'checkpoint', save, god: DEV.god, logged: this.delivered };
    this.base = () => base;
    this.post({ type: 'start', save, lang: currentLang(), god: DEV.god });
    this.stats.copy = performance.now() - this.boundary;
    this.phase = 'switching';
    routeInput((c, done) => this.order(c, done));
  }

  private post(request: BattleRequest): void {
    this.port.postMessage(request);
  }
  private accept(event: MessageEvent<BattleReply>): void {
    if (this.phase === 'failed' || this.phase === 'closed') return;
    if (G.map !== this.spec) {
      this.close();
      return;
    }
    const begin = performance.now();
    this.waitMs = 0;
    try {
      if (this.header) this.checkpoint(this.header, event, begin);
      else this.message(event.data);
    } catch (err) {
      this.fail(String(err));
    }
    const elapsed = performance.now() - begin;
    if (this.header) this.headerMs = elapsed;
    this.spent += elapsed;
  }
  private message(m: BattleReply): void {
    if (m.type === 'prepared') this.handoff();
    else if (m.type === 'checkpoint-header') this.header = m;
    else if (m.type === 'ready') this.ready(m);
    else if (m.type === 'picture') {
      this.receiving = true;
      this.receive(m);
      this.receiving = false;
      this.pump();
    } else if (m.type !== 'checkpoint') this.files.receive(m);
  }

  private checkpoint(header: CheckpointHeader, event: MessageEvent<BattleReply>, begin: number): void {
    // Do not touch event.data until recovery. FIFO delivers these two messages consecutively.
    // Losing the worker after the header alone leaves the previous complete point in place.
    this.header = undefined;
    const { step, logged } = header;
    if (this.phase !== 'running' || step !== this.settled || logged !== this.delivered) return;
    if (step <= this.stats.checkpointStep) return;
    this.base = () => {
      const point = event.data;
      if (point.type !== 'checkpoint' || point.save.g.step !== step || point.logged !== logged)
        throw Error('Mismatched recovery checkpoint');
      return point;
    };
    this.stats.checkpointStep = step;
    this.stats.checkpoints++;
    this.stats.checkpointDelayMax = Math.max(this.stats.checkpointDelayMax, begin - this.traffic.lastPicture);
    this.stats.checkpointHostMax = Math.max(this.stats.checkpointHostMax, this.headerMs + performance.now() - begin);
  }
  private ready(a: Accepted): void {
    const stats = this.stats;
    stats.rounds++;
    if (this.phase !== 'switching' || G.step !== a.step || CMD.log.length !== a.logged)
      throw Error('Stale battle snapshot');
    this.verify(Number.POSITIVE_INFINITY);
    if (a.hash !== this.hash) throw Error('Battle handoff diverged');
    this.phase = 'running';
    stats.boot = performance.now() - this.started;
    stats.switchMs = performance.now() - this.boundary;
    this.pump();
  }

  private verify(budget: number): void {
    if (this.hash !== undefined) return;
    const begin = performance.now();
    do {
      const result = this.parts.next();
      if (result.done) {
        this.hash = result.value;
        break;
      }
    } while (performance.now() - begin < budget);
    const elapsed = performance.now() - begin;
    this.stats.verify += elapsed;
    this.stats.verifyMax = Math.max(this.stats.verifyMax, elapsed);
  }
  private order(c: Cmd, done?: () => void): string {
    const why = CMD.check(G, c);
    if (why) return why;
    if (!this.commands.length) queueMicrotask(() => this.pump());
    this.commands.push({ cmd: c, done, time: performance.now() });
    return '';
  }
  private pump(): void {
    if (this.phase !== 'running' || this.receiving) return;
    if (this.hooks.paused?.()) this.clock.pause(this.traffic.steps);
    this.files.send(this.port);
    if (!this.traffic.busy) this.issue();
    if (this.clock.more && this.traffic.steps === 1 && !this.commands.length && !this.sent.length && !G.over) {
      this.traffic.send(this.port, true, []);
      this.stats.prefetches++;
    }
  }
  private issue(): void {
    // An order can turn a whole army. Acknowledge it before the next battle step.
    // After one priority turn, advance any due step even under continuous clicks.
    const direct = this.commands.length > 0 && !this.immediate;
    const step = !direct && this.clock.due && !G.over;
    if (!step && !this.commands.length) return;
    this.immediate = !step;
    if (this.commands.length) this.sent = this.commands.splice(0, this.files.boundary(this.commands.length));
    this.waitMs = 0;
    this.traffic.send(this.port, step, this.sent.length ? this.sent.map((c) => c.cmd) : []);
    this.files.send(this.port, this.sent.length);
  }

  private receive(m: Picture): void {
    const t = performance.now();
    const delay = this.traffic.arrive(m, t, this.settled, !!G.over);
    const f = m.frame;
    receiveFrame(f);
    this.settled = f.world.step;
    this.stats.queue = f.queue;
    CMD.record(m.log);
    this.delivered += m.log.length;
    const click = this.sent[0]?.time ?? 0;
    if (this.sent.length) {
      const batch = this.sent;
      this.sent = [];
      for (let i = 0; i < batch.length; i++) if (!m.errors.some((e) => e.index === i)) batch[i].done?.();
    }
    if (m.log.length) this.hooks.changed();
    if (m.step) this.clock.committed(delay, 1 / SIM_HZ);
    this.stats.measure(delay, performance.now() - t, m, click);
    for (const error of m.errors) this.hooks.refuse(error.reason);
    this.hooks.present(m.step ? 1 / SIM_HZ : 0);
  }
  tick(loop: StepLoop, seconds: number, speed: number): void {
    const now = performance.now();
    // A hidden tab may suspend both clocks. Ignore the long gap on resume.
    if (this.phase !== 'running' || this.traffic.busy) this.waitMs += Math.min(1000, now - this.previousTick);
    this.previousTick = now;
    if (this.waitMs > BATTLE_THREAD.timeoutMs) {
      this.fail('Battle worker timed out');
      return;
    }
    this.clock.advance(loop, seconds, speed, this.traffic.steps, this.phase === 'running' && !G.over);
    if (this.phase === 'starting') {
      // Keep the camera responsive at accelerated speeds even while the second realm loads.
      while (this.clock.due && performance.now() - now < BATTLE_THREAD.budgetMs) {
        this.hooks.local(loop.dt);
        this.clock.committed(0, loop.dt);
      }
    } else if (this.phase === 'switching') this.verify(BATTLE_THREAD.budgetMs);
    else this.pump();
  }
  get progress(): number {
    return this.clock.progress;
  }
  alpha(fraction: number): number {
    return this.clock.alpha(fraction);
  }
  save(): Promise<Save | null> {
    const p = this.files.save(this.commands.length);
    this.pump();
    return p;
  }
  replay(): Promise<ReplayFile | null> {
    const p = this.files.replay(this.commands.length);
    this.pump();
    return p;
  }
  close(): void {
    if (this.owns) routeInput();
    this.phase = 'closed';
    this.port.onmessage = this.port.onerror = this.port.onmessageerror = null;
    this.traffic.close();
    this.port.terminate();
    this.files.close();
  }
  private fail(reason: string): void {
    const begin = performance.now();
    const recover = this.phase === 'running';
    const locked = this.owns;
    this.close();
    this.phase = 'failed';
    this.stats.reason = reason;
    console.warn(reason);
    if (!locked) return;
    if (recover && this.base) {
      const { save, god, logged } = this.base();
      this.stats.recoverySteps = this.settled - save.g.step;
      const log = CMD.log.slice(logged, this.delivered);
      resumeCheckpoint(save, god, logged);
      followLog(this.settled, log);
      this.hooks.recovered();
    }
    this.base = undefined;
    this.retry(this.sent);
    this.retry(this.commands);
    this.hooks.changed();
    this.stats.recoveryMs = performance.now() - begin;
  }
  private retry(orders: Click[]): void {
    for (const c of orders) {
      const why = CMD.run(G, G.step, c.cmd);
      if (why) this.hooks.refuse(why);
      else c.done?.();
    }
  }
}
