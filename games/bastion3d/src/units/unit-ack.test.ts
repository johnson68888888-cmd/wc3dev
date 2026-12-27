// Vitest: every soldier kind has a voice, and selecting or ordering soldiers plays the lead kind's voice.
import { afterEach, expect, it, vi } from 'vitest';
import { Snd } from '../audio/sound.ts';
import { ACK } from '../data/ack.ts';
import { UDEF } from '../data/units.ts';
import { sel } from '../input/selection.ts';
import { ackSelected } from './unit-ack.ts';
import { uSpawn } from './units.ts';

afterEach(() => {
  sel.units.clear();
  vi.restoreAllMocks();
});

it('the voice table covers exactly the soldier kinds in UDEF', () => {
  expect(Object.keys(ACK).sort()).toEqual(Object.keys(UDEF).sort());
});

it.each(['select', 'order'] as const)('%s plays the lead soldier kind voice, nothing when none is selected', (kind) => {
  const spy = vi.spyOn(Snd, 'ack').mockImplementation(() => {});
  ackSelected(kind);
  expect(spy).not.toHaveBeenCalled();
  sel.units.add(uSpawn('sniper', 0, 0));
  ackSelected(kind);
  expect(spy).toHaveBeenCalledWith('sniper', ACK.sniper, kind, `en:sniper:${kind}`);
});
