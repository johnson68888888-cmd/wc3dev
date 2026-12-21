// Tests the English unit voice overlay manifest against the base SFX atlas and ACK table.
import { describe, expect, it } from 'vitest';
import { SFX_ATLAS } from '../assets/sfx/sfx-atlas.ts';
import { SFX_VOICES_EN } from '../assets/sfx/sfx-voices-en.ts';
import { ACK } from '../data/ack.ts';
import { resolvedVoiceLang } from './sound.ts';

const NON_SPEAKING_CREATURES = new Set([
  'wolf',
  'bear',
  'crown-stag',
  'tomb-oak',
  'tusk-boar',
  'web-spider',
  'iron-stag-beetle',
  'caravan-yak',
]);

describe('SFX_VOICES_EN overlay manifest', () => {
  it('only overrides existing voice keys with valid non-overlapping slices', () => {
    const base = SFX_ATLAS as Record<string, readonly (readonly [number, number])[]>;
    let prevEnd = 0;
    for (const [key, slices] of Object.entries(SFX_VOICES_EN)) {
      expect(base[key], `missing base key for ${key}`).toBeDefined();
      expect(slices.length).toBe(2);
      for (const [start, dur] of slices) {
        expect(start).toBeGreaterThanOrEqual(prevEnd);
        expect(dur).toBeGreaterThan(0.2);
        prevEnd = start + dur;
      }
    }
  });

  it('covers every speaking ACK unit and leaves pure creature vocalizations shared', () => {
    const base = SFX_ATLAS as Record<string, readonly (readonly [number, number])[]>;
    const en = SFX_VOICES_EN as Record<string, readonly (readonly [number, number])[]>;
    for (const unit of Object.keys(ACK)) {
      for (const kind of ['select', 'order'] as const) {
        const key = `ack:${unit}:${kind}`;
        expect(base[key], `base atlas missing ${key}`).toBeDefined();
        if (NON_SPEAKING_CREATURES.has(unit)) {
          expect(en[key], `non-speaking creature ${key} should stay shared`).toBeUndefined();
        } else {
          expect(en[key], `English overlay missing speaking unit ${key}`).toBeDefined();
        }
      }
    }
    for (const beast of NON_SPEAKING_CREATURES) {
      expect(en[`ack:${beast}:select`]).toBeUndefined();
      expect(en[`ack:${beast}:order`]).toBeUndefined();
    }
  });

  it('resolves voice language independently from the interface language', () => {
    expect(resolvedVoiceLang('auto', 'zh')).toBe('zh');
    expect(resolvedVoiceLang('auto', 'en')).toBe('en');
    expect(resolvedVoiceLang('zh', 'en')).toBe('zh');
    expect(resolvedVoiceLang('en', 'zh')).toBe('en');
  });
});
