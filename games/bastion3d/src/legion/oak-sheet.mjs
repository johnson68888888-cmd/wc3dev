// Horde combat • oak-sheet

import { fbm, snoise, spellFamily, sstep } from '@wc3dev/render';
import { attribute, mix as blend, smoothstep as step, vec3 as v3, vec4 as v4 } from 'three/tsl';
import * as T from 'three/webgpu';
import { camera } from '../render/render.ts';
import { vector } from './geometry.mjs';

const SLASH = 0;
const TONGUE = 1;
const WAVE = 2;
const BREATH = 3;

function sheetInk(time) {
  const a = attribute('aAt', 'vec4');
  const b = attribute('aInk', 'vec4');
  const s = a.x;
  const v = a.y;
  const kind = a.z;
  const seed = a.w;
  const tint = b.xyz;
  const u = b.w;
  const x = v.mul(2).sub(1).abs();
  // One pair of noise samples serves every kind; only the coordinates differ.
  const slash = v3(v.mul(6.5).add(seed), s.mul(1.7).add(seed.mul(3.1)), seed);
  const tongue = v3(v.mul(2.5).add(seed), s.mul(2).sub(u.mul(3.2)), seed.mul(1.7));
  const wave = v3(s.mul(8).add(seed), v.mul(1.3).sub(u.mul(2.4)), seed);
  const breath = v3(v.mul(2.9).add(seed), s.mul(3.1).sub(time.mul(5.5)), seed);
  const at = kind
    .lessThan(0.5)
    .select(slash, kind.lessThan(1.5).select(tongue, kind.lessThan(2.5).select(wave, breath)))
    .toVar();
  const n = fbm(at).toVar();
  const m = snoise(at.mul(2.1)).toVar();
  // The face of the blow: streaks run along the swing, the tail tears apart, the outer edge is hottest.
  const left = s.oneMinus();
  const torn = step(0, 0.55, left.mul(1.3).sub(0.3).add(n.mul(0.62)).sub(u.mul(1.1)));
  const face = step(0, 0.9, v)
    .pow(1.4)
    .mul(sstep(1, 0.95, v))
    .mul(torn)
    .mul(left);
  const lip = step(0.8, 0.945, v)
    .mul(sstep(1, 0.965, v))
    .mul(step(0.02, 0.42, left.add(n.mul(0.25)).sub(u)));
  const cut = v4(
    tint
      .mul(face.mul(0.95).add(lip.mul(1.35)))
      .add(blend(tint, v3(1), 0.55).mul(lip).mul(left.pow(3)).mul(u.oneMinus()).mul(1.1)),
    face.mul(0.34),
  );
  // Fire: narrow at the foot, licking up, eaten away from the tip.
  const heat = x.oneMinus().mul(1.25).mul(s.mul(-0.7).add(1)).add(n.mul(0.62)).add(m.mul(0.17)).sub(s.mul(0.55));
  const body = step(0.24, 0.72, heat)
    .mul(step(0, 0.1, s))
    .mul(sstep(1, 0.8, x))
    .mul(sstep(1, 0.82, s));
  const core = step(0.7, 1.15, heat);
  const life = step(0, 0.16, u).mul(sstep(1, 0.45, u));
  const { fire, front, blow } = sheetColor(tint, body, core, life, s, u, v, n, m, x);
  return kind.lessThan(0.5).select(cut, kind.lessThan(1.5).select(fire, kind.lessThan(2.5).select(front, blow)));
}

class SheetPool {
  constructor(time, max = 5200, shader = sheetInk) {
    const g = new T.BufferGeometry();
    const make = (name, size) => {
      const a = new T.BufferAttribute(new Float32Array(max * size), size).setUsage(T.DynamicDrawUsage);
      g.setAttribute(name, a);
      return a;
    };
    this.position = make('position', 3);
    this.at = make('aAt', 4);
    this.ink = make('aInk', 4);
    this.index = new T.BufferAttribute(new Uint16Array(max * 3), 1).setUsage(T.DynamicDrawUsage);
    g.setIndex(this.index);
    const mat = spellFamily({ sheet: () => shader(time) }).sheet({ t: 0, seed: 0 });
    mat.polygonOffset = false;
    this.mesh = new T.Mesh(g, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
    this.max = max;
    this.n = this.i = 0;
    g.setDrawRange(0, 0);
    this.mesh.visible = false;
  }
  /** A strip of `count` spans; `edge(f)` gives its two sides at `f` 0..1 from the head to the tail. */
  strip(kind, seed, u, c, count, edge) {
    if (u >= 1 || this.n + 2 * count + 2 > this.max) return;
    for (let j = 0; j <= count; j++) {
      const f = j / count;
      const pair = edge(f);
      for (let k = 0; k < 2; k++) {
        const o = this.n++;
        const p = pair[k];
        this.position.setXYZ(o, p.x, p.y, p.z);
        this.at.setXYZW(o, f, k, kind, seed);
        this.ink.setXYZW(o, c[0], c[1], c[2], u);
        if (j < count && !k) {
          const q = this.index.array;
          q[this.i++] = o;
          q[this.i++] = o + 1;
          q[this.i++] = o + 2;
          q[this.i++] = o + 1;
          q[this.i++] = o + 3;
          q[this.i++] = o + 2;
        }
      }
    }
  }
  /** The same along a line, turned about it to face the camera. */
  plume(kind, seed, u, c, count, path, width) {
    const look = vector();
    const along = vector();
    this.strip(kind, seed, u, c, count, (f) => {
      const p = path(f);
      const d = 0.5 / count;
      along.copy(path(Math.min(1, f + d))).sub(path(Math.max(0, f - d)));
      look
        .copy(camera.position)
        .sub(p)
        .cross(along)
        .normalize()
        .multiplyScalar(width(f) * 0.5);
      return [p.clone().sub(look), p.clone().add(look)];
    });
  }
  end() {
    const g = this.mesh.geometry;
    this.mesh.visible = this.i > 0;
    g.setDrawRange(0, this.i);
    for (const [a, n] of [
      [this.position, this.n * 3],
      [this.at, this.n * 4],
      [this.ink, this.n * 4],
      [this.index, this.i],
    ]) {
      a.clearUpdateRanges();
      if (n) {
        a.addUpdateRange(0, n);
        a.needsUpdate = true;
      }
    }
    this.n = this.i = 0;
  }
}

export { BREATH, SheetPool, SLASH, TONGUE, WAVE };

function sheetColor(tint, body, core, life, s, u, v, n, m, x) {
  const fire = v4(
    tint
      .mul(body.mul(0.95))
      .add(blend(tint, v3(1), 0.42).mul(core).mul(body).mul(0.95))
      .mul(life),
    body.mul(life).mul(0.42),
  );
  // Sound: a sharp leading edge with a ragged veil dragged behind it, open at both ends.
  const ends = step(0, 0.3, s)
    .mul(sstep(1, 0.7, s))
    .mul(u.oneMinus());
  const rim = step(0.7, 0.92, v.add(n.mul(0.13))).mul(sstep(1, 0.95, v));
  const veil = v
    .mul(v)
    .mul(step(-0.12, 0.5, n.add(m.mul(0.3))))
    .mul(sstep(1, 0.93, v));
  const front = v4(tint.mul(rim.mul(1.25).add(veil.mul(0.62))).mul(ends), rim.mul(0.22).add(veil.mul(0.3)).mul(ends));
  // Breath: a hot heart inside a boiling, darkening sheath.
  const jet = x.oneMinus().mul(1.5).add(n.mul(0.72)).add(m.mul(0.22)).sub(s.mul(0.22)).sub(u.mul(1.5));
  const sheath = step(0.3, 0.75, jet)
    .mul(sstep(1, 0.82, x))
    .mul(sstep(1, 0.86, s.add(n.mul(0.1))))
    .mul(step(0, 0.04, s));
  const heart = step(0.95, 1.6, jet);
  const blow = v4(
    tint.mul(sheath.mul(sheath).mul(0.95)).add(blend(tint, v3(1), 0.38).mul(heart).mul(sheath).mul(1.05)),
    sheath.mul(0.62),
  );
  return { fire, front, blow };
}
