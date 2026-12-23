// A fixed throw of the dice for every item of an effect, free of anything that draws, so fight code can use it too.

/** A fixed pseudo-random number in [0, 1) for item `i` of kind `k`. */
export function dice(i: number, k: number): number {
  let h = Math.imul(i | 0, 374761393) ^ Math.imul(k | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
