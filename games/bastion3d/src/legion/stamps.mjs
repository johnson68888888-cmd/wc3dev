// Drawn shapes (Kenney, CC0; cells in assets/legion/fx) for what noise cannot shape: splats, smoke, soul fire, scorch.
import { spellFamily, sstep } from '@wc3dev/render';
import { attribute, float, mix, positionLocal, smoothstep, texture, uv, vec2, vec3, vec4 } from 'three/tsl';
import * as T from 'three/webgpu';
import sheetUrl from '../assets/legion/fx/stamps.webp?url';
import { CardPool } from '../fx/cards.ts';
import { GU } from '../render/uniforms.ts';
import { cornerHeight } from '../world/corner-tex.ts';
import { groundY } from '../world/heights.ts';
import { ease } from './geometry.mjs';
import { noise } from './stage.mjs';

const SPLATS = 8;
const SMOKE = 8;
const RING = 11;
const FLAME = 12;
const TWIRL = 13;
const SCORCH = 14;
const DIRT = 15;
let pool;

/** `aSeed`: cell and its turn as a fraction; age 0..1 (a splat opens until 1 and dries until 2). */
function stampInk(map) {
  const seed = attribute('aSeed', 'vec2');
  const tint = attribute('aTint', 'vec3');
  const cell = seed.x.floor();
  const u = seed.y;
  const a = seed.x.fract().mul(6.2832);
  const p = uv().sub(0.5);
  const q = vec2(p.x.mul(a.cos()).sub(p.y.mul(a.sin())), p.x.mul(a.sin()).add(p.y.mul(a.cos())));
  const at = q.add(0.5).toVar();
  const read = (c, w) => texture(map, vec2(c.mod(4).add(w.x), float(3).sub(c.div(4).floor()).add(w.y)).div(4));
  const s = read(cell, at.clamp(0.01, 0.99)).toVar();
  const inside = sstep(0.5, 0.44, q.x.abs().max(q.y.abs()));
  // the slope toward the top of the screen, measured over a fixed part of the shape whatever the zoom
  const rise = at.dFdy().negate().toVar();
  const step = rise.div(rise.length().max(0.00001)).mul(0.026);
  const upper = read(cell, at.add(step).clamp(0.01, 0.99));
  const slope = s.z.sub(upper.z).add(s.y.sub(upper.y).mul(0.6)).toVar();
  const curd = read(float(9), at.mul(1.7).add(seed.x.fract()).fract().mul(0.7).add(0.15)).x.toVar();
  const night = mix(float(1), float(0.45), GU.uNight);
  const look = { s, slope, curd, tint, night, u, inside };
  const light = glowOf(look, cell);
  return cell
    .lessThan(SPLATS)
    .select(
      liquidOf(look),
      cell.lessThan(FLAME).select(smokeOf(look), cell.lessThan(DIRT).select(light, soilOf(look))),
    );
}

/** Spreads from its thick middle to the drawn edge, then thins: a murky body, light let through the rim, wet lips. */
function liquidOf({ s, slope, curd, tint, night, u }) {
  const high = s.y.mul(0.5).add(s.z.mul(0.5)).add(curd.sub(0.4).mul(0.16));
  const line = mix(float(0.97), float(0.45), u.min(1)).add(u.sub(1).max(0).mul(0.52)).toVar();
  const cover = smoothstep(line, line.add(0.09), high).toVar();
  const thin = sstep(line.add(0.3), line.add(0.04), high);
  const lip = smoothstep(0.1, 0.34, slope);
  const gleam = smoothstep(0.3, 0.55, slope).add(smoothstep(0.62, 0.8, curd.add(slope.mul(0.5))).mul(0.35));
  const body = tint
    .mul(mix(float(0.3), float(1.15), thin).add(curd.mul(0.55)).sub(slope.min(0).mul(-1.1)).max(0.08))
    .add(tint.mul(lip).mul(0.9))
    .add(vec3(0.5, 0.52, 0.46).mul(gleam).mul(0.55));
  return vec4(body.mul(night).mul(cover), cover.mul(mix(float(0.96), float(0.78), thin)));
}

/** Eaten from its thin places, lit from above. */
function smokeOf({ s, slope, tint, night, u, inside }) {
  const left = smoothstep(u.mul(0.62), u.mul(0.62).add(0.42), s.x)
    .mul(sstep(1, 0.5, u))
    .mul(inside);
  const puff = left.mul(smoothstep(0, 0.08, u)).mul(0.62);
  return vec4(
    tint
      .mul(slope.mul(1.3).add(0.7).add(s.x.mul(0.4)).max(0.25))
      .mul(night)
      .mul(puff),
    puff,
  );
}

/** Light: the bright lines last longest. Embers go red and then dark as they cool. */
function glowOf({ s, tint, u, inside }, cell) {
  const lit = smoothstep(u.mul(0.8), u.mul(0.8).add(0.6), s.x).mul(inside).toVar();
  const heat = lit.mul(u.oneMinus());
  const cooled = tint.mul(vec3(1, heat, heat.mul(heat)));
  const hue = cell.equal(SCORCH).select(cooled, tint);
  return vec4(hue.mul(heat).mul(lit.mul(1.2).add(0.5)), heat.mul(0.25));
}

/** Clods and grit thrown up in one burst. */
function soilOf({ s, tint, night, u, inside }) {
  const clod = smoothstep(0.25, 0.4, s.x)
    .mul(sstep(1, 0.6, u))
    .mul(inside);
  return vec4(tint.mul(s.x).mul(night).mul(clod), clod);
}

/** Splats, rings, twirls and scorch lie on the slope of the ground; the rest face the camera as they are. */
function drape() {
  const cell = attribute('aSeed', 'vec2').x.floor();
  const p = positionLocal;
  const lies = cell.lessThan(SPLATS).or(cell.equal(RING)).or(cell.equal(TWIRL)).or(cell.equal(SCORCH));
  return vec3(p.x, lies.select(cornerHeight(p.xz).add(p.y.sub(p.y.floor()).mul(0.02).add(0.06)), p.y), p.z);
}

function setupStamps(group) {
  const map = new T.TextureLoader().load(sheetUrl);
  map.anisotropy = 8;
  const mat = spellFamily({ stamp: () => stampInk(map) }).stamp({ t: 0, seed: 0 });
  mat.positionNode = drape();
  pool = new CardPool(mat, 260, 5, false, 6);
  group.add(pool.mesh);
}
const endStamps = () => pool.end();
const code = (cell, seed) => cell + 0.98 * noise(seed + 0.5);

/** Liquid lying where it fell, `r` metres about; `open` 0..1 as it runs out, `fade` 1..0 as it dries. */
function splat(p, r, seed, open, fade, rgb) {
  if (open <= 0 || fade <= 0) return;
  const y = groundY(p.x, p.z) + 0.07 + 0.012 * noise(seed);
  const cell = Math.floor(noise(seed * 3 + 1) * SPLATS);
  pool.tint(...rgb).lay(p.x, y, p.z, r * 2.3, 0, code(cell, seed), open >= 1 ? 2 - fade : open);
}

/** A splat with smaller ones thrown out round it, the outer ones later. */
function spill(p, r, seed, age, fade, rgb, more = 5) {
  splat(p, r, seed, ease(age / 0.3), fade, rgb);
  for (let i = 0; i < more; i++) {
    const a = i * 2.399 + seed;
    const far = r * (0.85 + 0.55 * noise(seed + i));
    const q = p.clone();
    q.x += Math.sin(a) * far;
    q.z += Math.cos(a) * far;
    splat(q, r * (0.16 + 0.24 * noise(seed + i + 9)), seed + i + 20, ease((age - 0.12 - 0.05 * i) / 0.14), fade, rgb);
  }
}

/** Smoke with a body, facing the camera. */
function puff(p, size, seed, u, rgb) {
  if (u <= 0 || u >= 1) return;
  pool.tint(...rgb).face(p.x, p.y, p.z, size, size, code(SMOKE + Math.floor(noise(seed) * 3), seed), u);
}

/** A light shape or thrown soil: flat on the ground when `turn` is given, otherwise facing the camera. */
function mark(cell, p, size, seed, u, rgb, turn) {
  if (u < 0 || u >= 1) return;
  pool.tint(...rgb);
  if (turn === undefined) pool.face(p.x, p.y, p.z, size, size, code(cell, seed), u);
  else pool.lay(p.x, groundY(p.x, p.z) + 0.12, p.z, size, turn, cell, u);
}

/** Bile and blood on the ground, before the light. */
const BILE = [0.14, 0.2, 0.016];
const GORE = [0.2, 0.006, 0.009];

export { BILE, DIRT, endStamps, FLAME, GORE, mark, puff, RING, SCORCH, setupStamps, spill, TWIRL };
