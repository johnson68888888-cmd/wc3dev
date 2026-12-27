// Save/replay requests use the same ordered channel as input. A queued click is
// flushed ahead of a capture, even while the game clock is paused or the tab hidden.
import type { ReplayFile } from '../save/replay-play.ts';
import type { Save } from '../save/save.ts';
import type { BattleReply, BattleRequest } from './protocol.ts';

type Reply = Extract<BattleReply, { type: 'save' | 'replay' }>;
export class BattleFiles {
  private serial = 0;
  private readonly outgoing: { after: number; request: BattleRequest }[] = [];
  private readonly saves = new Map<number, (save: Save | null) => void>();
  private readonly replays = new Map<number, (file: ReplayFile | null) => void>();

  save(after: number): Promise<Save | null> {
    const id = ++this.serial;
    this.outgoing.push({ after, request: { type: 'save', id } });
    return new Promise((resolve) => this.saves.set(id, resolve));
  }
  replay(after: number): Promise<ReplayFile | null> {
    const id = ++this.serial;
    this.outgoing.push({ after, request: { type: 'replay', id } });
    return new Promise((resolve) => this.replays.set(id, resolve));
  }
  /** A capture between two clicks splits the order batch even if the worker was busy at the time. */
  boundary(count: number): number {
    return this.outgoing[0]?.after ?? count;
  }
  send(port: Worker, issued = 0): void {
    if (!this.outgoing.length) return;
    for (const item of this.outgoing) item.after -= issued;
    while (this.outgoing[0]?.after === 0) port.postMessage(this.outgoing.shift()?.request);
  }
  receive(m: Reply): void {
    if (m.type === 'save') {
      this.saves.get(m.id)?.(m.save);
      this.saves.delete(m.id);
    } else {
      this.replays.get(m.id)?.(m.file);
      this.replays.delete(m.id);
    }
  }
  close(): void {
    this.outgoing.length = 0;
    for (const resolve of this.saves.values()) resolve(null);
    for (const resolve of this.replays.values()) resolve(null);
    this.saves.clear();
    this.replays.clear();
  }
}
