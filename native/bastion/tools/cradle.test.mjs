// What hovers before its bearer is baked with the body, and in no pose does cloth, breast or finger reach into it.
import assert from 'node:assert/strict';
import { mkdtempDisposableSync, readFileSync as read } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { destination, geom } from '../../../experiments/godot-siege/baker.mjs';
import { BORNE, entered } from './cradle.mjs';
import { visitors } from './guards.mjs';

const rows = (name) => read(`native/bastion/data/core/${name}.jsonl`, 'utf8').trim().split('\n').map(JSON.parse);
const { media } = JSON.parse(read('native/bastion/data/bake/actors.json', 'utf8'));

/** The longest way it may go between two poses: further, and it jumps. */
const LEAP = 0.42;

test('nothing of the body reaches into what hovers before it', async () => {
  using folder = mkdtempDisposableSync(join(tmpdir(), 'bastion-cradle-'));
  const dst = `${folder.path}/`;
  const previous = destination(dst);
  const rules = Object.fromEntries(rows('rules').map((row) => [row.key.slice(5), row.value]));
  const troops = new Map(rows('units').map((row) => [row.art, row]));
  await visitors(
    troops,
    media.filter(({ key }) => BORNE[key]),
    rules.wild.stag,
    dst,
    rules,
  );
  destination(previous);
  for (const [key, thing] of Object.entries(BORNE)) {
    const g = geom[key];
    const data = read(`${dst + key}.vat`);
    const vat = new Uint16Array(data.buffer, data.byteOffset, data.length / 2);
    const spot = g.sockets.indexOf('book');
    const places = g.anchors.map((row) => row[spot]);
    assert.equal(places.length, g.poses);
    for (const [i, at] of places.entries()) {
      assert.ok(entered(g, vat, i, at, thing) < 0, `${key} reaches into what it bears in pose ${i}`);
      if (i % 20 && i < 80)
        assert.ok(Math.hypot(...at.map((v, k) => v - places[i - 1][k])) < LEAP, `${key} leaps at ${i}`);
    }
  }
});
