//! Dust, drops, flying sparks and sprays shed by a blow.
use super::*;

impl Kit {
    pub fn dust(&mut self, p: P3, size: f32, seed: f32, u: f32, c: Hue) {
        if !young(u) {
            return;
        }
        // Towards the eye until its card no longer cuts into the ground.
        let sunk = self.floor(p[0], p[2]) + 0.45 * size * self.tilt - p[1];
        let mut q = p;
        if sunk > 0. {
            let to = unit(less(self.eye, p));
            q = add(p, mul(to, size.min(sunk / to[1].max(0.2))))
        }
        self.dusts.push(billboard(q, size, seed, c, u))
    }
    pub fn vapour(&mut self, p: P3, size: f32, seed: f32, u: f32, c: Hue) {
        if young(u) {
            self.vapours.push(billboard(p, size, seed, c, u))
        }
    }
    /// Light only. `long` stretches it upright.
    pub fn spark(&mut self, p: P3, size: f32, power: f32, c: Hue, long: f32) {
        if power > 0.01 && size > 0. {
            self.sparks.push(card(p, size, [0.; 3], size * long, 0., ink(c, power), 0.))
        }
    }
    pub fn streak(&mut self, p: P3, dir: P3, [long, wide]: [f32; 2], u: f32, c: Hue, seed: f32) {
        if (0. ..1.).contains(&u) && long >= 0.01 {
            self.streaks.push(card(p, wide, dir, long, seed, c, u))
        }
    }
    pub fn leaf(&mut self, p: P3, size: f32, seed: f32, spin: f32, gone: f32, c: Hue) {
        if gone < 1. {
            let way = unit([spin.sin(), spin.cos(), (spin * 0.7).sin() * 0.6]);
            self.leaves.push(card(p, size * 0.55, way, size, seed + 0.25, c, gone))
        }
    }
    pub fn drop(&mut self, p: P3, size: f32, gone: f32, c: Hue) {
        if gone < 1. {
            self.drops.push(billboard(p, size, 0., c, gone))
        }
    }
    /// A drop in flight, drawn out `long` times its size.
    pub fn fling(&mut self, p: P3, dir: P3, size: f32, long: f32, c: Hue) {
        self.drops.push(card(p, size, dir, size * long, 0., c, 0.))
    }

    pub fn glow(&mut self, p: P3, [edge, core]: [Hue; 2], layer: impl Fn(usize) -> (f32, f32)) {
        for (i, c) in [edge, edge, core].into_iter().enumerate() {
            let (size, gain) = layer(i);
            self.spark(p, size, gain, c, 1.)
        }
    }
    pub fn halo(&mut self, p: P3, r: f32, c: Hue, power: f32) {
        if power > 0.001 {
            self.glow(p, [c, [1., 0.83, 0.69]], |i| ([1.67, 0.57, 0.185][i] * r, [0.158, 0.69, 1.2][i] * power))
        }
    }
    pub fn light(&mut self, p: P3, c: Hue, power: f32, reach: f32) {
        if self.lamps.len() < 3 && power > 0.01 {
            self.lamps.push([p[0], p[1], p[2], c[0], c[1], c[2], power, reach])
        }
    }
    pub fn spray(&mut self, p: P3, u: f32, forward: P3, r: f32, hue: Hue, Scatter { seed, kind, count }: Scatter) {
        if !(0. ..1.).contains(&u) {
            return;
        }
        let feather = kind == Spray::Feather;
        let k = seed as f32;
        for n in 0..self.many(count, (count as f32 * 0.51).ceil() as i32) {
            let i = n as f32;
            let a = i * 2.399 + k;
            let g = noise(i + k * 71.);
            let age = u * (0.78 + 0.64 * g);
            if age >= 1. {
                continue;
            }
            let up = 0.26 + noise(i * 7. + k) * 1.31;
            let dir = unit(add([a.sin(), up, a.cos()], mul(forward, 0.39 + 0.48 * g)));
            let mut q = add(p, mul(dir, (0.39 + 0.95 * g) * age * r));
            q[1] -= r * age * age * if feather { 0.37 } else { 0.77 };
            if q[1] < self.floor(q[0], q[2]) {
                continue;
            }
            let dir = unit([dir[0], dir[1] - age * 1.49, dir[2]]);
            match kind {
                Spray::Feather => {
                    let size = r * (0.053 + 0.069 * g);
                    self.leaf(q, size, 2. * i + 1., k + u * 6. + i * 4., age, [0.067, 0.052, 0.093])
                }
                Spray::Blood | Spray::Venom => {
                    let c = if kind == Spray::Venom { [0.315, 0.45, 0.031] } else { [0.32, 0.012, 0.015] };
                    self.fling(q, dir, r * (0.009 + 0.029 * g) * (1. - age), 1.45 + g * 2.53, c)
                }
                Spray::Hot | Spray::Spark => {
                    let b = r * (0.006 + 0.018 * g) * (1. - age);
                    self.spark(q, b * 2.69, 1.836 * (1. - age), hue, 1.);
                    if n % 3 == 0 {
                        self.streak(q, dir, [b * (5.2 + 6. * g), b * 0.96], age, ink(hue, 1.61), i + k)
                    }
                }
            }
        }
    }
    fn stamp(&mut self, p: P3, size: f32, turn: f32, seed: f32, u: f32, c: Hue) {
        self.stamps.push(card(p, size, [turn, 0., 0.], size, seed, c, u))
    }
    fn splat(&mut self, p: P3, r: f32, seed: f32, open: f32, left: f32, c: Hue) {
        if open > 0. && left > 0. {
            let cell = (noise(seed * 3. + 1.) * 8.).floor();
            let u = if open >= 1. { 2. - left } else { open };
            // The height only says which of two splats lies over the other.
            let q = [p[0], noise(seed), p[2]];
            self.stamp(q, r * 2.3, 0., cell + 0.98 * noise(seed + 0.5), u, c)
        }
    }
    /// Liquid lying where it fell, `r` metres about, with smaller splats thrown out round it. `left` 1..0 as it dries.
    pub fn spill(&mut self, p: P3, r: f32, seed: f32, [age, left]: [f32; 2], c: Hue, more: i32) {
        self.splat(p, r, seed, ease(age / 0.3), left, c);
        for i in 0..more {
            let i = i as f32;
            let a = i * 2.399 + seed;
            let out = r * (0.85 + 0.55 * noise(seed + i));
            let q = add(p, [a.sin() * out, 0., a.cos() * out]);
            let open = ease((age - 0.12 - 0.05 * i) / 0.14);
            self.splat(q, r * (0.16 + 0.24 * noise(seed + i + 9.)), seed + i + 20., open, left, c)
        }
    }
    /// Smoke with a body, facing the eye.
    pub fn puff(&mut self, p: P3, size: f32, seed: f32, u: f32, c: Hue) {
        if young(u) {
            let cell = SMOKE + (noise(seed) * 3.).floor();
            self.stamp(p, size, 0., cell + 0.98 * noise(seed + 0.5), u, c)
        }
    }
    /// A light shape or thrown soil: flat on the ground when `turn` is given, otherwise facing the eye.
    pub fn mark(&mut self, cell: f32, p: P3, size: f32, Paint { seed, fade: u, tint: c }: Paint, turn: Option<f32>) {
        if (0. ..1.).contains(&u) {
            let own = cell + if turn.is_none() { 0.98 * noise(seed + 0.5) } else { 0. };
            self.stamp(p, size, turn.unwrap_or(0.), own, u, c)
        }
    }
}
