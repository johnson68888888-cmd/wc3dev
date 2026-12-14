// Vitest: world sounds pan toward the screen side they come from and fade with distance from the camera target.
import { describe, expect, it } from 'vitest';
import { SOUND_SPATIAL } from '../data/view.ts';
import { spotAt } from './spot.ts';

const R = SOUND_SPATIAL.range;

describe('spotAt', () => {
  it('is centred and full at the camera target, and silent at range', () => {
    expect(spotAt(5, 7, 5, 7, 1.2, R)).toEqual({ pan: 0, gain: 1 });
    expect(spotAt(5 + R, 7, 5, 7, 0.3, R).gain).toBeCloseTo(0, 9);
  });

  it('pans to the screen right for a point along the camera right, whatever the yaw', () => {
    for (const yaw of [0, 0.7, 2, -1.5]) {
      const s = spotAt(20 * Math.cos(yaw), -20 * Math.sin(yaw), 0, 0, yaw, R);
      expect(s.pan).toBeGreaterThan(0.3);
      const l = spotAt(-20 * Math.cos(yaw), 20 * Math.sin(yaw), 0, 0, yaw, R);
      expect(l.pan).toBeCloseTo(-s.pan, 9);
      expect(l.gain).toBeCloseTo(s.gain, 9);
    }
  });

  it('screen-up / down points are centred; farther is quieter', () => {
    const yaw = 0.9;
    const up = spotAt(-20 * Math.sin(yaw), -20 * Math.cos(yaw), 0, 0, yaw, R);
    expect(up.pan).toBeCloseTo(0, 9);
    expect(spotAt(30, 0, 0, 0, 0, R).gain).toBeLessThan(up.gain);
  });
});
