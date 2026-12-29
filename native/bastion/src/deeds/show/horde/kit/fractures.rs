//! Cracks and the pressure and dust they leave on the ground.
use super::*;

pub fn cracks(n: i32, age: impl Fn(f32) -> f32) -> impl Iterator<Item = (i32, f32, f32)> {
    (0..n)
        .map(move |i| {
            let step = i as f32;
            (i, step, age(step))
        })
        .take_while(|&(_, _, t)| t >= 0. || t.is_nan())
}
impl Kit {
    pub fn chip(&mut self, p: P3, i: i32, age: f32, [reach, up]: [f32; 2], size: f32) {
        self.toss(Stone::Clod, p, i, 57, age, Toss { reach, up, size, wet: 0. })
    }
    /// A split in the ground from `a` to `b`, bent and bent again, as thin as a finger, on whatever height lies there.
    pub fn seam(&mut self, a: P3, b: P3, wide: [f32; 2], c: Hue, seed: f32) {
        let side = beside(less(b, a));
        let long = far(a, b);
        let n = self.many(7, 3);
        let at = |i: i32| {
            let f = i as f32 / n as f32;
            // The ends stay where the next piece takes up.
            let loose = (f * (1. - f) * 4.).sqrt() * long;
            let off = 0.2 * (noise(seed + (f * 2.6).floor()) - 0.5) + 0.13 * (noise(seed * 3. + i as f32) - 0.5);
            add(mix(a, b, f), mul(side, off * loose))
        };
        for i in 0..n {
            let f = i as f32 / n as f32;
            let w = (wide[0] + (wide[1] - wide[0]) * f) * (0.55 + 0.9 * noise(seed * 5. + i as f32));
            self.ribbon(at(i), at(i + 1), w, c, 0.02, 0.02)
        }
    }
    /// Cracks run out from `p`, glow and go dark from their far ends.
    pub fn fault(&mut self, p: P3, age: f32, r: f32, c: Hue, seed: f32) {
        if !(0. ..=1.42).contains(&age) {
            return;
        }
        for j in 0..self.many(9, 5) {
            let mut prev = p;
            let k = j as f32;
            let out = 0.55 + noise(k + 18.) * 0.62;
            let go = 0.13 + 0.12 * noise(k + 6.);
            for n in 1..=5 {
                let i = n as f32;
                let u = ease((age - 0.05 * noise(k + 2.)) / go);
                let a = 2.399 * k + seed + 0.62 * (noise(k * 7. + i) - 0.5) + 0.45 * noise(k + 17.);
                let q = self.around(p, a, u * r * out * i / 5., 0.044);
                let cool = 1. - ease((age - 0.34 + 0.055 * i) / 0.66);
                let low = cool * cool;
                let hot = [c[0], c[1] * (1. - 0.13 * i) * (0.12 + 0.88 * low), c[2] * (1. - 0.18 * i) * low];
                if cool > 0.01 && (self.solo || n % 2 == 0) {
                    let wide = |i: f32| r * 0.021 * (1. - i / 5.2);
                    self.seam(prev, q, [wide(i - 1.), wide(i)], ink(hot, 2.1 * cool * (1. - 0.1 * i)), k * 5. + i)
                }
                if n > 1 && n < 5 && (n + j) % 2 == 1 {
                    let b = (age - go * (i / 5.) - 0.02) / (0.46 + 0.24 * noise(k + i * 3.));
                    let tall = r * (0.62 - 0.095 * i) * (0.55 + 0.75 * noise(k * 3. + i));
                    if young(b) && (self.solo || j % 2 == 1) {
                        let lean = [a.sin() * 0.5, 0., a.cos() * 0.5];
                        self.tongue(q, [tall, tall * 0.46], b, k * 2.3 + i, ink(c, 1.15), lean)
                    }
                }
                prev = q
            }
        }
    }
    /// The ground opens along `way`: a dark jagged cut, embers in it and fire leaping out of its wider places.
    pub fn split(&mut self, from: P3, [way, side]: [P3; 2], long: f32, age: f32, size: f32, solo: bool) {
        if !(0. ..=1.3).contains(&age) {
            return;
        }
        let n = if solo { 15 } else { 8 };
        let step = long / n as f32;
        let cool = 1. - ease((age - 0.25) / 0.8);
        let seed = from[0] * 3. + way[0] * 7.;
        let land = self.heights.clone();
        let at = |k: i32| {
            let f = k as f32;
            let p = add(from, mul(way, (f + 0.5 * (noise(f + seed) - 0.5)) * step));
            let off = if k > 0 { 0.62 * size * (noise(f * 3. + seed) - 0.5) } else { 0. };
            let p = add(p, mul(side, off));
            [p[0], land.floor(p[0], p[2]) + 0.05, p[2]]
        };
        for (k, f, since) in cracks(n, |f| age - 0.014 * f) {
            let p = at(k);
            let g = noise(f * 5. + seed);
            let wide = 0.17 * size * (1. - 0.7 * f / n as f32) * (0.6 + 0.8 * g);
            let hot = ink([1., 0.13 * cool + 0.02, 0.012], 1.5 * cool);
            self.seam(p, at(k + 1), [wide * 0.5; 2], hot, f * 7. + seed);
            let u = since / (0.3 + 0.3 * g);
            let tall = size * (2. - 0.9 * f / n as f32);
            for j in 0..if g > 0.3 && u < 1. { 2 } else { 0 } {
                let e = j as f32;
                let lean = mul(way, 0.25 + 0.4 * g);
                let c = ink(FISSURE, if j == 1 { 0.95 } else { 0.6 });
                let high = tall * (0.35 + 0.9 * g) * (1. - 0.35 * e);
                self.tongue(p, [high, size * (1.05 - 0.3 * e)], u, f * 2.7 + e * 5., c, lean)
            }
            if k % 2 == 0 {
                self.chip(p, k, since, [1.1 * size, 0.9 * size], 0.34 * size * cool)
            } else {
                self.dust(p, size * (0.7 + 1.5 * since), f, since / 0.9, [0.17, 0.12, 0.09])
            }
        }
    }
    /// A blow presses a torn patch about `r` metres wide into the soil.
    pub fn strike(&mut self, x: f32, z: f32, r: f32, force: f32, gain: f32) {
        self.field.ring(x, z, [0., r * 0.7], force, 0., gain);
        let k = (x * 3.).round() as i32 * 31 + (z * 3.).round() as i32;
        for i in 0..7 {
            let a = i as f32 * 0.9 + dice(i, k) * 0.7;
            let at = r * (0.55 + 0.4 * dice(i, k + 1));
            let lobe = r * (0.18 + 0.3 * dice(i, k + 2));
            let hard = force * (0.7 + 0.3 * dice(i, k + 3));
            self.field.ring(x + a.cos() * at, z + a.sin() * at, [0., lobe], hard, 0., gain)
        }
    }
    /// Dust driven out along the ground as far as the blow reaches.
    pub fn billow(&mut self, p: P3, age: f32, reach: f32, c: Hue) {
        let u = age / 0.95;
        if !young(u) {
            return;
        }
        let r = reach * (1. - (1. - u).powi(3));
        for i in 0..7 {
            let i = i as f32;
            let q = self.around(p, i * 0.9 + p[0], r * 0.85, 0.3 + 0.5 * u);
            self.puff(q, reach * (0.38 + 0.5 * u), i + p[2], 0.05 + 0.95 * u, c)
        }
        self.mark(RING, p, r * 2.5, paint(1., 0.1 + 0.9 * u, c), Some(p[0]));
        for i in 0..self.many(26, 9) {
            let i = i as f32;
            let q = self.around(p, i * 2.399, r * (0.72 + 0.34 * noise(i)), 0.12 + 0.35 * u);
            self.dust(q, reach * (0.16 + 0.24 * u), i, 0.08 + 0.9 * u, c)
        }
    }
}
