//! Contacts by clip phase or cast time, including damage to the ground.
use super::*;

impl Body<'_> {
    /// The hit of a plain blow, by the clock of the clip.
    pub fn impact(&self, k: &mut Kit, tag: &str, hit: f32, r: f32, ground: bool, kind: Spray) {
        self.landed(k, tag, [hit, (self.t - hit) * self.duration], r, ground, kind)
    }
    /// The hit of a skill, by the seconds of the cast wherever its beat holds the clip.
    pub fn blow(&self, k: &mut Kit, tag: &str, [hit, at]: [f32; 2], r: f32, ground: bool, kind: Spray) {
        self.landed(k, tag, [hit, self.s - at], r, ground, kind)
    }
    fn landed(&self, k: &mut Kit, tag: &str, [hit, age]: [f32; 2], r: f32, ground: bool, kind: Spray) {
        if age < 0. {
            return;
        }
        let p = self.tip_at(tag, hit);
        let p = if ground { self.floor(p) } else { p };
        let jaws = if self.is("S04") || self.is("E04") { 0.5 } else { 1. };
        let g = (-age * 8.5).exp() * (1. - ease((age - 0.1) / 0.2)) * self.force() * jaws;
        k.halo(p, r, self.tone.hue, g * 2.41);
        self.shine(k, p, g * 11., r);
        if ground {
            self.broken_ground(k, p, r, age, hit + age / self.duration)
        }
        let c = self.tone.hue;
        k.spray(p, age / 0.473, self.forward, r * 1.48, c, kind.scatter(10, if ground { 47 } else { 23 }));
        if ground || kind == Spray::Hot {
            k.spray(p, age / 0.337, self.forward, r * 1.62, c, Spray::Spark.scatter(39, 34))
        }
    }
    fn broken_ground(&self, k: &mut Kit, p: P3, r: f32, age: f32, t: f32) {
        let left = ease((1. - t) / 0.165);
        k.strike(p[0], p[2], r * 0.78, 0.55, left);
        k.debris(p, r, age, 15, if self.wet() { 0.51 } else { 0.13 }, true);
        if self.is("E02") {
            self.scars(k, p, r, age)
        }
        if self.is("F02") {
            self.sunburst(k, p, r, age)
        }
        if self.is("U01") {
            let size = r * 0.217 * ease((1. - t) / 0.145);
            for i in 0..9 {
                k.toss(Stone::Bark, p, i, 55, age, Toss { reach: r * 1.21, up: r * 0.87, size, wet: 0.036 })
            }
        }
        if self.wet() {
            self.venom(k, p, age, r * 1.09, left)
        }
    }
    /// The axe splits the ground away from its bearer. Splinters and fire follow the split.
    fn scars(&self, k: &mut Kit, p: P3, r: f32, age: f32) {
        let at = |i: i32| {
            let f = i as f32;
            let bend = if i > 0 { r * 0.11 * (f * 2.399).sin() } else { 0. };
            self.floor(add(add(p, mul(self.forward, f * r * 0.2)), mul(self.side, bend)))
        };
        for (i, n, f) in cracks(8, |n| age - n * 0.026) {
            let q = at(i);
            if f < 0.72 {
                let c = ink([1., 0.33 - 0.02 * n, 0.05], 1.7 * (1. - ease(f / 0.72)));
                k.seam(at(i - 1), q, [r * 0.036 * (1. - n * 0.09); 2], c, n * 3.1)
            }
            if f < 0.44 {
                let tall = r * (0.62 - 0.045 * n) * (0.7 + 0.5 * noise(n + 3.));
                let c = ink(self.tone.hue, 1.05);
                k.tongue(q, [tall, r * 0.24], f / 0.44, n * 2.9 + 1., c, mul(self.forward, 0.4))
            }
            if i % 2 == 0 {
                let size = r * 0.17 * (1. - ease((f - 0.7) / 0.5));
                k.chip(q, i, f, [r * 0.62, r * 0.4], size)
            }
        }
    }
    fn sunburst(&self, k: &mut Kit, p: P3, r: f32, age: f32) {
        k.fault(p, age, r * 1.42, self.tone.hue, 3.);
        for i in 0..k.many(7, 3) {
            let i = i as f32;
            let b = (age - 0.012 * i) / (0.42 + 0.05 * i);
            let (x, z) = (i * 2.4).sin_cos();
            if b > 0. && b < 1. {
                let q = add(p, [x * r * 0.2, 0., z * r * 0.2]);
                let c = ink(self.tone.hue, 1.25);
                k.tongue(q, [r * (1.02 - 0.07 * i), r * 0.42], b, i * 1.9 + 31., c, [x * 0.34, 0., z * 0.34])
            }
        }
    }
    pub fn venom(&self, k: &mut Kit, p: P3, age: f32, r: f32, left: f32) {
        k.strike(p[0], p[2], r * 0.93, 0.36, left);
        self.shine(k, p, left * 1.294, r);
        let u = ease(age / 0.29);
        k.spill(p, r * 0.95, p[0] * 5. + p[2], [age, left], BILE, k.many(5, 2));
        for n in 0..k.many(12, 5) {
            let i = n as f32;
            let a = i * 2.399;
            let rho = r * (0.32 + noise(5. + i) * 0.68) * u;
            let v = (noise(i + 3.) + age * 1.46).fract();
            let q = add(p, [a.cos() * rho, r * v * 0.59, a.sin() * rho]);
            k.vapour(q, r * (0.17 + 0.37 * v) * left, i + 4., v, [0.234, 0.357, 0.055]);
            k.spark(q, r * 0.143, (v * std::f32::consts::PI).sin() * left * 1.28, self.tone.hue, 1.);
            if self.is("F08") {
                k.drop(q, r * 0.044, v, [0.285, 0.42, 0.009])
            }
            if n % 2 == 0 {
                k.toss(
                    Stone::Gob,
                    p,
                    n,
                    91,
                    age,
                    Toss { reach: r * 1.07, up: r * 0.55, size: r * 0.124 * left, wet: 0.96 },
                )
            }
        }
    }
    /// Blood on the ground under a wound. It stays until the move is over.
    pub fn stain(&self, k: &mut Kit, p: P3, age: f32, r: f32, seed: f32) {
        if age >= 0. {
            let left = ease((self.act.seconds - self.s) / 0.35);
            k.spill(self.floor(p), r, seed, [age - 0.08, left], GORE, 6)
        }
    }
}
