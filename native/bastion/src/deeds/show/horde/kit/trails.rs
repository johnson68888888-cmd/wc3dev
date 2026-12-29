//! Ribbons, sheets, tongues and links drawn along a path.
use super::*;

impl Kit {
    /// One joint of a trail. `k` and `l` are how much of it is gone at its two ends.
    pub fn ribbon(&mut self, a: P3, b: P3, wide: f32, c: Hue, k: f32, l: f32) {
        let long = far(a, b);
        if long >= 0.0008 && wide > 0. {
            self.joints.push(card(a, wide, unit(less(b, a)), long * 1.073, k, c, l))
        }
    }
    pub fn trail(&mut self, path: Path, n: i32, wide: f32, c: Hue, tail: f32) {
        self.curve(path, [0., 1.], n, wide, c, [0., tail])
    }
    /// A trail through `path`, thinning towards `from`: `tail` of it is gone there and `gone` everywhere.
    pub fn curve(&mut self, path: Path, [from, to]: [f32; 2], n: i32, wide: f32, c: Hue, [gone, tail]: [f32; 2]) {
        if to - from < 0.0001 || gone >= 1. {
            return;
        }
        let mut prev = path(from);
        for i in 1..=n {
            let f = i as f32 / n as f32;
            let p = path(from + f * (to - from));
            let u = gone + (1. - gone) * (1. - f) * tail;
            self.ribbon(prev, p, wide, c, u + (1. - gone) * tail / n as f32, u);
            prev = p
        }
    }
    /// A sheet of `n` spans between two edges, from its head to its tail.
    pub fn strip(
        &mut self,
        kind: Sheet,
        Paint { seed, fade: u, tint: c }: Paint,
        n: i32,
        edge: &dyn Fn(f32) -> [P3; 2],
    ) {
        if u >= 1. {
            return;
        }
        let part = |v: f32| ((v.max(0.) / 4.).min(1.).sqrt() * 255.).round();
        let tint = part(c[0]) + 256. * part(c[1]) + 65536. * part(c[2]);
        let mut a = edge(0.);
        for j in 0..n {
            let b = edge((j + 1) as f32 / n as f32);
            let own = (j + 64 * n + 8192 * kind.code()) as f32;
            let pool = if kind.code() < 4 { &mut self.sheets } else { &mut self.visions[Vision::Silk as usize] };
            pool.push([
                a[0][0], a[0][1], a[0][2], a[1][0], a[1][1], a[1][2], b[0][0], b[0][1], b[0][2], b[1][0], b[1][1],
                b[1][2], tint, u, own, seed,
            ]);
            a = b
        }
    }
    /// The same along a line, turned about it to face the eye.
    pub fn plume(&mut self, kind: Sheet, style: Paint, n: i32, path: Path, wide: &dyn Fn(f32) -> f32) {
        let eye = self.eye;
        let d = 0.5 / n as f32;
        self.strip(kind, style, n, &|f| {
            let p = path(f);
            let way = less(path((f + d).min(1.)), path((f - d).max(0.)));
            let look = mul(unit(cross(less(eye, p), way)), wide(f) * 0.5);
            [less(p, look), add(p, look)]
        })
    }
    /// A tongue of fire standing on `p`.
    pub fn tongue(&mut self, p: P3, [long, wide]: [f32; 2], u: f32, seed: f32, c: Hue, lean: P3) {
        let sway = (seed * 5.1 + u * 5.).sin() * 0.16;
        let side = if lean == [0.; 3] { [1., 0., 0.] } else { beside(lean) };
        let path = |f: f32| {
            let q = add(p, mul(lean, long * (0.55 * f * f + 0.16 * u)));
            let q = add(q, mul(side, long * sway * f * (f * 3. + u * 4.).sin()));
            [q[0], q[1] + long * (f + 0.18 * u), q[2]]
        };
        let n = self.many(6, 3);
        // A bundle of slim ones, each with its own height and its own foot. One broad sheet is a picture of fire.
        for i in 0..self.many(4, 2) {
            let [a, b, d] = [3., 7., 11.].map(|j| noise(seed * 1.7 + i as f32 * 5.3 + j));
            let foot = add(mul(side, wide * 0.8 * (a - 0.5)), [0.3 * wide * (d - 0.5), 0., 0.5 * wide * (d - 0.5)]);
            let tall = if i == 0 { 1. } else { 0.4 + 0.5 * b };
            let own = |f: f32| add(p, add(foot, mul(less(path(f), p), tall)));
            let slim = wide.min(long * 0.6) * (0.4 + 0.25 * d) * tall.sqrt();
            let late = (u * (1. + 0.35 * b)).min(1.);
            self.plume(Sheet::Tongue, paint((seed + i as f32 * 3.1) % 17., late, c), n, &own, &|f| {
                slim * (1. - 0.3 * f * f)
            })
        }
    }
    /// Interlocked iron loops along `path`.
    pub fn chain(&mut self, path: Path, n: i32, seed: f32, size: f32) {
        let mut prev = path(0.);
        for j in 1..=n {
            let p = path(j as f32 / n as f32);
            let d = far(p, prev);
            if d > 0.014 {
                let k = j as f32;
                let spin = (j % 2) as f32 * TAU / 4. + 0.32 * (k * 0.49 + seed).sin() + seed;
                let row = aligned(mix(p, prev, 0.5), less(p, prev), spin, d * 1.31, 0.44 * size, [0.; 4]);
                self.stones[Stone::Link as usize].push(row)
            }
            prev = p
        }
    }
}
