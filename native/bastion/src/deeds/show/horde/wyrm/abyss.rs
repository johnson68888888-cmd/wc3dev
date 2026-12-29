//! The three breaths that feed the vortex and its heart.
use super::*;

mod souls;
/// What each head breathes in the great move.
const FIRE: [Hue; 3] = [[1.22, 0.025, 0.064], [0.055, 0.58, 1.36], [0.58, 0.058, 1.19]];
/// Seconds: the first breath, the pause to the next, its flight, the vortex opens and collapses.
const EMIT: f32 = 2.03;
const GAP: f32 = 0.16;
const TRAVEL: f32 = 0.33;
const DRAW: f32 = 2.76;
const BURST: f32 = 5.1;
const REACH: f32 = 5.3;
const SPOTS: [(f32, f32); 3] = [(8.6, 0.), (8.7, -1.68), (8.7, 1.68)];
const SOULS: i32 = 72;
/// The vortex: its foot on the ground, its heart above, and the clock of the move.
struct Rift<'a, 'b> {
    b: &'a Body<'b>,
    land: P3,
    heart: P3,
    t: f32,
    age: f32,
}
/// How far breath `i` has come, how strong it is, how bright its mouth and how wide.
fn channel(i: usize, t: f32) -> [f32; 4] {
    let n = i as f32;
    let from = EMIT + n * GAP;
    let age = t - BURST;
    let surge = ease((age + 0.54) / 0.46);
    let feed = ease((t - DRAW - 0.12) / 0.59) * (1. - surge);
    let end = 1. - ease((age - 0.05) / 0.31);
    let gain = ease((t - from) / 0.17) * (1. - 0.32 * feed) * end;
    let mouth = ease((t - 0.23 - 0.27 * n) / (from - 0.38 - 0.27 * n)) * (1. - 0.36 * feed) * end;
    [sat((t - from) / TRAVEL), gain, mouth, gain * (1.11 + 0.37 * surge)]
}
pub fn abyss(b: &Body, k: &mut Kit, prey: &[Prey]) {
    let t = b.s;
    if t > b.act.seconds {
        return;
    }
    let land = b.ground(SPOTS[0].0, SPOTS[0].1);
    let age = t - BURST;
    let rise = ease((t - 2.42) / 1.51);
    let heart = add(land, [0., 1.12 + 2.76 * rise - 0.59 * ease((age + 0.2) / 0.2), 0.]);
    let c = Rift { b, land, heart, t, age };
    c.fissure(k);
    let fold = ease((t - DRAW) / 0.96) * (1. - ease((age + 0.95) / 0.77));
    c.wings(k, ease((t - 0.37) / 1.14) * (1. - 0.12 * fold) * (1. - ease((age - 0.12) / 0.76)));
    let glow = bell(t, 0.18, 0.99, 5.68, 6.67);
    let chest = add(add(b.anchor("Core"), mul(b.forward, 1.32)), mul(b.side, 1.57));
    k.light(add(chest, [0., 1.78, 0.]), [0.238, 0.165, 1.], glow * (23. + 8. * (7. * t).sin()), 7.13);
    for i in 0..3 {
        c.jet(k, i)
    }
    c.lost(k, prey);
    let pull = bell(t, 2.33, 3.06, 4.67, 4.97);
    if pull > 0.001 {
        c.intake(k, pull)
    }
    c.feed(k);
    if age >= 0. {
        c.blast(k)
    }
}
impl Rift<'_, '_> {
    fn fissure(&self, k: &mut Kit) {
        let (t, age, p, h) = (self.t, self.age, self.land, self.heart);
        let open = bell(t, 2.28, 3.09, 3.24, 4.21);
        if t > 1.97 && age < 1.86 {
            k.vision(Vision::Scar, [p[0], p[2], t, age, 0., 0., 0., 0.])
        }
        if open > 0.003 {
            k.vision(Vision::Rift, [h[0], h[1], h[2], open, t, ease(open / 0.23), 0., 0.])
        }
        let burst = if age >= 0. { (-age * 3.39).exp() } else { 0. };
        let night = bell(t, 0.12, 1.64, 5.52, 6.92) * (1. - 0.56 * burst);
        let wide = REACH * (1.13 + 0.59 * ease((t - 0.12) / 1.81));
        k.veil(Veil::Soul, self.b.root, p, wide, t * 0.61, night);
        if open > 0.003 || burst > 0.01 {
            k.vision(Vision::Lens, [h[0], h[1], h[2], 2.62, open * 0.63, burst, 0.13 + age.max(0.) * 5.1, 0.])
        }
        let force = burst * 0.39 + 0.039 * bell(t, 3.69, 4.41, 4.55, 4.77);
        k.jolt([p[0], p[2], force * 1.6])
    }
    fn jet(&self, k: &mut Kit, i: usize) {
        let (b, t, c, n) = (self.b, self.t, FIRE[i], i as f32);
        let hit = EMIT + n * GAP + TRAVEL;
        let mouth = b.anchor(["Maw0", "Maw1", "Maw2"][i]);
        let spot = b.ground(SPOTS[i].0, SPOTS[i].1);
        let [f, g, power, width] = channel(i, t);
        self.gather(k, mouth, power, i);
        let end = mix(spot, self.heart, ease((t - hit) / 0.66));
        let u = t - hit;
        if (0. ..0.64).contains(&u) {
            k.spray(spot, u / 0.52, b.forward, 2.36, c, Spray::Spark.scatter(21 + i as i32, 17));
            k.strike(spot[0], spot[2], 2.12, 0.67, 1. - u / 0.64)
        }
        if g < 0.003 {
            return;
        }
        let path = |w: f32| {
            let h = (w * PI).sin();
            let off = 0.115 * (10. * w - 13. * t + n).sin() + [0., 0.42, -0.42][i];
            let q = add(mix(mouth, end, w), mul(b.side, h * off));
            [q[0], q[1] + h * ([0.9, -0.14, 0.35][i] + 0.08 * (t * 14. - w * 11. + n).sin()), q[2]]
        };
        let body = ink(c, 1.21 * g);
        k.plume(Sheet::Breath, paint(4. + n, 0.19, body), 24, &|v| path(v * f), &|v| width * (0.55 + 0.76 * v));
        for j in 0..3 {
            let j = j as f32;
            let strand = |v: f32| {
                let d = f * v;
                let a = 13. * d + 2.094 * j - 10. * t + n;
                let r = width * (0.15 + 0.28 * v) * (v * 2.92).sin();
                let q = add(path(d), mul(b.side, r * a.cos()));
                [q[0], q[1] + r * a.sin(), q[2]]
            };
            let life = 0.32 + 0.11 * (j + t * 19.).sin();
            k.plume(Sheet::Tongue, paint(2. + j + n, life, ink(c, g * 1.23)), 15, &strand, &|v| {
                width * (0.33 + 0.41 * v)
            })
        }
        let way = unit(less(end, mouth));
        for j in 0..k.many(17, 8) {
            let j = j as f32;
            let v = (t * 1.93 + noise(n * 33. + j)).fract();
            let q = add(path(f * v), [0., width * (noise(j + 26.) - 0.5) * 0.83, 0.]);
            k.streak(q, way, [0.25 + noise(j + 38.) * 0.51, 0.044], v, c, n * 17. + j)
        }
        if g > 0.04 {
            self.wake(k, mouth, &path, f, g, width)
        }
        k.halo(path(f), 0.79, c, g)
    }
    fn gather(&self, k: &mut Kit, mouth: P3, power: f32, i: usize) {
        if power <= 0.001 {
            return;
        }
        let (b, c, n) = (self.b, FIRE[i], i as f32);
        k.halo(mouth, 0.99 + n * 0.056, c, 2.41 * power);
        for eye in [i * 2, i * 2 + 1] {
            k.spark(b.anchor(&format!("Eye{eye}")), 0.177, 1.65 * power, c, 1.)
        }
        for j in 0..k.many(12, 5) {
            let j = j as f32;
            let f = (noise(j + 21.) + self.t * 1.37).fract();
            let r = (1. - f) * (1.16 + 0.42 * noise(j + 13.));
            let a = j * 2.399 + 3. * f;
            let q = add(add(mouth, mul(b.side, r * a.cos())), mul(b.forward, r * 0.61));
            k.spark(add(q, [0., r * a.sin(), 0.]), 0.047 + 0.108 * f, power * (PI * f).sin(), c, 1.)
        }
    }
    /// Pale lightning that jumps along the breath.
    fn wake(&self, k: &mut Kit, mouth: P3, path: &dyn Fn(f32) -> P3, f: f32, g: f32, width: f32) {
        let t = self.t;
        for n in 0..2 {
            let n = n as f32;
            let mut prev = mouth;
            for v in 1..=11 {
                let v = v as f32;
                let side = (v / 11. * PI).sin() * width;
                let q = path(v * f / 11.);
                let off = side * (noise((t * 24.).floor() + v * 17. + n) - 0.5) * 1.1;
                let up = (n * PI + v * 0.4 + t * 15.).cos() * 0.32 * side
                    + side * 0.136 * (6. * n + 4.1 * v + t * 23.).sin();
                let q = add(add(q, mul(self.b.side, off)), [0., up, 0.]);
                k.ribbon(prev, q, 0.028 * g, [0.92, 0.82, 1.16], 0.13, 0.13);
                prev = q
            }
        }
    }
    /// Stone, dust and light spiral up out of the ground into the heart.
    fn intake(&self, k: &mut Kit, open: f32) {
        let (p, h, t) = (self.land, self.heart, self.t);
        k.light(h, [0.117, 0.015, 1.], 67. * open, 8.3);
        let land = self.b.land.clone();
        for n in 0..k.many(26, 10) {
            let j = n as f32;
            let u = (noise(j + 61.) + t * (0.47 + 0.23 * noise(j))).fract();
            let spiral = |f: f32| {
                let a = j * 2.399 + f * 2.22 + t * 0.51;
                let r = (1. - f * f) * REACH * (0.61 + 0.37 * noise(j + 71.));
                let (x, z) = (p[0] + a.cos() * r, p[2] + a.sin() * r);
                [x, land.floor(x, z) + 0.11 + (h[1] - p[1]) * f * f + 0.35 * (f * PI).sin(), z]
            };
            let q = spiral(u);
            let size = (0.08 + 0.31 * noise(j + 72.).powi(3)) * open * (u * PI).sin();
            k.put(Stone::Basalt, q, [size, size * 1.69, size], [j + u * 5.6, u * 4., j], 0.);
            if n % 2 == 0 {
                let c = ink([0.18, 0.12, 0.65], open * 0.64);
                let tail = |f: f32| spiral((u - f * 0.36).max(0.));
                k.plume(Sheet::Breath, paint(2. + j, 0.31, c), 12, &tail, &|f| open * (0.23 + 0.29 * f))
            }
            k.vapour(q, (0.57 + u * 0.53) * open, j + 4., u, [0.14, 0.07, 0.24]);
            k.spark(q, 0.092, open * 1.2, [0.22, 0.7, 1.], 1.)
        }
    }
}
