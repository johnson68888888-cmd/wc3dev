//! Snapping threads, falling victims and the torn remains of the cage.
use super::*;

impl Cage<'_, '_> {
    /// A thread of the cage. Once it is torn its two loose ends snap away from the same break.
    pub(super) fn sever(
        &self,
        k: &mut Kit,
        path: &dyn Fn(f32) -> P3,
        wide: f32,
        c: Hue,
        Strand { seed: j, segments: n, life }: Strand,
    ) {
        let age = self.age - noise(j + 182.) * 0.053;
        if age <= 0. {
            return thread(k, path, wide, c, life, j, n);
        }
        let u = sat(age / (0.33 + 0.24 * noise(j + 46.)));
        if u >= 1. {
            return;
        }
        let split = 0.29 + 0.42 * noise(j + 51.);
        let left = (1. - u).powi(3);
        for (a, sign) in [(0., -1.), (1., 1.)] {
            let end = |f: f32| {
                let q = path(a + (split - a) * f * left);
                let q = add(q, mul(self.b.side, sign * (u * 5.).sin() * f * 0.39));
                [q[0], q[1] + f * ((u * 5.).sin() * 0.47 - 0.77 * u * u), q[2]]
            };
            thread(k, &end, wide, c, life * (1. - u), j, (n + 1) / 2)
        }
    }
    /// Whoever was caught hangs wrapped in the middle of it, is crushed and falls.
    pub(super) fn hold(&self, k: &mut Kit, prey: &[Prey]) {
        let (t, age, b) = (self.t, self.age, self.b);
        if t < CATCH {
            return;
        }
        let wrap = ease((t - CATCH) / 0.49);
        for (n, v) in prey.iter().filter(|v| v.hung).enumerate() {
            let i = n as f32;
            let ground = b.low([v.p.0, 0., v.p.1], 0.068);
            let a = add(ground, [0., 1.01 + v.lift, 0.]);
            if age < 0.17 {
                let shell = wrap * (1. - ease(age / 0.093));
                if shell > 0.01 {
                    self.wrap(k, a, i, shell)
                }
                let off = less(ground, self.p);
                let along = |w: P3| off[0] * w[0] + off[2] * w[2];
                let base = ((along(b.side).atan2(along(b.forward)) / TAU + 1.) * self.n as f32).round() as i32;
                for j in 0..3 {
                    let e = j as f32;
                    let knot = self.arm((base + j - 1).rem_euclid(self.n), 0.78 + 0.073 * e);
                    let path = |f: f32| {
                        let w = (PI * f).sin();
                        let q = add(mix(a, knot, f), mul(b.side, (e - 1.) * 0.17 * w));
                        [q[0], q[1] - 0.21 * w * (1. - self.squeeze), q[2]]
                    };
                    self.sever(k, &path, 0.076, SPUN, Strand { seed: i * 14. + e, segments: 9, life: wrap })
                }
            }
            if (0. ..0.48).contains(&age) {
                k.spray(a, age / 0.42, b.forward, 3.55, ICHOR, Spray::Blood.scatter(43 + n as i32, 26));
                k.vapour(a, 1.6 + age * 3., i, age / 0.52, [0.32, 0.004, 0.031]);
                k.halo(a, 1.27, SILK, 2.35 * (-age * 13.).exp())
            }
            if age > FALL {
                self.fallen(k, ground, n, age - FALL)
            }
        }
    }
    pub(super) fn fallen(&self, k: &mut Kit, ground: P3, n: usize, u: f32) {
        k.spray(ground, u / 0.37, self.b.forward, 1.68, ICHOR, Spray::Blood.scatter(12 + n as i32, 15));
        for j in 0..3 {
            let j = j as f32;
            let a = j * 2.399 + n as f32;
            let path = |f: f32| {
                let y = 0.056 + 0.22 * (1. - f) + 0.057 * (f * 18. + j).sin();
                add(ground, [a.sin() * f, y, a.cos() * f])
            };
            thread(k, &path, 0.05, SPUN, 1. - ease((u - 0.45) / 0.6), j, 9)
        }
    }
    pub(super) fn wrap(&self, k: &mut Kit, p: P3, i: f32, strength: f32) {
        let (seed, press) = (i * 4.7, self.squeeze);
        let beat = (self.t * 12. + seed).sin();
        let point = |a: f32, v: f32| {
            let s = (PI * v).sin().max(0.);
            let r = (0.056 + 0.54 * s.powf(0.65))
                * (1. + 0.072 * (a * 3. + v * 11. + seed).sin())
                * (1. + 0.043 * beat - 0.13 * press);
            add(p, [a.cos() * r, (v - 0.5) * (2.38 + 0.21 * press), a.sin() * r])
        };
        for n in 0..12 {
            let v = n as f32 / 12.;
            k.strip(Sheet::Net(n), paint(seed, 1. - strength, ICHOR), 20, &|f| {
                [point(f * TAU, v), point(f * TAU, v + 1. / 12.)]
            })
        }
        for n in 0..3 {
            let j = n as f32;
            let odd = n % 2 == 1;
            let line = |f: f32| point(seed + j * 1.66 + f * if odd { -14. } else { 17. }, f);
            thread(k, &line, 0.036 + 0.047 * press, if odd { SPUN } else { ICHOR }, strength, j, 36)
        }
        k.halo(p, 0.91, ICHOR, (0.34 + 0.28 * beat) * strength)
    }
    /// Two main threads shear past each other as the hands whip apart.
    pub(super) fn cut(&self, k: &mut Kit) {
        if self.age > 0.52 {
            return;
        }
        for sign in [-1f32, 1.] {
            let u = self.age + sign * 0.015;
            let go = ease((u + 0.135) / 0.198);
            let gain = bell(u, -0.123, 0.013, 0.037, 0.36);
            if gain < 0.002 {
                continue;
            }
            let line = |f: f32| {
                let v = go * f;
                let x = (v - 0.5) * 10.54;
                let off = mul(self.b.side, sign * 0.37 * (v * PI).sin());
                let q = add(add(self.p, mul(self.b.forward, x)), off);
                [q[0], q[1] + 2.83 + sign * (x * 0.49 + 0.29 * (v * 4.).sin()), q[2]]
            };
            for n in 0..4 {
                let j = n as f32;
                let path = |f: f32| {
                    let y = sign * (j - 1.) * (0.05 + 0.26 * (1. - f)) * (f * 3.02).sin();
                    add(line(f), [0., y, 0.])
                };
                thread(k, &path, if n > 0 { 0.065 } else { 0.32 }, if n > 0 { ICHOR } else { SILK }, gain, j, 14);
                if n == 0 {
                    let c = ink(ICHOR, 2.82 * gain);
                    let wide = |f: f32| gain * (0.61 + 1.44 * (f * PI).sin());
                    k.plume(Sheet::Breath, paint(51. + sign, 0.16, c), 22, &path, &wide);
                    k.spark(path(0.5), 2.1, gain * 2.9, SILK, 1.)
                }
            }
        }
    }
    pub(super) fn tear(&self, k: &mut Kit) {
        let (age, b, p) = (self.age, self.b, self.p);
        let q = add(p, [0., 2.78, 0.]);
        k.jolt([p[0], p[2], 0.6 * (-age * 6.).exp()]);
        pulse(k, q, [1., 0.058, 0.081], [1., 0.008, 0.034], 4.63 * (-age * 9.).exp(), 3.41);
        k.strike(p[0], p[2], NET, 0.98, 1. - ease((age - 0.41) / 1.09));
        k.spray(q, age / 0.69, b.forward, 6.84, ICHOR, Spray::Blood.scatter(25, 61));
        if age > 0.94 {
            return;
        }
        let radius = NET * 1.66;
        for n in 0..k.many(32, 14) {
            let i = n as f32;
            let turn = i * 2.399 + noise(i) * 0.73;
            let u = age / (0.39 + 0.5 * noise(i + 23.));
            if u >= 1. {
                continue;
            }
            let way = unit([turn.sin(), noise(i + 35.) * 1.52 - 0.44, turn.cos()]);
            let path = |f: f32| {
                let v = (u - 0.32 * f).max(0.);
                let run = radius * (1. - (1. - v).powi(3)) * (0.79 + 0.53 * noise(i + 25.));
                let o = add(q, mul(way, run));
                let o = add(o, mul(b.side, 0.23 * (13. * f + turn + 7. * u).sin() * f));
                [o[0], o[1] + 1.26 * v - 4.16 * v * v, o[2]]
            };
            let head = path(0.);
            let g = (1. - u) * (1. - u);
            thread(k, &path, 0.078 + 0.083 * noise(i + 2.), if n % 3 > 0 { ICHOR } else { SPUN }, g, i, 11);
            if n % 2 == 1 {
                k.streak(head, way, [2.81 * g, 0.075], u, ink(SILK, g * 2.17), i)
            }
            k.spark(head, 0.17, g * 1.87, SILK, 1.);
            let land = b.land.clone();
            let ring = |f: f32| {
                let a = turn + f * 0.64;
                let r = (1. - (1. - u).powi(4)) * radius * (1. + 0.13 * i.cos());
                let o = add(p, [a.cos() * r, 0., a.sin() * r]);
                [o[0], land.floor(o[0], o[2]) + 0.14 + 0.34 * (f * PI).sin(), o[2]]
            };
            if n % 3 == 0 {
                k.plume(Sheet::Wave, paint(i, u, ink(ICHOR, 1.52 * g)), 14, &ring, &|f| 0.56 * (f * PI).sin())
            }
            if n % 2 == 0 {
                k.vapour(ring(0.5), 1.93 + 2. * u, i, u, [0.23, 0.003, 0.015])
            }
        }
    }
}
