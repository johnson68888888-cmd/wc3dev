// The check has to catch the faults it was written for, and let a natural body pass.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { wrong } from './gait-check.mjs';

const NAMES = ['Hips', 'Head', 'FootL', 'FootR', 'HandL', 'HandR'];
const ROUND = 19;
/** A walker 2 m tall. `arms`: -1 swings them against the legs, 1 with them; `reach`: how far. */
function walk(arms, reach = 0.3) {
  return Array.from({ length: ROUND + 1 }, (_, f) => {
    const s = Math.sin((2 * Math.PI * f) / ROUND);
    return [
      [0, 1, 0],
      [0, 2, 0],
      [0.1, 0, 0.4 * s],
      [-0.1, 0, -0.4 * s],
      [0.3, 1, arms * reach * s],
      [-0.3, 1, -arms * reach * s],
    ];
  });
}
const still = () => walk(1, 0).map((pose) => pose.map(([x, y]) => [x, y, 0]));

test('a walk with the arms against the legs passes', () => {
  assert.ok(!wrong('Walk', NAMES, walk(-1)));
});
test('the arm and the leg of one side together are refused', () => {
  assert.match(wrong('Walk', NAMES, walk(1)), /one side together/);
});
test('two hands that hold one shaft hardly swing and are let through', () => {
  assert.ok(!wrong('Walk', NAMES, walk(1, 0.02)));
});
test('a hand that jumps for one pose is refused, a calm body is not', () => {
  const poses = still();
  assert.ok(!wrong('Idle', NAMES, poses));
  poses[7][5][1] += 0.12;
  assert.match(wrong('Idle', NAMES, poses), /HandR in pose 7/);
});
test('a loop that does not close is refused', () => {
  const poses = still();
  poses[ROUND][4][1] += 0.05;
  assert.match(wrong('Idle', NAMES, poses), /close/);
});
