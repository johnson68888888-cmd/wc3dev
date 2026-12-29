// Audit coverage of every baked sample and measure the cost of dropping alternate poses.
import assert from 'node:assert/strict';
import { hash } from 'node:crypto';
import { readFileSync as read } from 'node:fs';
import { join } from 'node:path';

function ranges(lengths) {
  let start = 0;
  return lengths.filter(Boolean).map((frames) => {
    const clip = { start, frames };
    start += frames;
    return clip;
  });
}

function clipTable({ actors, extras, units, rules }) {
  const table = new Map();
  for (const row of units) {
    if (!row.lord) continue;
    const clips = row.lord.clips.map(({ start, frames, key, seconds }) => ({ start, frames, key, seconds }));
    for (const name of [row.art, ...row.lord.gear]) table.set(name, clips);
  }
  for (const actor of [...rules.arcane.kin, ...rules.sky.machines, ...rules.tide.fighters]) {
    const clips = actor.clips ?? [actor.blow, ...actor.skills];
    const extra = clips.filter((c) => c.base >= 80);
    table.set(actor.unit.slice(5), [
      ...ranges([20, 20, 20, 20]),
      ...extra.map(({ base, frames, seconds }) => ({ start: base, frames, seconds })),
    ]);
  }
  for (const row of rules.legion.kin) {
    const name = units.find((u) => u.key === row.unit).art;
    table.set(name, ranges([20, 20, 20, 20, ...(row.frames ?? [32, 32])]));
  }
  const skill = extras['skill-moves'].table;
  table.set(
    'skill-moves',
    ranges(
      Object.values(skill)
        .filter((c) => c.offset !== undefined)
        .map((c) => c.frames),
    ),
  );
  table.set('caravan-yak', ranges(actors['caravan-yak'].gait.poses));
  table.set('BEAST', ranges([53, 49]));
  table.set('N02-shade', ranges(Array(6).fill(5)));
  for (const key of ['R21', 'R22', 'R24', 'R25', 'R26']) table.set(key, ranges([20, 20, 20, 20, 32, 44, 24]));
  return (key, count) => {
    const clips = table.get(key.replace(/-weapon\d+$/, ''));
    if (clips) return clips;
    assert.ok(count % 20 === 0 || key === 'tide-whale' || key.startsWith('skill-'), key);
    return ranges(count % 20 ? [count] : Array(count / 20).fill(20));
  };
}

// Compare the middle sample with the chord through its neighbours in unscaled mesh metres.
function chord(points, step, n, first, last) {
  let worst = 0;
  for (let p = first + 1; p < last; p += 2) {
    const stop = p * step + n * 4;
    for (let i = p * step; i < stop; i += 4) {
      const a = i - step;
      const b = i + step;
      const x = points[i] * 2 - points[a] - points[b];
      const y = points[i + 1] * 2 - points[a + 1] - points[b + 1];
      const z = points[i + 2] * 2 - points[a + 2] - points[b + 2];
      worst = Math.max(worst, x * x + y * y + z * z);
    }
  }
  return Math.sqrt(worst) * 500;
}

export function audit(source, data, models) {
  const clipsOf = clipTable(data);
  const totals = { clips: 0, repeated: 0, duplicateClips: 0, padding: 0, unused: 0, chordOver1mm: 0 };
  for (const [key, row] of Object.entries(models)) {
    const { poses, n, width, rows } = data.actors[key] ?? data.extras[key];
    const stride = width * rows;
    const b = read(join(source, `${key}.vat`));
    const points = new globalThis.Float16Array(b.buffer, b.byteOffset, b.length / 2);
    const frames = Array.from({ length: poses }, (_, i) =>
      hash('sha256', b.subarray(i * stride * 8, (i * stride + n) * 8)),
    );
    const seen = new Set();
    const used = new Set();
    row.repeats = poses - new Set(frames).size;
    totals.repeated += row.repeats;
    totals.padding += (stride - n) * poses * 8;
    row.clips = clipsOf(key, poses);
    for (const clip of row.clips) {
      const end = clip.start + clip.frames;
      assert.ok(clip.start >= 0 && end <= poses, key);
      const id = frames.slice(clip.start, end).join('');
      for (let i = clip.start; i < end; i++) used.add(i);
      if (seen.has(id)) totals.duplicateClips++;
      seen.add(id);
      clip.chordMm = chord(points, stride * 4, n, clip.start, end - 1);
      if (clip.chordMm > 1) totals.chordOver1mm++;
      totals.clips++;
    }
    totals.unused += poses - used.size;
    assert.equal(used.size, poses, key);
  }
  return totals;
}
