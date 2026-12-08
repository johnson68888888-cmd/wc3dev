// Soldier voices: the selected soldiers' lead kind answers a selection or an order (view only; the sim never calls it).
import type { AckKind } from '@wc3dev/sfx';
import { ACK } from './data/ack.ts';
import { sel } from './selection.ts';
import { Snd } from './sound.ts';

/** Plays the voice of the first selected soldier's kind (the fx bus throttles repeats per kind). */
export function ackSelected(kind: AckKind): void {
  for (const s of sel.units) {
    Snd.ack(s.def.key, ACK[s.def.key], kind);
    return;
  }
}
