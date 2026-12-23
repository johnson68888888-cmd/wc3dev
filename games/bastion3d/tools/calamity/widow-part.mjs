// Frees the widow's hands and wings from what they touch: her art is one closed skin, so where fingers rest on a sleeve
// or a wing on her crown, a few triangles run from one to the other and would be drawn out into strips.
import { Vector3 } from 'three';

const ROUNDS = 6;
/** Tells hand from sleeve near the fingers by what most of the skin around each vertex is, not by one spot of paint. */
export function settleHands(skin, place, index) {
  const count = place.length / 3;
  const at = new Vector3();
  const near = Array.from({ length: count }, (_, v) => skin.nearHand(at.fromArray(place, v * 3)));
  // vertices parted only by a seam of the picture are one
  const first = new Map();
  const one = Array.from({ length: count }, (_, v) => {
    const key = [0, 1, 2].map((k) => Math.round(place[v * 3 + k] * 1e5)).join();
    if (!first.has(key)) first.set(key, v);
    return first.get(key);
  });
  const beside = new Map();
  const join = (a, b) => beside.set(a, (beside.get(a) ?? new Set()).add(b));
  for (let i = 0; i < index.length; i++) {
    const [a, b] = [one[index[i]], one[index[i % 3 === 2 ? i - 2 : i + 1]]];
    if (a === b || !near[a] || !near[b]) continue;
    join(a, b);
    join(b, a);
  }
  let is = new Map([...beside.keys()].map((v) => [v, skin.fleshy(v) ? 1 : 0]));
  for (let n = 0; n < ROUNDS; n++)
    is = new Map(
      [...beside].map(([v, all]) => {
        const sum = [...all].reduce((s, b) => s + is.get(b), is.get(v));
        return [v, sum / (all.size + 1) > 0.42 ? 1 : 0];
      }),
    );
  skin.hands = Array.from({ length: count }, (_, v) => near[v] && (is.get(one[v]) ?? 0) === 1);
}
const HAND = /^(Hand|Claw|Nail)/;
const CLOTH = /^(Cuff|S\d|Upper)/;
const WING = /^W[RL]/;
/** The triangles left when hands are off the cloth and wings off all but her back; `main`: each vertex's first bone. */
export function parted(index, main) {
  const kept = [];
  for (let i = 0; i < index.length; i += 3) {
    const three = [index[i], index[i + 1], index[i + 2]];
    const some = (what) => three.some((v) => what.test(main[v]));
    const torn = (some(/^W[RL][C-P]/) && three.some((v) => !WING.test(main[v]))) || (some(WING) && some(/^Head/));
    if (!torn && !(some(HAND) && some(CLOTH))) kept.push(...three);
  }
  return kept;
}
