// Prepare the map while the host keeps stepping. Only one side can commit a turn after the handoff.
import { type Recorded, useLang } from '@wc3dev/core';
import { replayFile } from '../save/replay-play.ts';
import { saveGame } from '../save/save.ts';
import { stateHash } from '../save/state-hash.ts';
import { CMD, type Cmd } from '../sim/commands.ts';
import { EV } from '../sim/events.ts';
import { useMap } from '../sim/game.ts';
import { G } from '../sim/game-state.ts';
import { SIM_HZ, simStep } from '../sim/sim.ts';
import { resumeCheckpoint } from './checkpoint.ts';
import { BattleWriter } from './frame.ts';
import type { Accepted, BattleReply, BattleRequest, Picture, Turn } from './protocol.ts';

/** On recovery, include commands issued at the last, possibly paused, step. */
export function followLog(target: number, log: readonly Recorded<Cmd>[]): void {
  let i = 0;
  while (true) {
    while (i < log.length && log[i].step === G.step) {
      const failure = CMD.run(G, G.step, log[i++].cmd);
      if (failure) throw new Error(failure);
    }
    if (G.step >= target) break;
    simStep(1 / SIM_HZ);
    EV.clear();
  }
  if (G.step !== target || i !== log.length) throw new Error('Stale battle checkpoint');
  EV.clear();
}
const accepted = (): Accepted => ({ type: 'ready', step: G.step, logged: CMD.log.length, hash: stateHash() });

export class Authority {
  private packets?: BattleWriter;
  dispatch(m: BattleRequest): BattleReply {
    switch (m.type) {
      case 'prepare':
        useMap(m.map);
        return { type: 'prepared' };
      case 'start':
        useLang(m.lang);
        resumeCheckpoint(m.save, m.god);
        this.packets = undefined;
        return accepted();
      case 'save':
        return { type: 'save', id: m.id, save: saveGame() };
      case 'replay':
        return { type: 'replay', id: m.id, file: replayFile() };
      case 'turn':
        return this.advance(m);
    }
  }

  private advance(m: Turn): Picture {
    this.packets ??= new BattleWriter();
    const writer = this.packets;
    const offset = CMD.log.length;
    const errors: Picture['errors'] = [];
    for (let i = 0; i < m.commands.length; i++) {
      const reason = CMD.run(G, G.step, m.commands[i]);
      if (reason) errors.push({ index: i, reason });
    }
    // An already due step can still be in transit when the previous one ends a match.
    const step = m.step && !G.over;
    if (step) simStep(1 / SIM_HZ);
    const frame = writer.write(m.reuse);
    EV.clear();
    return { type: 'picture', step, frame, errors, log: CMD.log.slice(offset) };
  }
}
