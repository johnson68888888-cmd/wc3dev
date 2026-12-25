// Horde combat • oak-aura
import * as T from 'three/webgpu';
import { groundY } from '../world/heights.ts';
import { BILE, GOLD, SOOT, SOUL } from './aura-colors.mjs';
import { broodAura } from './brood-skills.mjs';
import { crownFlames, weaverPulse } from './crown-aura.mjs';
import { dragonFire, prisonBile } from './dragon-aura.mjs';
import { guardAura, hunterAura, sirenAura } from './elite-aura.mjs';
import { bell, ease, ink, vector } from './geometry.mjs';
import { curve, fx } from './oak-fx.mjs';
import { tongue } from './plume.mjs';
import { prelateAura } from './prelate-skills.mjs';
import paths from './sockets.json';
import { active, noise } from './stage.mjs';

// Ground impulses have a finite shock front. Individual fractures travel outward and dwindle into dull embers.

// What the bosses and elites give off by themselves: embers, blood, soul fire, bile and breath, in every action.
// Each source is a real surface point stuck to its joint. Loops run a whole number of cycles per clip, so idle and
// walk close without a pop, and a paused or scrubbed pose always draws the same picture.
const auraRigs = new WeakMap();

function auraPoints(a, root) {
  let set = auraRigs.get(root);
  if (!set) {
    set = Object.fromEntries(
      Object.entries(paths[a.id].body).map(([k, [bone, x, y, z]]) => [
        k,
        [root.getObjectByName(T.PropertyBinding.sanitizeNodeName(bone)), vector(x, y, z)],
      ]),
    );
    auraRigs.set(root, set);
  }
  return (k) => set[k][1].clone().applyMatrix4(set[k][0].matrixWorld);
}

function oakAura(a, root, index, t, duration) {
  const body = paths[a.id].body;
  if (!body) return;
  const { id, height: h } = a;
  const P = auraPoints(a, root);
  const crowd = active.length > 4;
  const solo = active.length === 1;
  // The body goes out with its owner. Wind-ups draw the glow in, and the release spends it.
  const alive = index === 4 ? 1 - ease((t - 0.12) / 0.5) : 1;
  if (alive <= 0.01) return;
  const fury = furyAt(id, index, t);
  const forward = vector(Math.sin(a.turn), 0, Math.cos(a.turn));
  const side = vector(-forward.z, 0, forward.x);
  const wind = forward.clone().multiplyScalar(index === 1 ? -1 : -0.22);
  const tools = auraTools(t, duration, crowd, side, wind, alive);
  const { count, phase, flame, rise, beat, flick, drip } = tools;
  const lick = lickFlame(wind, count, phase, side, alive);
  // Soul fire drawn back from an eye: tapering tongues that lick along the skull.
  const trail = bodyTrail(lick, duration, t, side, crowd, alive);
  if (id === 'F02') {
    // A broken sun: soot and embers stream off its spikes, the rim still carries heat, the belly stitches leak it.
    crownFlames(fury, P, flame, h, lick, rise, alive, t, duration, beat, flick, crowd, solo);
    return;
  }
  if (id === 'F04') {
    // The cocoon has a heartbeat. Blood climbs its stitches, drips from the blades and strings them together.
    weaverPulse(beat, P, fury, flame, h, t, duration, alive, drip, crowd, forward, side, rise, solo);
    return;
  }
  const dragon = { wind, fury, P, t, duration, h, trail, index, alive, forward, side, lick, root, solo };
  if (id === 'F06') return dragonFire({ ...dragon, ...tools });
  if (id === 'F08') {
    // Boils swell, split and run. The crate on the jailer's back never stops fuming, and the flies know it.
    prisonBile(P, phase, h, alive, fury, crowd, side, forward, drip, rise, duration, t, solo);
    return;
  }
  const elder = { P, h, fury, wound: a.wound ?? 0, alive, tools, lick, trail, side, wind, t, duration };
  if (id === 'C01') return prelateAura(elder);
  if (id === 'C02') return broodAura(elder);
  if (id === 'E02') {
    // Fresh blood runs off the axe; the rivets driven through the bone are still hot.
    guardAura(P, a.wound ?? 0, fury, flame, h, rise, alive, crowd, drip, lick, forward);
    return;
  }
  if (id === 'E04') {
    // Two throats breathe out of step: hot fog, then strings of bloody spit.
    hunterAura(wind, P, flame, h, fury, trail, duration, t, crowd, forward, side, alive, drip);
    return;
  }
  // E06: the voice is held in the gem. It leaks from the eyes, the collar and the hem of the cloak.
  sirenAura(wind, t, duration, P, flame, h, fury, trail, alive, flick, rise, lick, crowd, side, forward);
}

function auraTools(t, duration, crowd, side, wind, alive) {
  const phase = (life, seed) => (t * Math.max(1, Math.round(duration / life)) + noise(seed * 7.31 + 3)) % 1;
  const beat = (n, k = 0) => {
    const u = (t * Math.max(1, Math.round(duration * n)) + k) % 1;
    return Math.exp(-1 * ((u - 0.12) / 0.07) ** 2) + 0.62 * Math.exp(-1 * ((u - 0.34) / 0.09) ** 2);
  };
  const flick = (seed, n = 7) =>
    0.72 +
    0.28 *
      Math.sin(6.2832 * t * Math.round((duration * n) / 6.2832) + seed * 2.4) *
      Math.cos(6.2832 * t * Math.round((duration * n) / 3.7) + seed);
  const count = (n) => (crowd ? Math.ceil(n * 0.4) : n);
  const floor = (p) => groundY(p.x, p.z);
  // Rising matter: embers or wisps that leave a point and lean with the wind of the march.
  const rise = risingMist(count, phase, side, wind);
  // Falling matter: a bead swells on the lip, then drops under gravity and rings the ground.
  const drip = bloodDrop(phase, floor, alive, crowd);
  const flame = (p, r, gain, c, hot, seed) => {
    const g = gain * alive * flick(seed);
    fx.spark(p, r * 1.9, 0.2 * g, c);
    fx.spark(p, r * 0.62, 0.85 * g, c);
    fx.spark(p, r * 0.2, 1.5 * g, hot);
  };
  return { count, phase, flame, rise, beat, flick, drip };
}

function furyAt(id, index, t) {
  const hit =
    id === 'E06' ? 0.383 : id === 'F04' ? (index === 3 ? 0.465 : 0.38) : id === 'F06' && index === 3 ? 0.4 : 0.46;
  const fury =
    index === 2 || index === 3 ? bell(t, 0.05, hit - 0.1, hit + 0.02, hit + 0.34) * (index === 3 ? 1 : 0.62) : 0;
  return fury;
}

function risingMist(count, phase, side, wind) {
  return (p, n, reach, size, life, seed, draw) => {
    for (let i = 0; i < count(n); i++) {
      const u = phase(life * (0.8 + 0.4 * noise(i + seed)), i + seed);
      const g = noise(i * 3 + seed);
      const w = 6.2832 * (g + u * 0.55);
      const q = p
        .clone()
        .addScaledVector(side, (Math.sin(w) * (0.06 + 0.22 * u) + 0.1 * (g - 0.5)) * reach)
        .addScaledVector(wind, u * u * reach * 0.8);
      q.y += reach * (u * (0.75 + 0.5 * g));
      draw(q, u, size * (0.6 + 0.8 * g), i);
    }
  };
}

function bloodDrop(phase, floor, alive, crowd) {
  return (p, seed, life, size, c, wet = 0.8) => {
    const u = phase(life, seed);
    const hang = 0.44;
    const y = floor(p);
    if (u < hang) {
      const s = ease(u / hang);
      fx.drop(p.clone().add(vector(0, -size * s * 1.3, 0)), size * (0.35 + 0.65 * s) * alive, 0.05, c);
      return;
    }
    const secs = (u - hang) * life;
    const drop = 4.9 * secs * secs;
    const q = p.clone();
    q.y -= drop + size;
    if (q.y > y + 0.04) {
      fx.fling(q, vector(0, -1, 0), size * 0.8 * alive, 1.5 + Math.min(3, secs * 9), c);
      return;
    }
    const since = secs - Math.sqrt(Math.max(0, p.y - y) / 4.9);
    if (since < 0.3)
      for (let i = 0; i < (crowd ? 2 : 4); i++) {
        const w = i * 2.399 + seed;
        const v = since / 0.3;
        fx.drop(
          vector(p.x + Math.sin(w) * size * 7 * v, y + 0.05 + size * 9 * v * (1 - v), p.z + Math.cos(w) * size * 7 * v),
          size * 0.55 * (1 - v) * alive * wet,
          v,
          c,
        );
      }
  };
}

function lickFlame(wind, count, phase, side, alive) {
  return (p, n, long, wide, life, seed, c, lean = wind) => {
    for (let i = 0; i < count(n); i++) {
      const u = phase(life * (0.8 + 0.4 * noise(i + seed)), i + seed);
      const g = noise(i * 5 + seed);
      tongue(
        p.clone().addScaledVector(side, (g - 0.5) * wide * 0.7),
        long * (0.65 + 0.6 * g),
        wide,
        u,
        seed + i * 3.7,
        ink(c, alive),
        lean,
      );
    }
  };
}

function bodyTrail(lick, duration, t, side, crowd, alive) {
  return (p, back, r, c, gain, seed) => {
    lick(p, 2, r * 7.5, r * 3.6, 0.7, seed * 3 + 40, ink(c, 0.85 * gain), back.clone().multiplyScalar(1.5));
    for (let j = 0; j < 1; j++) {
      const turns = Math.round(duration * 1.7);
      const f = (u) =>
        p
          .clone()
          .addScaledVector(back, u * r * (6.5 + 2 * j))
          .add(vector(0, r * (2.6 * u * u + 0.8 * u * Math.sin(6.2832 * (t * turns - u * 0.9) + seed + j * 2)), 0))
          .addScaledVector(side, r * 0.8 * u * Math.sin(6.2832 * (t * turns - u * 0.7) + seed * 1.7 + j * 3));
      curve(f, 0, 1, crowd ? 3 : 7, r * (0.95 - 0.4 * j), ink(c, (1.35 - 0.5 * j) * gain * alive), 0, 0.96);
    }
  };
}

export { auraPoints, BILE, GOLD, oakAura, SOOT, SOUL };
