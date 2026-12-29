//! Water thrown off a blow, from the first burst to the spreading ring.
use super::*;

impl Ink {
    /// Spray thrown up off a spot, `w` wide and `h` high at its best; `u` is its age 0..1.
    #[allow(clippy::too_many_arguments)]
    pub fn gout(&mut self, x: f32, y: f32, z: f32, w: f32, h: f32, seed: i32, u: f32) {
        if u <= 0. || u >= 1. {
            return;
        }
        let up = 1. - (1. - u) * (1. - u);
        self.mist(x, y + h * 0.32 * (1. + up), z, w.max(h * 0.7) * (0.7 + 0.5 * u), seed as f32, u);
        for i in 0..3 {
            let k = seed + i * 13;
            let (a, b) = (dice(k, 51) - 0.5, dice(k, 52) - 0.5);
            let t = u * 0.8;
            let rise = h * (1.6 + 2. * dice(k, 53));
            self.drop(
                [x + a * w * (1. + u), y + rise * t - 8. * t * t + h * 0.2, z + b * w * (1. + u)],
                [a * 4., rise - 16. * t, b * 4.],
                0.13,
                1. - u,
            )
        }
    }
    /// Gobs and drops thrown from a point, `up` and `out` m/s at most.
    #[allow(clippy::too_many_arguments)]
    pub fn scatter(&mut self, x: f32, y: f32, z: f32, a: f32, n: i32, up: f32, out: f32, size: f32, k: i32) {
        if a <= 0. || a > 1.9 {
            return;
        }
        let floor = self.floor(x, z) - 0.1;
        for i in 0..n {
            let s = i + k * 37;
            let turn = i as f32 * 2.4 + k as f32;
            let vy = up * (0.35 + 0.65 * dice(s, 41));
            let h = vy * a - 0.5 * PULL * a * a;
            if y + h < floor {
                continue;
            }
            let v = out * (0.25 + 0.75 * dice(s, 42));
            let (cz, cx) = turn.sin_cos();
            let (cx, cz) = (cx * v, cz * v);
            let big = size * (0.3 + 0.9 * dice(s, 43).powi(2));
            let (p, way) = ([x + cx * a, y + h, z + cz * a], [cx, vy - PULL * a, cz]);
            if i % 3 != 0 {
                self.gob(p, way, big * (1. - a * 0.35), 0.75 - a * 0.4)
            } else {
                self.drop(p, way, big.min(0.3), 0.9 - a * 0.5)
            }
        }
    }
    /// Water struck up from one spot: a torn crown, its gobs, spray and a wet patch. `size` is about its height.
    #[allow(clippy::too_many_arguments)]
    pub fn burst(&mut self, x: f32, y: f32, z: f32, a: f32, size: f32, k: i32, ground: bool) {
        if a <= 0. || a > 2. {
            return;
        }
        if !ground {
            return self.pop(x, y, z, a, size, k);
        }
        let seed = k as f32;
        if size > 1.3 {
            let crown = Curtain { x, z, yaw: seed, age: a, seed, ..Curtain::default() };
            self.curtain(Curtain {
                rx: size * 0.28,
                rz: size * 0.28,
                high: size,
                out: size * 0.55,
                rise: 0.13,
                hang: 0.09,
                fall: 0.34,
                ..crown
            });
            self.curtain(Curtain {
                seed: seed + 5.,
                rx: size * 0.1,
                rz: size * 0.1,
                high: size * 1.7,
                out: size * 0.15,
                rise: 0.17,
                hang: 0.1,
                fall: 0.36,
                ..crown
            })
        }
        if a < 0.3 {
            self.wet(x, z, 0., size * (0.5 + a * 2.2), 0.95, 0.9)
        }
        let n = (8. + size * 7.).round() as i32;
        self.scatter(x, y, z, a, n, 4.5 + size * 2.4, 1.6 + size * 1.5, 0.1 + size * 0.11, k);
        for i in 0..3 {
            let (s, c) = (seed + i as f32 * 2.1).sin_cos();
            let r = size * 0.22;
            let u = (a - i as f32 * 0.03) / (0.5 + size * 0.07);
            self.gout(x + c * r, y - 0.2, z + s * r, size * 1.2, size * 1.5, k + i * 7, u)
        }
        self.mist(x, y + size * 0.4 + a * 0.6, z, size * (1.3 + a * 1.6), seed, a / 1.3);
        self.halo(x, y + size * 0.3, z, size * 3.2, (0.55 * (1. - a / 0.22).max(0.)).powf(1.4), LUME)
    }
    /// Water that goes off in the air on what it struck: threads flung every way, a puff and a patch below.
    fn pop(&mut self, x: f32, y: f32, z: f32, a: f32, size: f32, k: i32) {
        if a > 0.7 {
            return;
        }
        for i in 0..26 {
            let (st, ct) = (i as f32 * 2.4 + k as f32).sin_cos();
            let (sl, cl) = (dice(i + k, 45) * 1.9 - 0.45).sin_cos();
            let v = (3. + 6. * dice(i + k, 46)) * (0.6 + size * 0.5);
            let way = [ct * cl * v, sl * v, st * cl * v];
            let b = a * (1. - a * 0.5);
            let p = [x + way[0] * b, y + way[1] * b - 7. * a * a, z + way[2] * b];
            let wide = (0.11 + 0.17 * dice(i + k, 47)) * (1. - a * 1.2);
            self.gob(p, [way[0] * 1.6, way[1] - 14. * a, way[2] * 1.6], wide, 0.5)
        }
        self.mist(x, y, z, size * (1.1 + a * 1.5), k as f32, 0.25 + a);
        if a < 0.25 {
            self.wet(x, z, 0., size * 1.3, 0.6, 0.6)
        }
    }
    /// A ring of water running out from `r0` to `r1` over `time` seconds.
    #[allow(clippy::too_many_arguments)]
    pub fn ring(&mut self, x: f32, z: f32, a: f32, r0: f32, r1: f32, high: f32, time: f32, k: f32) {
        if a <= 0. || a > time + 0.6 {
            return;
        }
        for i in 0..3 {
            let u = i as f32 / 2.;
            let r = r0 + (r1 - r0) * u;
            self.curtain(Curtain {
                x,
                z,
                yaw: k,
                rx: r,
                rz: r,
                high: high * (1. - u * 0.45),
                out: high * 0.7,
                age: a - time * u * 0.85,
                rise: 0.12,
                hang: 0.05,
                fall: 0.3,
                seed: k + i as f32 * 3.,
            })
        }
        let front = r0 + (r1 - r0) * (a / time).min(1.);
        if a < time {
            self.wet(x, z, (front - 1.1).max(0.), front, 0.9, 0.7)
        }
    }
}
