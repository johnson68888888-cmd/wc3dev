// Shot list sanity (CPU preview): every model in every listed pose fills a plausible share of its frame, keeps its
// upper arms out of its chest, and the hero-material models carry blended joints (aPart2: heroMats { blend: true }).
import { armClash, previewFigure } from '@wc3dev/figure';
import { expect, test } from 'vitest';
import { SHOT_MODELS } from './shot-list.ts';

const W = 64;
/** Models drawn with heroMats (soldiers stay rigid: up to 400 of them, so one pose evaluation per vertex). */
const BLENDED = new Set(['hero', 'iron', 'blademaster', 'lichking', 'ghoul', 'guardsman']);
const BG = [34, 36, 42];
/** Deepest an upper arm may sink into the chest (m): a shield arm hugging the cuirass is ~1 cm. */
const CLASH = 0.02;

/** Share of the frame's pixels the figure covers. */
function share(px: Uint8ClampedArray): number {
  let hit = 0;
  for (let i = 0; i < W * W; i++) if (px[i * 4] !== BG[0] || px[i * 4 + 1] !== BG[1] || px[i * 4 + 2] !== BG[2]) hit++;
  return hit / (W * W);
}

test.each(SHOT_MODELS.map((m) => [m.name, m] as const))('%s: joints and frame share', (_, m) => {
  expect(m.geo.hasAttribute('aPart2'), 'joint blend weights').toBe(BLENDED.has(m.name));
  const span = m.span ?? 2.4;
  for (const [pose, p] of Object.entries(m.poses)) {
    const c = share(
      previewFigure(m.geo, m.piv, p, { w: W, h: W, yaw: 0.65, pitch: 0.12, span, at: [0, span / 2 - 0.1, 0] }),
    );
    expect(c, `${pose} share`).toBeGreaterThan(0.06);
    expect(c, `${pose} share`).toBeLessThan(0.5);
    expect(armClash(p, m.piv, 1), `${pose} left arm in chest`).toBeLessThan(CLASH);
    expect(armClash(p, m.piv, -1), `${pose} right arm in chest`).toBeLessThan(CLASH);
  }
});
