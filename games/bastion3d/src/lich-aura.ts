// Death Aura on the frost knight (view only): frost left where the knight stands or walks, cold mist off the
// feet and cloak, soul lights circling a point that trails behind. All of it is shed into the world: nothing slides
// along the ground with the knight.
import { emit } from '@wc3dev/render';
import { AURA_FX } from './data/summon-fx.ts';
import { onFxStep } from './fx.ts';
import { G } from './game-state.ts';
import { groundY } from './heights.ts';
import { heroUnit } from './hero.ts';
import { FX, R } from './particles.ts';
import { fxFrostPatch } from './summon-fx.ts';

const TURN = Math.PI * 2;
const { patch: PATCH, mist: MIST, souls: SOULS } = AURA_FX;
const between = (r: readonly [number, number]): number => r[0] + R() * (r[1] - r[0]);

/** Aura strength 0..1, the smoothed knight position, the trailing point, the last patch and the emission debts. */
const A = { k: 0, x: 0, z: 0, tx: 0, tz: 0, px: 0, pz: 0, wait: 0, mist: 0, soul: 0, time: 0 };

function layFrost(dt: number): void {
  A.wait -= dt;
  const walked = Math.hypot(A.x - A.px, A.z - A.pz);
  if (walked < PATCH.step && (A.wait > 0 || walked > 0.1)) return;
  A.wait = PATCH.every;
  A.px = A.x;
  A.pz = A.z;
  const a = R() * TURN;
  const d = R() * PATCH.off;
  fxFrostPatch(A.x + Math.sin(a) * d, A.z + Math.cos(a) * d, between(PATCH.r), PATCH.life, PATCH.y);
}

function breatheMist(dt: number): void {
  A.mist += dt * MIST.rate * A.k;
  for (; A.mist >= 1; A.mist--) {
    const a = R() * TURN;
    const s = Math.sin(a);
    const c = Math.cos(a);
    const d = between(MIST.ring);
    const x = A.x + s * d;
    const z = A.z + c * d;
    const out = MIST.out * (0.5 + R());
    const y = groundY(x, z) + (R() < MIST.high ? between(MIST.highY) : MIST.y);
    emit(FX.mist, x, y, z, s * out, between(MIST.up), c * out, between(MIST.life), between(MIST.size));
  }
}

/** Soul lights run round the trailing point, rising and sinking, each shedding a fading trail. */
function circleSouls(dt: number): void {
  const follow = 1 - Math.exp(-dt * SOULS.lag);
  const x0 = A.tx;
  const z0 = A.tz;
  A.tx += (A.x - A.tx) * follow;
  A.tz += (A.z - A.tz) * follow;
  A.soul += dt * SOULS.rate * A.k;
  const n = Math.floor(A.soul);
  A.soul -= n;
  const y = groundY(A.tx, A.tz);
  for (let i = 1; i <= n; i++) {
    const f = i / n;
    const t = A.time - dt * (1 - f);
    for (let k = 0; k < SOULS.n; k++) {
      const turn = t * SOULS.turn * (k % 2 ? -1 : 1) + (k / SOULS.n) * TURN;
      const wave = SOULS.wave[1] * Math.sin(t * SOULS.wave[0] + k * 1.3);
      const r = SOULS.r + wave + SOULS.rBob * Math.sin(t * 1.7 + k * 2);
      const h = SOULS.lo + (SOULS.hi - SOULS.lo) * (0.5 + 0.5 * Math.sin(t * SOULS.bob + k * 2.2)) + wave;
      const x = x0 + (A.tx - x0) * f + Math.sin(turn) * r;
      const z = z0 + (A.tz - z0) * f + Math.cos(turn) * r;
      emit(FX.souls, x, y + h, z, 0, 0.12, 0, SOULS.life * (0.6 + R() * 0.6), between(SOULS.size));
    }
  }
}

onFxStep((dt) => {
  const s = G.hero.kind === 'lichking' ? heroUnit() : null;
  const on = !!s && G.hero.skills.deathaura > 0;
  if (s) {
    // the sim moves in steps: ease onto it, or jump to a knight that appeared elsewhere
    const jump = A.k === 0 || Math.hypot(s.x - A.x, s.z - A.z) > 4;
    const f = jump ? 1 : 1 - Math.exp(-dt * 22);
    A.x += (s.x - A.x) * f;
    A.z += (s.z - A.z) * f;
    if (jump) {
      A.tx = A.x;
      A.tz = A.z;
    }
  }
  A.k = Math.min(1, Math.max(0, A.k + (on ? dt : -dt) / AURA_FX.fade));
  if (!on || dt <= 0) return;
  A.time += dt;
  layFrost(dt);
  breatheMist(dt);
  circleSouls(dt);
});
