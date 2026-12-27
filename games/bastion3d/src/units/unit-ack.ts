// Soldier voices: the selected soldiers' lead kind answers a selection or an order (view only; the sim never calls it).
import type { AckKind } from '@wc3dev/sfx';
import { type Intent, orderSample, replySample } from '../audio/replies.ts';
import { Snd } from '../audio/sound.ts';
import { ACK } from '../data/ack.ts';
import { sel } from '../input/selection.ts';

/** Plays the voice of the first selected soldier's kind (the fx bus throttles repeats per kind). */
export function ackSelected(kind: AckKind, intent: Intent = 'move', x?: number, z?: number): void {
  for (const s of sel.units) {
    const sample = kind === 'select' ? replySample(s.def.key, kind, s) : orderSample(s, intent, x, z);
    Snd.ack(s.def.key, ACK[s.def.key], kind, sample);
    return;
  }
}
