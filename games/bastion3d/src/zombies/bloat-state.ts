// Bursts of bloaters killed this step: zKill queues them, bloat.ts (bloatStep) bursts them later in the step, since
// zombies.ts can't import the soldier store (import cycle). No sim imports.

/** Queued bursts: the first n rows of x / z / burn (1: burning bloater, 2: stone breaker). */
export const BURST = {
  n: 0,
  x: new Float64Array(16),
  z: new Float64Array(16),
  burn: new Uint8Array(16),
  f: new Uint8Array(16),
};

/** Queues the burst of a bloater that died at (x, z). */
export function queueBurst(x: number, z: number, burning: boolean, f: number, breaker = false): void {
  if (BURST.n === BURST.x.length) {
    const m = BURST.n * 2;
    const x2 = new Float64Array(m);
    const z2 = new Float64Array(m);
    const b2 = new Uint8Array(m);
    const f2 = new Uint8Array(m);
    f2.set(BURST.f);
    x2.set(BURST.x);
    z2.set(BURST.z);
    b2.set(BURST.burn);
    Object.assign(BURST, { x: x2, z: z2, burn: b2, f: f2 });
  }
  BURST.f[BURST.n] = f;
  BURST.x[BURST.n] = x;
  BURST.z[BURST.n] = z;
  BURST.burn[BURST.n++] = breaker ? 2 : burning ? 1 : 0;
}
