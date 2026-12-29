//! Light, rising embers, drips and eye trails tied to the clip clock.
use super::*;

fn count<const N: usize>(k: &Kit) -> usize {
    if k.solo { N } else { (N as f32 * 0.4).ceil() as usize }
}

impl Aura<'_> {
    pub fn on(&self, name: &str, i: i32) -> P3 {
        self.fig.on(&format!("{name}{i}")).unwrap_or(self.fig.p)
    }
    /// A loop that runs a whole number of times in the clip, so that nothing pops where it closes.
    pub fn phase(&self, life: f32, seed: f32) -> f32 {
        (self.m.t * (self.m.duration / life).round().max(1.) + noise(seed * 7.31 + 3.)).fract()
    }
    pub fn flick(&self, seed: f32, n: f32) -> f32 {
        let (t, d) = (self.m.t * TAU, self.m.duration * n);
        0.72 + 0.28 * (t * (d / TAU).round() + seed * 2.4).sin() * (t * (d / 3.7).round() + seed).cos()
    }
    pub fn flame(&self, k: &mut Kit, p: P3, r: f32, gain: f32, colors: [Hue; 2], seed: f32) {
        let g = gain * self.alive * self.flick(seed, 7.);
        k.glow(p, colors, |i| (r * [1.9, 0.62, 0.2][i], [0.2, 0.85, 1.5][i] * g))
    }
    /// Embers or wisps that leave a point and lean with the wind of the march: place, age, size and number of each.
    pub fn rise<const N: usize>(
        &self,
        k: &Kit,
        p: P3,
        reach: f32,
        size: f32,
        life: f32,
        seed: f32,
    ) -> impl Iterator<Item = (P3, f32, f32, f32)> + use<N> {
        let count = count::<N>(k);
        let one = |i: usize| {
            let i = i as f32;
            let u = self.phase(life * (0.8 + 0.4 * noise(i + seed)), i + seed);
            let g = noise(i * 3. + seed);
            let w = TAU * (g + u * 0.55);
            let off = (w.sin() * (0.06 + 0.22 * u) + 0.1 * (g - 0.5)) * reach;
            let q = add(add(p, mul(self.side, off)), mul(self.wind, u * u * reach * 0.8));
            ([q[0], q[1] + reach * u * (0.75 + 0.5 * g), q[2]], u, size * (0.6 + 0.8 * g), i)
        };
        // Sample the whole batch before drawing any particle.
        let batch: [_; N] = std::array::from_fn(|i| if i < count { one(i) } else { ([0.; 3], 0., 0., 0.) });
        batch.into_iter().take(count)
    }
    /// A bead swells on the lip, then drops and rings the ground.
    pub fn drip(&self, k: &mut Kit, p: P3, seed: f32, life: f32, size: f32, c: Hue) {
        const HANG: f32 = 0.44;
        let u = self.phase(life, seed);
        if u < HANG {
            let s = ease(u / HANG);
            return k.drop([p[0], p[1] - size * s * 1.3, p[2]], size * (0.35 + 0.65 * s) * self.alive, 0.05, c);
        }
        let secs = (u - HANG) * life;
        let floor = k.floor(p[0], p[2]);
        let y = p[1] - 4.9 * secs * secs - size;
        if y > floor + 0.04 {
            let long = 1.5 + (secs * 9.).min(3.);
            return k.fling([p[0], y, p[2]], [0., -1., 0.], size * 0.8 * self.alive, long, c);
        }
        let v = (secs - ((p[1] - floor).max(0.) / 4.9).sqrt()) / 0.3;
        for i in 0..if v < 1. { k.many(4, 2) } else { 0 } {
            let w = i as f32 * 2.399 + seed;
            let out = size * 7. * v;
            let q = [p[0] + w.sin() * out, floor + 0.05 + size * 9. * v * (1. - v), p[2] + w.cos() * out];
            k.drop(q, size * 0.55 * (1. - v) * self.alive * 0.8, v, c)
        }
    }
    pub fn lick<const N: usize>(
        &self,
        k: &mut Kit,
        p: P3,
        [long, wide]: [f32; 2],
        [life, seed]: [f32; 2],
        c: Hue,
        lean: P3,
    ) {
        let count = count::<N>(k);
        for i in 0..count {
            let i = i as f32;
            let u = self.phase(life * (0.8 + 0.4 * noise(i + seed)), i + seed);
            let g = noise(i * 5. + seed);
            let q = add(p, mul(self.side, (g - 0.5) * wide * 0.7));
            k.tongue(q, [long * (0.65 + 0.6 * g), wide], u, seed + i * 3.7, ink(c, self.alive), lean)
        }
    }
    /// Fire drawn back from an eye along the skull.
    pub fn trail(&self, k: &mut Kit, p: P3, r: f32, c: Hue, gain: f32, seed: f32) {
        let back = mul(self.forward, -1.);
        self.lick::<2>(k, p, [r * 7.5, r * 3.6], [0.7, seed * 3. + 40.], ink(c, 0.85 * gain), mul(back, 1.5));
        let turns = self.m.t * (self.m.duration * 1.7).round();
        let path = |u: f32| {
            let high = r * (2.6 * u * u + 0.8 * u * (TAU * (turns - u * 0.9) + seed).sin());
            let off = r * 0.8 * u * (TAU * (turns - u * 0.7) + seed * 1.7).sin();
            add(add(p, mul(back, u * r * 6.5)), add(mul(self.side, off), [0., high, 0.]))
        };
        k.trail(&path, k.many(7, 3), r * 0.95, ink(c, 1.35 * gain * self.alive), 0.96)
    }
}
