// The tide guard and the headsman lift their shoulder plates as the bracers pass beneath the rim.
import { readFileSync as read } from 'node:fs';
import * as T from 'three';
import { world } from './legs.mjs';
import { fitted, place, turn, turned } from './limbs.mjs';

const poses = JSON.parse(read('native/bastion/data/bake/pauldrons.json'));

export function shrug([collar, plate], [x, y]) {
  const keep = turned(plate);
  place(collar, turn([x, y, 0], 0).multiply(turned(collar)));
  place(plate, keep);
}

// Each side has a world rotation vector (radians) and a displacement (metres).
export function pauldrons(id, m, cb) {
  const data = poses[id];
  if (!data) return cb;
  const guards = ['L', 'R'].map((side) => m.scene.getObjectByName(data.bone + side));
  const plates = new Map(data.poses.map(([frame, ...pair]) => [frame, pair]));
  // The moving arm has already carried its fittings. This turn is relative to the new seat.
  const run = fitted(null, m, guards);
  return (i) => {
    const row = plates.get(i);
    if (!row) return cb(i);
    run(
      () => {
        for (const [j, guard] of guards.entries()) {
          const tilt = turn(row, j * 6);
          const at = world(guard).add(new T.Vector3().fromArray(row, j * 6 + 3));
          place(guard, tilt.multiply(turned(guard)), at);
        }
      },
      cb,
      i,
    );
  };
}
