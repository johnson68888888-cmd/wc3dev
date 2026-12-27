// Verify concurrent timeline accounting without a GPU or a browser.
import { expect, it } from 'vitest';
import { type Frame, joinFrames } from '../../tools/siege/profile-math.ts';

const frame = (at: number): Frame => ({
  at,
  step: 11,
  intervalMs: 10,
  loopMs: 4,
  replyMs: 1,
  armyMs: 3,
  soldierMs: 1,
  guestMs: 1,
  ringMs: 0.5,
  culled: 0,
  renderMs: 7,
  computeMs: 0.25,
  draws: 3,
  computes: 1,
});

it('splits a worker turn and a checkpoint over frame boundaries across different clock origins', () => {
  const rows = [frame(40), frame(50), frame(60), frame(70)];
  const worker = {
    origin: 1030,
    spans: [
      { start: -2, picture: 0, end: 0 },
      { start: 1, picture: 2, end: 2 },
      { start: 3, picture: 15, end: 23 },
      { start: 23, picture: 30, end: 30 },
      { start: 40, picture: 44, end: 44 },
    ],
  };
  const frames = joinFrames(rows, 1000, worker);
  expect(frames.map((f) => f.workerMs)).toEqual([8, 10, 10, 0]);
  expect(frames.map((f) => f.checkpointMs)).toEqual([0, 5, 3, 0]);
  expect(frames.map((f) => f.battleMs)).toEqual([8, 5, 7, 0]);
});

it('keeps the main CPU and device passes independent of frame intervals and their nested samples', () => {
  const [f] = joinFrames([frame(40)], 1000);
  expect(f.mainMs).toBe(5);
  expect(f.gpuMs).toBe(7.25);
  expect(f.workerMs).toBe(0);
});
