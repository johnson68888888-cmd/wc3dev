// procedural building / prop kit. Collects geometry per material and merges it into one mesh per material.
//
//   const k = Kit({ wood, planks, stone, rock, plaster, roof, thatch, dark, glow, metal, cloth });   // palette
//   k.foundation({ w: 3, d: 3 }); k.walls({ w: 2.6, d: 2.2, h: 1.8, y: 0.4 }); k.gable({ w: 2.6, d: 2.2, h: 1.4, y: 2.2 });
//   const group = k.build();          // THREE.Group, one Mesh per material
//
// Every material argument (`mat`, `frame`, `glass` ...) is either a THREE.Material or a palette key string.
// Coordinates: y up, building centred on x=z=0, front faces +z. `ry` rotates a part around y.
import * as THREE from 'three';
import { rng } from '@wc3dev/core';
import { beamGeo, blobGeo, lumpy, merge, prismGeo, roughBox, twoSided, xf } from '@wc3dev/procgeo';
export function Kit(pal = {}) {
  const parts = new Map();
  const mat = (m) => {
    const r = typeof m === 'string' ? pal[m] : m;
    if (!r) throw new Error('Kit: no material ' + m);
    return r;
  };
  const rot = (p, ry) =>
    ry ? [p[0] * Math.cos(ry) + p[2] * Math.sin(ry), p[1], -p[0] * Math.sin(ry) + p[2] * Math.cos(ry)] : p;
  const k = {
    P: pal,
    put(m, geo) {
      m = mat(m);
      if (!parts.has(m)) parts.set(m, []);
      parts.get(m).push(geo);
      return k;
    },
    // ---- primitives
    box(m, w, h, d, p, r = [0, 0, 0], amt = 0.02) {
      return k.put(m, xf(roughBox(w, h, d, amt, 2, p[0] * 3 + p[2]), p, r));
    },
    cyl(m, r0, r1, h, p, r = [0, 0, 0], seg = 8) {
      return k.put(m, xf(new THREE.CylinderGeometry(r0, r1, h, seg), p, r));
    },
    cone(m, rr, h, p, seg = 10, r = [0, 0, 0]) {
      return k.put(m, xf(new THREE.ConeGeometry(rr, h, seg), p, r));
    },
    roof(m, w, h, d, p, r = [0, 0, 0], over = 0.3) {
      return k.put(m, xf(prismGeo(w, h, d, over), p, r));
    },
    beam(m, a, b, w = 0.12, h = w, amt = 0.01) {
      return k.put(m, beamGeo(a, b, w, h, amt));
    },
    geo(m, g, p = [0, 0, 0], r = [0, 0, 0], s = 1) {
      return k.put(m, xf(g, p, r, s));
    },
    // ---- structure
    // ring of irregular stone blocks under a w x d footprint, height h
    foundation({ w, d, h = 0.4, y = 0, x = 0, z = 0, mat: m = 'rock', block = 0.55, seed = 1 } = {}) {
      const R = rng(seed);
      const run = (len, place) => {
        let s = -len / 2;
        while (s < len / 2 - 0.05) {
          const l = Math.min(len / 2 - s, block * (0.7 + 0.6 * R()));
          place(s + l / 2, l);
          s += l;
        }
      };
      k.box(m, w - 0.3, h * 0.9, d - 0.3, [x, y + h * 0.45, z], [0, 0, 0], 0.01);
      run(w, (c, l) => {
        for (const sz of [-1, 1])
          k.box(
            m,
            l - 0.03,
            h * (0.9 + 0.2 * R()),
            0.32,
            [x + c, y + h / 2, z + sz * (d / 2 - 0.14)],
            [0, (R() - 0.5) * 0.06, 0],
            0.035,
          );
      });
      run(d - 0.56, (c, l) => {
        for (const sx of [-1, 1])
          k.box(
            m,
            0.32,
            h * (0.9 + 0.2 * R()),
            l - 0.03,
            [x + sx * (w / 2 - 0.14), y + h / 2, z + c],
            [0, (R() - 0.5) * 0.06, 0],
            0.035,
          );
      });
      return k;
    },
    // infill walls (box) + timber frame: corner posts, sill and top plates, mid rail, diagonal braces on every face
    walls({ w, d, h, y = 0, mat: m = 'plaster', frame = 'wood', post = 0.16, braces = true, rail = true } = {}) {
      k.box(m, w - 0.04, h, d - 0.04, [0, y + h / 2, 0], [0, 0, 0], 0.012);
      if (!frame) return k;
      const hw = w / 2,
        hd = d / 2,
        t = post;
      for (const sx of [-1, 1])
        for (const sz of [-1, 1]) k.box(frame, t, h + 0.04, t, [sx * hw, y + h / 2, sz * hd], [0, 0, 0], 0.01);
      for (const yy of [y + t / 2, y + h - t / 2].concat(rail ? [y + h * 0.5] : [])) {
        for (const sz of [-1, 1]) k.box(frame, w + t, t * 0.8, t * 0.7, [0, yy, sz * (hd + 0.01)], [0, 0, 0], 0.01);
        for (const sx of [-1, 1]) k.box(frame, t * 0.7, t * 0.8, d + t, [sx * (hw + 0.01), yy, 0], [0, 0, 0], 0.01);
      }
      if (braces) {
        const yb = y + (rail ? h * 0.5 : h - t);
        for (const sz of [-1, 1])
          for (const sx of [-1, 1])
            k.beam(
              frame,
              [sx * (hw - t), y + t, sz * (hd + 0.02)],
              [sx * (hw - Math.min(w * 0.3, h * 0.45)), yb, sz * (hd + 0.02)],
              t * 0.6,
              t * 0.6,
            );
        for (const sx of [-1, 1])
          for (const sz of [-1, 1])
            k.beam(
              frame,
              [sx * (hw + 0.02), y + t, sz * (hd - t)],
              [sx * (hw + 0.02), yb, sz * (hd - Math.min(d * 0.3, h * 0.45))],
              t * 0.6,
              t * 0.6,
            );
      }
      return k;
    },
    // gable roof: two sloped slabs with thickness and overhang, ridge beam, gable-end triangles, optional rafter tails.
    // Before ry the ridge runs along z: w = span across the two slopes (x), d = length along the ridge (z).
    gable({
      w,
      d,
      h,
      y,
      x = 0,
      z = 0,
      ry = 0,
      mat: m = 'roof',
      end = null,
      ridge = 'wood',
      thick = 0.12,
      over = 0.35,
      rafters = true,
    } = {}) {
      const half = w / 2 + over,
        len = Math.hypot(half, h * (half / (w / 2))),
        ang = Math.atan2(h, w / 2),
        L = d + over * 2;
      for (const s of [-1, 1]) {
        const cx = s * (half / 2),
          cy = y + h - (half / 2) * Math.tan(ang) + thick / 2;
        k.box(
          m,
          len,
          thick,
          L,
          rot([cx, cy, 0], ry).map((v, i) => v + (i === 0 ? x : i === 2 ? z : 0)),
          [0, ry, -s * ang],
          0.02,
        );
        if (rafters)
          for (let i = 0; i <= Math.round(L / 0.6); i++) {
            const zz = -L / 2 + 0.08 + (i * (L - 0.16)) / Math.round(L / 0.6);
            const a = rot([s * (w / 2 - 0.05), y + 0.04, zz], ry),
              b = rot([s * (half + 0.02), y + h - (half + 0.02) * Math.tan(ang) - 0.04, zz], ry);
            k.beam(
              'wood' in pal ? 'wood' : m,
              [a[0] + x, a[1], a[2] + z],
              [b[0] + x, b[1], b[2] + z],
              0.07,
              0.09,
              0.005,
            );
          }
      }
      if (ridge) {
        const a = rot([0, y + h + 0.06, -L / 2 - 0.05], ry),
          b = rot([0, y + h + 0.06, L / 2 + 0.05], ry);
        k.beam(ridge, [a[0] + x, a[1], a[2] + z], [b[0] + x, b[1], b[2] + z], 0.16, 0.14);
      }
      if (end)
        for (const s of [-1, 1]) {
          const g = prismGeo(w, h, 0.06, 0);
          k.geo(
            end,
            g,
            rot([0, y, s * (d / 2 - 0.03)], ry).map((v, i) => v + (i === 0 ? x : i === 2 ? z : 0)),
            [0, ry, 0],
          );
        }
      return k;
    },
    // pyramid (hip) roof over a w x w square with overhang and thickness; optional finial
    hip({ w, h, y, x = 0, z = 0, mat: m = 'roof', over = 0.3, thick = 0.1, finial = 'metal' } = {}) {
      const r = (w / 2 + over) * Math.SQRT2;
      const g = new THREE.ConeGeometry(r, h, 4).toNonIndexed();
      g.computeVertexNormals();
      k.geo(m, g, [x, y + h / 2, z], [0, Math.PI / 4, 0]);
      k.geo(m, xf(new THREE.BoxGeometry(w + over * 2, thick, w + over * 2), [0, 0, 0]), [x, y - thick / 2 + 0.01, z]);
      if (finial) {
        k.cyl(finial, 0.03, 0.05, 0.5, [x, y + h + 0.2, z], [0, 0, 0], 6);
        k.put(finial, xf(new THREE.SphereGeometry(0.07, 8, 6), [x, y + h + 0.47, z]));
      }
      return k;
    },
    // crenellated parapet around a w x d rectangle at height y
    crenels({ w, d, y, x = 0, z = 0, h = 0.45, t = 0.3, mat: m = 'stone', step = 0.7 } = {}) {
      const run = (len, f) => {
        const n = Math.max(2, Math.round(len / step));
        for (let i = 0; i < n; i += 1) if (i % 2 === 0 || i === n - 1) f(-len / 2 + ((i + 0.5) * len) / n, len / n);
      };
      run(w, (c, l) => {
        for (const s of [-1, 1]) k.box(m, l * 0.95, h, t, [x + c, y + h / 2, z + s * (d / 2 - t / 2)], [0, 0, 0], 0.03);
      });
      run(d, (c, l) => {
        for (const s of [-1, 1]) k.box(m, t, h, l * 0.95, [x + s * (w / 2 - t / 2), y + h / 2, z + c], [0, 0, 0], 0.03);
      });
      return k;
    },
    // ---- openings (p = point on the wall surface, ry = wall facing; 0 faces +z)
    window({
      p,
      ry = 0,
      w = 0.45,
      h = 0.55,
      frame = 'wood',
      glass = 'glow',
      shutters = 'planks',
      sill = true,
      bars = true,
    } = {}) {
      const at = (dx, dy, dz) => {
        const q = rot([dx, dy, dz], ry);
        return [p[0] + q[0], p[1] + q[1], p[2] + q[2]];
      };
      k.box(glass, w, h, 0.04, at(0, 0, -0.005), [0, ry, 0], 0.005);
      const f = 0.07;
      k.box(frame, w + f * 2, f, 0.09, at(0, h / 2 + f / 2, 0.02), [0, ry, 0], 0.008);
      k.box(frame, w + f * 2, f, 0.09, at(0, -h / 2 - f / 2, 0.02), [0, ry, 0], 0.008);
      for (const s of [-1, 1]) k.box(frame, f, h, 0.09, at(s * (w / 2 + f / 2), 0, 0.02), [0, ry, 0], 0.008);
      if (bars) {
        k.box(frame, 0.035, h, 0.05, at(0, 0, 0.01), [0, ry, 0], 0);
        k.box(frame, w, 0.035, 0.05, at(0, 0, 0.01), [0, ry, 0], 0);
      }
      if (sill) k.box(frame, w + 0.24, 0.06, 0.16, at(0, -h / 2 - f - 0.02, 0.06), [0, ry, 0], 0.01);
      if (shutters)
        for (const s of [-1, 1])
          k.box(
            shutters,
            w / 2 + 0.02,
            h + 0.08,
            0.04,
            at(s * (w * 0.75 + f + 0.03), 0, 0.05),
            [0, ry + s * 0.25, 0],
            0.01,
          );
      return k;
    },
    door({
      p,
      ry = 0,
      w = 0.8,
      h = 1.4,
      frame = 'wood',
      leaf = 'planks',
      step = 'rock',
      arch = false,
      double = false,
    } = {}) {
      const at = (dx, dy, dz) => {
        const q = rot([dx, dy, dz], ry);
        return [p[0] + q[0], p[1] + q[1], p[2] + q[2]];
      };
      if (double)
        for (const s of [-1, 1]) k.box(leaf, w / 2 - 0.01, h, 0.06, at((s * w) / 4, h / 2, 0.0), [0, ry, 0], 0.01);
      else k.box(leaf, w, h, 0.06, at(0, h / 2, 0.0), [0, ry, 0], 0.01);
      for (const yy of [0.25, h - 0.3])
        k.box('metal' in pal ? 'metal' : frame, w * 0.9, 0.05, 0.03, at(0, yy, 0.04), [0, ry, 0], 0);
      const f = 0.12;
      for (const s of [-1, 1])
        k.box(frame, f, h + f, 0.14, at(s * (w / 2 + f / 2), (h + f) / 2, 0.02), [0, ry, 0], 0.01);
      if (arch) k.geo(frame, new THREE.TorusGeometry(w / 2 + f / 2, f / 2, 6, 12, Math.PI), at(0, h, 0.02), [0, ry, 0]);
      else k.box(frame, w + f * 2.6, f * 1.1, 0.16, at(0, h + f / 2, 0.03), [0, ry, 0], 0.01);
      if (step) k.box(step, w + 0.5, 0.16, 0.45, at(0, -p[1] + Math.max(0.08, p[1] - 0.08), 0.24), [0, ry, 0], 0.03);
      return k;
    },
    chimney({ p, w = 0.45, h = 1.6, mat: m = 'stone', cap = 'rock' } = {}) {
      k.box(m, w, h, w, [p[0], p[1] + h / 2, p[2]], [0, 0, 0], 0.025);
      k.box(cap, w + 0.12, 0.1, w + 0.12, [p[0], p[1] + h + 0.05, p[2]], [0, 0, 0], 0.02);
      k.box('dark' in pal ? 'dark' : cap, w * 0.6, 0.02, w * 0.6, [p[0], p[1] + h + 0.105, p[2]], [0, 0, 0], 0);
      return k;
    },
    ladder({ p, h, ry = 0, w = 0.4, mat: m = 'wood', lean = 0.15 } = {}) {
      const top = rot([0, h, -h * lean], ry);
      for (const s of [-1, 1]) {
        const o = rot([(s * w) / 2, 0, 0], ry);
        k.beam(m, [p[0] + o[0], p[1], p[2] + o[2]], [p[0] + o[0] + top[0], p[1] + h, p[2] + o[2] + top[2]], 0.06, 0.06);
      }
      for (let y = 0.3; y < h - 0.1; y += 0.32) {
        const f = y / h,
          c = rot([0, 0, -h * lean * f], ry),
          a = rot([-w / 2, 0, 0], ry),
          b = rot([w / 2, 0, 0], ry);
        k.beam(
          m,
          [p[0] + c[0] + a[0], p[1] + y, p[2] + c[2] + a[2]],
          [p[0] + c[0] + b[0], p[1] + y, p[2] + c[2] + b[2]],
          0.045,
          0.045,
          0,
        );
      }
      return k;
    },
    // ---- props
    barrel({ p, r = 0.28, h = 0.75, mat: m = 'planks', hoop = 'metal' } = {}) {
      k.put(
        m,
        xf(
          new THREE.LatheGeometry(
            [0, 0.25, 0.5, 0.75, 1].map(
              (t) => new THREE.Vector2(r * (0.86 + 0.14 * Math.sin(Math.PI * t)), h * t - h / 2),
            ),
            12,
          ),
          [p[0], p[1] + h / 2, p[2]],
        ),
      );
      k.cyl('dark' in pal ? 'dark' : m, r * 0.85, r * 0.85, 0.02, [p[0], p[1] + h - 0.005, p[2]], [0, 0, 0], 12);
      for (const t of [0.15, 0.85])
        k.put(
          hoop,
          xf(
            new THREE.TorusGeometry(r * (0.86 + 0.14 * Math.sin(Math.PI * t)) + 0.006, 0.014, 4, 16),
            [p[0], p[1] + h * t, p[2]],
            [Math.PI / 2, 0, 0],
          ),
        );
      return k;
    },
    crate({ p, s = 0.6, ry = 0, mat: m = 'planks', frame = 'wood' } = {}) {
      k.box(m, s, s, s, [p[0], p[1] + s / 2, p[2]], [0, ry, 0], 0.01);
      const e = s / 2 + 0.01,
        t = 0.07;
      for (const a of [-1, 1])
        for (const b of [-1, 1]) {
          k.box(frame, t, s + 0.02, t, xfp(p, [a * (e - t / 2), s / 2, b * (e - t / 2)], ry), [0, ry, 0], 0);
          k.box(frame, s + 0.02, t, t, xfp(p, [0, s / 2 + a * (e - t / 2), b * (e - t / 2)], ry), [0, ry, 0], 0);
          k.box(frame, t, t, s + 0.02, xfp(p, [a * (e - t / 2), s / 2 + b * (e - t / 2), 0], ry), [0, ry, 0], 0);
        }
      return k;
    },
    sack({ p, s = 0.3, mat: m = 'cloth', seed = 1 } = {}) {
      return k.put(m, xf(blobGeo(lumpy(s, s * 1.2, s * 0.8, 0.15, 3, seed), 10, 8), [p[0], p[1] + s * 1.1, p[2]]));
    },
    // pile of logs lying along x (rotated by ry): rows of decreasing count
    logs({ p, n = 4, len = 2, r = 0.16, ry = 0, mat: m = 'bark', ends = 'planks' } = {}) {
      let row = 0,
        c = n;
      while (c > 0) {
        for (let i = 0; i < c; i++) {
          const o = rot([0, r + row * r * 1.75, (i - (c - 1) / 2) * r * 2.02], ry),
            q = [p[0] + o[0], p[1] + o[1], p[2] + o[2]];
          k.cyl(m, r, r * 1.05, len * (0.92 + 0.08 * Math.sin(i * 7 + row)), q, [0, ry, Math.PI / 2], 8);
        }
        row++;
        c--;
      }
      return k;
    },
    lantern({ p, glow = 'glow', frame = 'metal', post = 'wood', h = 0 } = {}) {
      if (h) k.cyl(post, 0.05, 0.06, h, [p[0], p[1] + h / 2, p[2]], [0, 0, 0], 6);
      const y = p[1] + h;
      k.box(glow, 0.14, 0.18, 0.14, [p[0], y + 0.12, p[2]], [0, 0, 0], 0);
      k.cone(frame, 0.13, 0.1, [p[0], y + 0.26, p[2]], 4, [0, Math.PI / 4, 0]);
      k.box(frame, 0.18, 0.03, 0.18, [p[0], y + 0.02, p[2]], [0, 0, 0], 0);
      return k;
    },
    // flag on a pole; cloth hangs toward +x of the pole (ry rotates)
    banner({ p, h = 3, w = 0.6, len = 1.1, ry = 0, pole = 'wood', cloth = 'cloth', top = 'metal' } = {}) {
      k.cyl(pole, 0.04, 0.05, h, [p[0], p[1] + h / 2, p[2]], [0, 0, 0], 6);
      k.put(top, xf(new THREE.ConeGeometry(0.05, 0.18, 6), [p[0], p[1] + h + 0.09, p[2]]));
      const o = rot([w / 2 + 0.03, 0, 0], ry);
      k.box(
        pole,
        0.03,
        0.03,
        w + 0.1,
        [p[0] + rot([w / 2, 0, 0], ry)[0], p[1] + h - 0.08, p[2] + rot([w / 2, 0, 0], ry)[2]],
        [0, ry + Math.PI / 2, 0],
        0,
      );
      const g = new THREE.PlaneGeometry(w, len, 4, 6),
        pp = g.attributes.position;
      for (let i = 0; i < pp.count; i++) {
        const yy = pp.getY(i);
        pp.setZ(i, 0.05 * Math.sin(pp.getX(i) * 6 + yy * 3));
        if (yy < -len / 2 + 0.01 && Math.abs(pp.getX(i)) < 0.01) pp.setY(i, yy + 0.18);
      }
      g.computeVertexNormals();
      k.put(cloth, twoSided(xf(g, [p[0] + o[0], p[1] + h - 0.1 - len / 2, p[2] + o[2]], [0, ry, 0]), 0.004));
      return k;
    },
    wheel({ p, r = 0.45, ry = 0, mat: m = 'wood', rim = 'metal' } = {}) {
      k.put(rim, xf(new THREE.TorusGeometry(r, 0.035, 5, 18), p, [0, ry, 0]));
      k.put(m, xf(new THREE.TorusGeometry(r - 0.05, 0.03, 4, 18), p, [0, ry, 0]));
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI,
          d = rot([Math.cos(a) * (r - 0.05), Math.sin(a) * (r - 0.05), 0], ry);
        k.beam(m, [p[0] - d[0], p[1] - d[1], p[2] - d[2]], [p[0] + d[0], p[1] + d[1], p[2] + d[2]], 0.04, 0.03, 0);
      }
      k.cyl(m, 0.07, 0.07, 0.14, p, [Math.PI / 2, ry, 0], 8);
      return k;
    },
    // sharpened stake standing at p (palisades, fences)
    stake({ p, h = 1.6, r = 0.12, mat: m = 'bark', tip = 0.35, seed = 0 } = {}) {
      return k.put(m, xf(stakeGeo(h, r, seed, tip), p));
    },
    // ---- output
    build(shadow = true) {
      const g = new THREE.Group();
      for (const [m, geos] of parts) {
        const me = new THREE.Mesh(merge(geos), m);
        me.castShadow = shadow;
        me.receiveShadow = true;
        g.add(me);
      }
      return g;
    },
    merged() {
      return [...parts].map(([m, geos]) => ({ mat: m, geo: merge(geos) }));
    }, // for InstancedMesh use
  };
  const xfp = (p, o, ry) => {
    const q = rot(o, ry);
    return [p[0] + q[0], p[1] + q[1], p[2] + q[2]];
  };
  return k;
}
// sharpened stake geometry, base at y=0
export function stakeGeo(h, r, seed, tip = 0.35) {
  const g = new THREE.CylinderGeometry(r * 0.9, r, h, 7, 2);
  g.translate(0, h / 2, 0);
  const t = new THREE.ConeGeometry(r * 0.9, tip, 7);
  t.translate(0, h + tip / 2, 0);
  return merge([xf(g, [0, 0, 0], [0, seed, 0]), xf(t, [0, 0, 0], [0, seed, 0])]);
}
