// What a legion troop's skill leaves on the field: pools that smoke, ghost fires that fall one by one.
import { groundY } from '../world/heights.ts';
import { ease, ink, lightHex, tones, vector } from './geometry.mjs';
import { curve, fx, halo, spray } from './oak-fx.mjs';
import { active, noise } from './stage.mjs';

const LAST_TICK = 2.9;
const FALL = 0.5;

function wisp(p, left) {
  const c = tones.U06;
  if (left > FALL + 0.45) return;
  const land = vector(p.x, groundY(p.x, p.z) + 0.1, p.z);
  if (left <= 0) {
    halo(land, 1.1, c, 1.8 * Math.exp(left * 9));
    spray(land, -left / 0.5, vector(0, 1, 0), 1.5, c, 7, 'spark', 26);
    return;
  }
  const seed = (p.x * 7 + p.z * 3) % 6.28;
  const path = (k) => {
    const up = Math.min(1, k / FALL);
    const q = land.clone();
    q.x += Math.sin(seed + k * 7) * 0.6 * up;
    q.z += Math.cos(seed + k * 7) * 0.6 * up;
    q.y += 3.1 * (k < FALL ? up * up : 1);
    return q;
  };
  const show = ease((FALL + 0.45 - left) / 0.25);
  const q = path(left);
  halo(q, 0.42 * show, c, 1.5);
  curve((f) => path(left + 0.3 * f), 0, 1, 8, 0.2 * show, ink(c, 1.5), 0, 0.95);
  fx.light(q, lightHex.U06, 3 * show, 4);
}

/** A shallow slick that spreads, breathes and spits; flat on the ground, so men stand in it. */
function pool(p, age, fade, solo) {
  const open = ease(age / 0.35) * fade;
  const r = p.r * open;
  const y = groundY(p.x, p.z);
  fx.ground.strike(p.x, p.z, p.r * 0.85, 0.4, fade);
  for (let k = 0; k < 3; k++) {
    // several flat lobes keep its edge from being a circle
    const a = k * 1.7 + p.x;
    const off = k ? 0.42 * r : 0;
    const w = r * (k ? 0.52 : 0.72) * (1 + 0.03 * Math.sin(age * 5 + k * 2));
    fx.props.venom.push(p.x + Math.cos(a) * off, y + 0.01, p.z + Math.sin(a) * off, w, 0.22, w, a, 0, 0, 0.95);
  }
  for (let i = 0; i < (solo ? 14 : 6); i++) {
    const v = (noise(i + 3) + age * (0.8 + 0.5 * noise(i))) % 1;
    const a = i * 2.399;
    const rho = r * (0.2 + 0.7 * noise(i + 5));
    const q = vector(p.x + Math.cos(a) * rho, y + 0.1 + v * 0.8, p.z + Math.sin(a) * rho);
    fx.vapour(q, (0.35 + 0.7 * v) * open, i + 4, 0.1 + 0.85 * v, [0.2, 0.3, 0.045]);
    if (i % 2) fx.drop(vector(q.x, y + 0.12 + 1.6 * v * (1 - v), q.z), 0.09 * open, v, [0.285, 0.42, 0.02]);
  }
  fx.light(vector(p.x, y + 0.5, p.z), lightHex.U02, 2.2 * fade, 4);
}

function drawAftermath(list, now) {
  const solo = active.length < 5;
  for (const p of list) {
    if (p.kind === 'wisp') wisp(p, p.time - now);
    if (p.kind !== 'pool' || p.time - p.from < LAST_TICK) continue;
    pool(p, now - p.from, 1 - ease((now - p.time) / 0.45), solo);
  }
}

export { drawAftermath };
