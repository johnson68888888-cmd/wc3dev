//! Souls drawn into the vortex and released when it bursts.
use super::*;

/// When soul `i` sets out and how long it flies.
fn flight(i: i32) -> (f32, f32) {
    let f = i as f32 / (SOULS - 1) as f32;
    let wave = (i / 12) as f32 / 5.;
    let end = DRAW + 0.51 + (BURST - DRAW - 0.78) * (0.77 * (1. - (1. - f).powf(1.48)) + 0.23 * wave);
    let long = 0.51 - 0.21 * f + 0.069 * (2.4 * i as f32).sin();
    (end - long, long)
}
impl Rift<'_, '_> {
    /// The heart grows with every soul it swallows and is crushed before it bursts.
    pub(super) fn feed(&self, k: &mut Kit) {
        let (t, age, h) = (self.t, self.age, self.heart);
        if (0. ..0.46).contains(&age) {
            k.vision(Vision::Rupture, [h[0], h[1], h[2], 8.5, age, 0., 0., 0.])
        }
        let eaten = |i: i32| {
            let (start, long) = flight(i);
            ease((t - start - long + 0.045) / 0.09)
        };
        let fed = (0..SOULS).map(eaten).sum::<f32>() / SOULS as f32;
        let crush = ease((age + 0.215) / 0.174);
        let r = (0.34 + 1.94 * fed) * (1. - 0.79 * crush) * ease((t - DRAW + 0.21) / 0.43);
        if age >= 0. || r <= 0.008 {
            return;
        }
        k.vision(Vision::Orb, [h[0], h[1], h[2], r, t, fed, crush, 0.]);
        k.light(h, [0.138, 0.089, 0.97], 24. * r * r, 8.9);
        if t >= DRAW - 0.05 {
            for j in (0..SOULS).step_by(if k.solo { 1 } else { 3 }) {
                self.swallow(k, j)
            }
        }
    }
    pub(super) fn swallow(&self, k: &mut Kit, n: i32) {
        let (h, j) = (self.heart, n as f32);
        let (start, long) = flight(n);
        let u = (self.t - start) / long;
        if u <= 0. || u >= 1.07 {
            return;
        }
        let seed = noise(j + 118.);
        let turn = j * 2.399 + seed * 0.86;
        let range = REACH * (0.68 + 0.32 * noise(j + 71.));
        let path = |f: f32| {
            let v = sat(u - f * 0.39);
            let d = 1. - v * v;
            let a = turn + v * (0.51 + noise(j + 23.) * 1.14);
            let low = (h[1] - self.land[1] - 0.15) * (1. - v) * (1. - v);
            let y = (0.57 + seed * 2.79) * (v * PI).sin() - low;
            add(h, [a.cos() * range * d, y, a.sin() * range * d])
        };
        let head = path(0.);
        let power = bell(u, 0., 0.16, 0.81, 1.07);
        let size = power * (0.105 + 0.23 * seed);
        let c = if n % 4 == 0 { [0.52, 0.21, 1.39] } else { [0.097, 0.68, 1.13] };
        k.plume(Sheet::Breath, paint(j, 0.19, ink(c, 0.94 * power)), 10, &path, &|f| size * (1.35 - f));
        k.spark(head, size, 1.61 * power, c, 1.);
        // Each fourth trail carries a struggling silhouette.
        if k.solo && n % 4 == 1 {
            let high = (0.98 + 0.59 * seed) * bell(u, 0., 0.18, 0.68, 0.91);
            let turned = [self.yaw() + 1.82 + turn.sin(), -0.36 - 0.5 * u, 0.62 * turn.sin() + 0.4 * (7. * u).sin()];
            k.ghost(head, high, 1.07 + 0.49 * u, turned, 0.19 + 0.54 * u + 0.11 * seed)
        }
        if n % 3 == 0 {
            k.vapour(path(0.49), size * 1.81, j, 0.39, [0.077, 0.21, 0.46])
        }
    }
    pub(super) fn yaw(&self) -> f32 {
        self.b.forward[0].atan2(self.b.forward[2])
    }
    /// The soul of everybody the vortex holds is torn from the body, and flees when the heart bursts.
    pub(super) fn lost(&self, k: &mut Kit, prey: &[Prey]) {
        let (t, h) = (self.t, self.heart);
        let burst = t - BURST;
        if t < DRAW || burst > 1.28 {
            return;
        }
        let within = |v: &&Prey| far(self.b.low([v.p.0, 0., v.p.1], 0.062), self.land) <= REACH;
        for (n, v) in prey.iter().filter(within).take(5).enumerate() {
            let j = n as f32;
            let u = sat((t - DRAW - 0.173 * j) / (0.81 + 0.036 * (n % 3) as f32));
            let away = (burst - 0.048 * j) / (0.82 + 0.065 * j);
            if u <= 0. || u >= 1. && (away <= 0. || away >= 1.) {
                continue;
            }
            let life = if burst < 0. { bell(u, 0., 0.13, 0.68, 0.94) } else { bell(away, 0., 0.12, 0.49, 1.) * 0.72 };
            if life < 0.015 {
                continue;
            }
            let q = self.b.low([v.p.0, 0., v.p.1], 0.57);
            let turn = j * 2.399 + 0.32;
            let path = |f: f32| {
                let w = (f * PI).sin();
                if burst >= 0. {
                    let run = (1. - (1. - f) * (1. - f)) * (4.1 + 0.35 * j);
                    return add(h, [turn.sin() * run, f * (3. + j * 0.37) + 1.48 * w, turn.cos() * run]);
                }
                let a = turn + f * 1.6;
                let z = [-0.72, 1.27, -0.26, 0.72, 1.25][n] + a.cos() * 0.38;
                add(
                    mix(q, h, ease((f - 0.31) / 0.69)),
                    [a.sin() * w * 1.65, w * (1.82 + 1.14 * (n % 3) as f32), z * w * 2.13],
                )
            };
            let phase = if burst < 0. { u } else { away };
            let (at, w) = (path(phase), ease((u - 0.38) / 0.62));
            let turned =
                [self.yaw() + 1.75 + (t * 4.4 + turn).sin() * 0.62, -0.21 - 0.47 * w, 0.45 * (t * 5.2 + turn).sin()];
            k.ghost(at, 1.64 * life, 1. + 0.32 * phase, turned, 0.12 + 0.63 * phase + 0.069 * (11. * t + j).sin());
            let long = if burst < 0. { 0.48 } else { 0.19 };
            let tail = |f: f32| path((phase - f * long).max(0.));
            k.plume(Sheet::Breath, paint(11. + j, 0.25, [0.11, 0.51, 1.18]), 15, &tail, &|f| life * (0.68 - 0.63 * f));
            if burst < 0. {
                k.trail(&|f| path(f * u), 13, 0.047, [0.25, 0.81, 1.25], 0.31);
                k.vapour(q, 0.98 * life, j, 0.29 + 0.55 * u, [0.113, 0.38, 0.64])
            }
            k.spark(at, 0.86 * life, 0.6, [0.16, 0.82, 1.], 1.)
        }
    }
    /// A spectral fan on either side of the spine. The living animal has no wings.
    pub(super) fn wings(&self, k: &mut Kit, spread: f32) {
        if spread < 0.01 {
            return;
        }
        let (b, t) = (self.b, self.t);
        let root = b.anchor("Back0");
        let count = k.many(9, 5);
        for (sign, c) in [(-1f32, [0.53, 0.063, 1.]), (1., [0.147, 0.25, 0.94])] {
            for n in 0..count {
                let j = n as f32;
                let v = j / (count - 1) as f32;
                let arc = |f: f32| {
                    let beat = (3.1 * t - 0.86 * f).sin();
                    let s = (f * PI).sin();
                    let along = -(2.88 + 1.64 * v) * f - 0.58 * s - 0.36 * (v * 14.).sin() * f;
                    let out = sign * spread * ((6.21 - 2.66 * v) * f + 0.22 * beat * s);
                    let up = f * (4.31 - 5.18 * v) + 1.28 * s + 0.32 * f * beat + 0.19 * (v * 19.).sin() * f;
                    let q = add(add(root, mul(b.forward, along * spread)), mul(b.side, out));
                    [q[0], q[1] + spread * up, q[2]]
                };
                let power = spread * (1. - 0.64 * v);
                let life = 0.31 + 0.15 * (t * 4. + j).sin();
                let wide = |f: f32| spread * (0.28 + (f * PI).sin() * 0.97);
                k.plume(Sheet::Tongue, paint(5. + j, life, ink(c, 0.47 * power)), 13, &arc, &wide);
                if n % 2 == 0 {
                    let edge = |f: f32| 0.21 * spread * (1. - f * f);
                    k.plume(Sheet::Breath, paint(j, 0.26, ink(c, power * 0.61)), 15, &arc, &edge)
                }
                k.spark(arc((noise(j + 2.) + t * 0.64).fract()), 0.11, 1.59 * power, c, 1.)
            }
        }
    }
    pub(super) fn blast(&self, k: &mut Kit) {
        let (h, p, age, b) = (self.heart, self.land, self.age, self.b);
        const R: f32 = 3.24;
        pulse(k, h, [0.53, 0.33, 1.], [0.3, 0.127, 1.], 5.4 * (-age * 9.).exp(), 4.91);
        if age < 0.41 {
            let c = [1.38, 0.93, 2.25];
            k.plume(Sheet::Breath, paint(4., age / 0.41, c), 11, &|f| mix(h, p, f), &|f| 1.23 + 1.25 * f)
        }
        k.spray(h, age / 0.54, b.forward, 8.31, [0.45, 0.3, 1.], Spray::Spark.scatter(71, 75));
        k.debris(p, R, age, 93, 0.03, true);
        k.strike(p[0], p[2], R, 0.86, 1. - ease((age - 0.52) / 1.23));
        for j in 0..if age < 0.52 { k.many(49, 17) } else { 0 } {
            let j = j as f32;
            let a = j * 2.399 + noise(j) * 0.28;
            let u = age / (0.24 + 0.28 * noise(j + 85.));
            if u >= 1. {
                continue;
            }
            let way = unit([a.sin(), noise(3. * j + 23.) * 1.56 - 0.69, a.cos()]);
            let q = add(h, mul(way, (1. - (1. - u).powi(3)) * (3.75 + 4.9 * noise(j + 66.))));
            let g = (1. - u) * (1. - u);
            if q[1] > k.floor(q[0], q[2]) {
                let c = ink([0.44, 0.67, 1.28], 2.1 * g);
                k.streak(q, way, [(1.19 + 1.93 * noise(j)) * g, 0.037 + 0.112 * g], u, c, j + 15.)
            }
        }
        for n in 0..if age <= 1.56 { k.many(21, 9) } else { 0 } {
            let j = n as f32;
            let u = age / (0.52 + noise(j + 69.) * 0.89);
            if u >= 1. {
                continue;
            }
            let (x, z) = (2.399 * j).sin_cos();
            let r = 3.15 + 3.96 * noise(j + 88.);
            let arc = |f: f32| {
                let v = (u - f * 0.37).max(0.);
                let run = r * (1. - (1. - v).powi(3));
                let up = (v * PI).sin() * (1.48 + 2.21 * noise(j + 18.));
                add(mix(h, p, v), [x * run, up, z * run])
            };
            let c = if n % 3 > 0 { [0.26, 0.53, 1.12] } else { [0.63, 0.083, 1.31] };
            let g = 1. - ease((u - 0.42) / 0.58);
            let wide = |f: f32| 0.52 * (1. - f) * g + 0.039;
            k.plume(Sheet::Tongue, paint(j, 0.24 + u * 0.51, ink(c, 1.36 * g)), 13, &arc, &wide);
            k.spark(arc(0.), 0.27, 1.47 * g, c, 1.);
            k.vapour(arc(0.), 0.91 + u, j + 12., u, [0.127, 0.057, 0.23])
        }
    }
}
