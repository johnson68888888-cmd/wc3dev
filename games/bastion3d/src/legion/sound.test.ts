// Test the actual tracks, including attack restarts, variable frame rate and offscreen rig reuse.
import { beforeEach, expect, test, vi } from 'vitest';
import { soundField, speechAt } from '../audio/battle.ts';
import { HOST, type HostType, type Technique } from '../data/legion.ts';
import { FINISHERS } from '../data/legion-sound.ts';
import { HOST_BEATS, HostPlayback, hearBurden, hearMove, hostImpact } from './sound.ts';

vi.mock('../audio/battle.ts', () => ({ soundField: vi.fn(), speechAt: vi.fn() }));
beforeEach(() => {
  vi.clearAllMocks();
});

function actor() {
  return { owner: 11, sound: new HostPlayback(), pose: { x: 9, z: 6, turn: 0 } };
}
test('F02 steps on the two foot plants. He never replays missing footfalls or grunts through a swing', () => {
  const source = actor();
  const calls = vi.mocked(soundField).mock.calls;
  const track = (phase: number, hp: number, at: number, cast = false) => hearBurden(source, phase, hp, at, cast);
  track(0.49, 950, 0);
  track(0.5, 950, 0.02);
  track(0.5, 950, 0.02);
  track(0.51, 945, 0.03);
  track(0.81, 945, 0.21);
  track(1, 945, 0.33);
  expect(calls.map((c) => c[2])).toEqual(['body-burden-step', 'body-burden-wound', 'body-burden-step']);
  track(-1, 900, 0.4, true);
  track(1.5, 900, 0.49);
  track(5.2, 700, 5);
  source.owner++;
  track(8, 200, 5.1);
  track(8.5, 0, 5.2);
  expect(calls).toHaveLength(3);
});

test('F02 draws breath once and the exhalation peaks at the first strike of his finisher', () => {
  const move = HOST.find((u) => u.id === 'F02')?.moves.find((m) => m.key === 'R');
  if (!move) throw new Error('F02 needs a finisher');
  const beats = HOST_BEATS.get(move) ?? [];
  const breath = beats.filter((b) => b.clip.startsWith('unit-F02-'));
  expect(breath.map((b) => b.clip)).toEqual(['unit-F02-select', 'unit-F02-order']);
  expect(breath[0].at).toBe(0);
  expect(Math.abs(breath[1].at + 0.98 - move.events[0].time)).toBeLessThan(0.05);
});

test('every technique has a release and contact on its own clock', () => {
  for (const unit of HOST) for (const move of unit.moves) verifyTrack(unit, move);
});
function verifyTrack(unit: HostType, move: Technique): void {
  const name = unit.id + move.key;
  const beats = HOST_BEATS.get(move) ?? [];
  expect(
    beats.some((b) => !b.hit),
    name,
  ).toBe(true);
  expect(
    beats.some((b) => b.hit && move.events.includes(b.hit)),
    name,
  ).toBe(true);
  for (const b of beats) {
    expect(b.at, name).toBeGreaterThanOrEqual(0);
    if (b.hit) expect(b.at, name).toBe(b.hit.time);
    else expect(b.at, name).toBeLessThanOrEqual(move.duration);
  }
  if (move.key === 'R')
    for (const [, , , i] of FINISHERS[unit.id]) {
      if (i !== undefined) expect(move.events[i], name).toBeDefined();
    }
}

test('all four finishers fire once per beat at half and full speed. Only the spider speaks', () => {
  for (const speed of [0.5, 1])
    for (const unit of HOST) {
      const move = unit.moves.find((m) => m.key === 'R');
      if (!move) continue;
      vi.clearAllMocks();
      const source = actor();
      for (let t = 0; t <= move.duration; t += speed / 30) {
        hearMove(source, unit, move, t);
        hearMove(source, unit, move, t);
      }
      const beats = HOST_BEATS.get(move) ?? [];
      const calls = vi.mocked(soundField).mock.calls;
      expect(calls.map((c) => c[2])).toEqual(beats.filter((b) => !b.hit).map((b) => b.clip));
      move.events.forEach((_, i) => {
        hostImpact(1, unit.moves.indexOf(move), 2, i, HOST.indexOf(unit) + 1);
      });
      expect(calls.map((c) => c[2]).sort()).toEqual(beats.map((b) => b.clip).sort());
      expect(speechAt).toHaveBeenCalledTimes(unit.id === 'F04' ? 1 : 0);
    }
});
test('aim changes the spider impact point, late visibility skips old beats, a new owner re-arms the track', () => {
  const unit = HOST.find((u) => u.id === 'F04');
  const move = unit?.moves.find((m) => m.key === 'R');
  if (!unit || !move) throw Error('missing spider');
  const source = actor();
  hearMove(source, unit, move, 2.51);
  expect(speechAt).not.toHaveBeenCalled();
  expect(soundField).not.toHaveBeenCalled();
  hostImpact(9, unit.moves.indexOf(move), 6 + move.events[0].x / 2, 0, HOST.indexOf(unit) + 1);
  expect(soundField).toHaveBeenCalledTimes(1);
  const [x, z, clip] = vi.mocked(soundField).mock.calls[0];
  expect(clip).toBe('cast-F04-hit');
  expect(x).toBe(source.pose.x);
  expect(z).toBeCloseTo(source.pose.z + move.events[0].x / 2);
  hearMove(source, unit, move, 0);
  source.owner++;
  hearMove(source, unit, move, 0);
  expect(speechAt).toHaveBeenCalledTimes(2);
});

test('boss moves use separate release and contact recordings, matched to the correct action', () => {
  const notes: string[] = [];
  for (const unit of HOST.filter((u) => u.boss)) {
    for (const move of unit.moves.filter((m) => m.key !== 'R')) {
      const beats = HOST_BEATS.get(move) ?? [];
      const id = `${unit.id}-${move.key}`;
      expect(
        beats.some((b) => b.clip === `cast-${unit.id}`),
        id,
      ).toBe(false);
      const release = beats.find((b) => !b.hit && b.clip === `throw-${id}`);
      const contact = beats.find((b) => b.hit && b.clip === `strike-${id}`);
      if (!release || !contact) throw new Error(id);
      expect(release.at).toBeLessThanOrEqual(contact.at);
      notes.push(release.clip, contact.clip);
    }
  }
  expect(new Set(notes).size).toBe(24);
});
