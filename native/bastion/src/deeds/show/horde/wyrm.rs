//! The three-headed eater of souls: a lance of black fire, two jaws of frost, and the vortex into which three breaths
//! feed a heart of stolen souls. The web game's dragon-breath, boss-ultimates, wyrm-core, wyrm-rift and wyrm-souls.
use super::{body::Body, kit::*, lords::*};
use crate::deeds::{
    horde::{Contact, Prey},
    show::storm::{P3, add, less, mul, unit},
};
use std::f32::consts::PI;
const HOAR: Hue = [0.102, 0.68, 1.];
const SOUL: Hue = [0.56, 0.17, 1.];
const COLD: Hue = [0.095, 0.303, 1.];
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

/// The bite of the middle head tears a soul out of the third wound.
pub fn soul(k: &mut Kit, p: P3, age: f32, r: f32, jaws: &[P3], c: Hue, lamp: Hue) {
    if !(0. ..=1.14).contains(&age) {
        return;
    }
    let mid = add(p, [0., 0.98, 0.]);
    if age <= 0.65 {
        pulse(k, mid, c, lamp, 1.5 * (-age * 8.).exp(), r * 1.08);
        k.spray(mid, age / 0.6, [0., 1., 0.], r * 1.32, c, 28, Spray::Spark, 23)
    }
    for (n, jaw) in jaws.iter().enumerate() {
        let j = n as f32;
        let u = sat((age - 0.092 * j) / 0.89);
        if u <= 0. || u >= 1. {
            continue;
        }
        let side = unit(beside(less(*jaw, mid)));
        let path = |f: f32| {
            let g = (f * PI).sin();
            let q = add(mix(mid, *jaw, f), mul(side, g * (j - 1.) * 1.24));
            [q[0], q[1] + g * (1.23 + j * 0.43 + 0.32 * (f * 9. + j).cos()), q[2]]
        };
        k.curve(&path, (u - 0.38).max(0.), u, 14, 0.134, ink(SOUL, 1.37), 0., 0.87);
        k.halo(path(u), 0.57, SOUL, 1.38 * (u * PI).sin())
    }
}
/// A stream sampled by elapsed time. Its near end stays in the mouth, its leading edge arrives with each hit.
pub fn breath(b: &Body, k: &mut Kit, ice: bool) {
    let heads: &[(u32, &str)] = if ice { &[(2, "FocusL"), (4, "FocusR")] } else { &[(1, "Focus")] };
    for &(head, tag) in heads {
        let events: Vec<&Contact> = b.act.events.iter().filter(|e| e.head == head).collect();
        let (Some(first), Some(last)) = (events.first(), events.last()) else { continue };
        let hold = if ice { last.release } else { last.time - 0.23 };
        let gain = bell(b.s, first.release - 0.83, first.release - 0.03, hold, last.time + 0.004);
        intake(b, k, tag, gain, ice);
        jet(b, k, &events, head as f32, tag, ice);
        for e in &events {
            splash(b, k, e, ice)
        }
    }
}
fn intake(b: &Body, k: &mut Kit, tag: &str, gain: f32, ice: bool) {
    if gain <= 0. {
        return;
    }
    let from = b.tip(tag);
    let (c, lamp) = if ice { (HOAR, COLD) } else { (b.tone.hue, b.tone.lamp) };
    pulse(k, from, c, lamp, 0.91 * gain, 1.27);
    for i in 0..13 {
        let i = i as f32;
        let d = (1. - (b.s * 1.45 + noise(i + 34.)).fract()) * 1.151;
        let a = i * 2.399 + b.s * 1.08;
        let q = add(add(from, mul(b.side, d * a.sin())), [0., d * a.cos(), 0.]);
        k.spark(q, 0.133, gain * 1.22, c, 1.)
    }
}
fn jet(b: &Body, k: &mut Kit, events: &[&Contact], head: f32, tag: &str, ice: bool) {
    let (t, first) = (b.s, events[0]);
    let (from, until) = (first.release, events[events.len() - 1].time);
    if t < from || t >= until + 0.26 {
        return;
    }
    let travel = first.time - first.release;
    let at = sat((t - first.time) / (until - first.time)) * (events.len() - 1) as f32;
    let end = mix(b.spot(events[at.floor() as usize]), b.spot(events[at.ceil() as usize]), at.fract());
    let end = if ice { end } else { add(end, [0., 0.47, 0.]) };
    let hi = sat((t - from) / travel);
    let lo = ease((t - until + 0.017) / 0.244);
    let left = 1. - ease((t - until + 0.02) / 0.266);
    if hi <= lo {
        return;
    }
    let line = |f: f32| {
        let u = lo + f * (hi - lo);
        let w = (PI * u).sin();
        let q = mix(b.when(tag, t - u * travel), end, u);
        let q = add(q, mul(b.side, w * 0.111 * (u * 15. + t * 14.).sin()));
        [q[0], q[1] + w * (if ice { 0.28 } else { 0.063 } + 0.095 * (21. * u - t * 17.).sin()), q[2]]
    };
    let c = if ice { HOAR } else { b.tone.hue };
    let (foot, grow) = if ice { (0.36, 1.39) } else { (0.56, 1.93) };
    k.plume(Sheet::Breath, head * 1.71, 0.055, ink(c, 0.98 * left), 19, &line, &|f| foot + f * grow);
    let core = ink(if ice { [0.74, 0.94, 1.] } else { [0.78, 0.48, 1.] }, 0.88 * left);
    k.plume(Sheet::Breath, head * 3.55, 0.177, core, 16, &line, &|f| 0.23 + f * 0.67);
    let fog = if ice { [0.235, 0.417, 0.515] } else { [0.126, 0.043, 0.229] };
    for j in 0..k.many(19, 9) {
        let j = j as f32;
        let u = (noise(j + 17.) + t * 2.416).fract();
        let d = 0.18 + 0.41 * u;
        let q = add(line(u), mul(b.side, d * (j * 4. + t * 7.).sin()));
        let q = add(q, [0., d * (j + t * 9.).cos(), 0.]);
        k.vapour(q, d * 1.6 * left, j + 3., 0.58 * u + 0.18, fog);
        k.spark(q, 0.092, 1.55 * left, c, 1.)
    }
    k.halo(line(1.), 1.25, c, left)
}
fn splash(b: &Body, k: &mut Kit, e: &Contact, ice: bool) {
    let (p, age, c) = (b.spot(e), b.s - e.time, if ice { HOAR } else { b.tone.hue });
    if age < 0. {
        if age > -0.25 {
            seethe(k, p, ease(1. + age / 0.25), 0.76, e.order, c)
        }
        return;
    }
    if age > 1.44 {
        return;
    }
    let g = 1. - ease((age - 0.46) / 0.87);
    if !ice {
        k.strike(p[0], p[2], 1.02, 0.585, g);
        if age < 0.79 {
            k.tongue(p, 1.71, 0.96, age / 0.79, e.order + 8., c, mul(b.forward, 0.78))
        }
        k.spray(p, age / 0.46, b.forward, 1.87, c, 31 + e.order as i32, Spray::Hot, 13);
        if e.order as i32 % 2 == 0 {
            k.fault(p, age, 1.04, c, e.order + 37.)
        }
        return;
    }
    let seed = e.order * 3. + e.head as f32;
    let size = ease(age / 0.125) * (1. - ease((age - 1.08) / 0.32));
    // One tall shard and two lower ones leaning away from it break out of the ground.
    for (n, (off, high)) in [(0f32, 1f32), (0.42, 0.62), (-0.36, 0.5)].into_iter().enumerate() {
        let i = seed + n as f32 * 5.;
        let q = b.low(add(add(p, mul(b.side, off)), mul(b.forward, off * 0.6 * (noise(i) - 0.5))), -0.05);
        let long = (0.95 + noise(i) * 1.35) * high * size;
        let lean = -0.14 * e.head as f32 * 0.4 + off * -0.7;
        let wide = 0.62 * size * (0.6 + 0.4 * high);
        k.put(Stone::Frost, add(q, [0., long * 0.42, 0.]), [wide, long, wide * 0.92], i, 0.2, lean, size)
    }
    let v = add(p, mul(b.forward, 0.49 * (noise(seed + 4.) - 0.5)));
    k.vapour(add(v, [0., 0.19 + 0.47 * age, 0.]), 1.55 * g, seed, age / 1.46, [0.27, 0.49, 0.61]);
    k.spray(p, age / 0.36, b.forward, 1.29, HOAR, seed as i32, Spray::Spark, 9)
}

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
/// When soul `i` sets out and how long it flies.
fn flight(i: i32) -> (f32, f32) {
    let f = i as f32 / (SOULS - 1) as f32;
    let wave = (i / 12) as f32 / 5.;
    let end = DRAW + 0.51 + (BURST - DRAW - 0.78) * (0.77 * (1. - (1. - f).powf(1.48)) + 0.23 * wave);
    let long = 0.51 - 0.21 * f + 0.069 * (2.4 * i as f32).sin();
    (end - long, long)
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
            k.spray(spot, u / 0.52, b.forward, 2.36, c, 21 + i as i32, Spray::Spark, 17);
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
        k.plume(Sheet::Breath, 4. + n, 0.19, body, 24, &|v| path(v * f), &|v| width * (0.55 + 0.76 * v));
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
            k.plume(Sheet::Tongue, 2. + j + n, life, ink(c, g * 1.23), 15, &strand, &|v| width * (0.33 + 0.41 * v))
        }
        let way = unit(less(end, mouth));
        for j in 0..k.many(17, 8) {
            let j = j as f32;
            let v = (t * 1.93 + noise(n * 33. + j)).fract();
            let q = add(path(f * v), [0., width * (noise(j + 26.) - 0.5) * 0.83, 0.]);
            k.streak(q, way, 0.25 + noise(j + 38.) * 0.51, 0.044, v, c, n * 17. + j)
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
            k.put(Stone::Basalt, q, [size, size * 1.69, size], j + u * 5.6, u * 4., j, 0.);
            if n % 2 == 0 {
                let c = ink([0.18, 0.12, 0.65], open * 0.64);
                let tail = |f: f32| spiral((u - f * 0.36).max(0.));
                k.plume(Sheet::Breath, 2. + j, 0.31, c, 12, &tail, &|f| open * (0.23 + 0.29 * f))
            }
            k.vapour(q, (0.57 + u * 0.53) * open, j + 4., u, [0.14, 0.07, 0.24]);
            k.spark(q, 0.092, open * 1.2, [0.22, 0.7, 1.], 1.)
        }
    }
    /// The heart grows with every soul it swallows and is crushed before it bursts.
    fn feed(&self, k: &mut Kit) {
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
    fn swallow(&self, k: &mut Kit, n: i32) {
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
        k.plume(Sheet::Breath, j, 0.19, ink(c, 0.94 * power), 10, &path, &|f| size * (1.35 - f));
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
    fn yaw(&self) -> f32 {
        self.b.forward[0].atan2(self.b.forward[2])
    }
    /// The soul of everybody the vortex holds is torn from the body, and flees when the heart bursts.
    fn lost(&self, k: &mut Kit, prey: &[Prey]) {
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
            k.plume(Sheet::Breath, 11. + j, 0.25, [0.11, 0.51, 1.18], 15, &tail, &|f| life * (0.68 - 0.63 * f));
            if burst < 0. {
                k.curve(&|f| path(f * u), 0., 1., 13, 0.047, [0.25, 0.81, 1.25], 0., 0.31);
                k.vapour(q, 0.98 * life, j, 0.29 + 0.55 * u, [0.113, 0.38, 0.64])
            }
            k.spark(at, 0.86 * life, 0.6, [0.16, 0.82, 1.], 1.)
        }
    }
    /// A spectral fan on either side of the spine. The living animal has no wings.
    fn wings(&self, k: &mut Kit, spread: f32) {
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
                k.plume(Sheet::Tongue, 5. + j, life, ink(c, 0.47 * power), 13, &arc, &wide);
                if n % 2 == 0 {
                    let edge = |f: f32| 0.21 * spread * (1. - f * f);
                    k.plume(Sheet::Breath, j, 0.26, ink(c, power * 0.61), 15, &arc, &edge)
                }
                k.spark(arc((noise(j + 2.) + t * 0.64).fract()), 0.11, 1.59 * power, c, 1.)
            }
        }
    }
    fn blast(&self, k: &mut Kit) {
        let (h, p, age, b) = (self.heart, self.land, self.age, self.b);
        const R: f32 = 3.24;
        pulse(k, h, [0.53, 0.33, 1.], [0.3, 0.127, 1.], 5.4 * (-age * 9.).exp(), 4.91);
        if age < 0.41 {
            let c = [1.38, 0.93, 2.25];
            k.plume(Sheet::Breath, 4., age / 0.41, c, 11, &|f| mix(h, p, f), &|f| 1.23 + 1.25 * f)
        }
        k.spray(h, age / 0.54, b.forward, 8.31, [0.45, 0.3, 1.], 71, Spray::Spark, 75);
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
                k.streak(q, way, (1.19 + 1.93 * noise(j)) * g, 0.037 + 0.112 * g, u, c, j + 15.)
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
            k.plume(Sheet::Tongue, j, 0.24 + u * 0.51, ink(c, 1.36 * g), 13, &arc, &wide);
            k.spark(arc(0.), 0.27, 1.47 * g, c, 1.);
            k.vapour(arc(0.), 0.91 + u, j + 12., u, [0.127, 0.057, 0.23])
        }
    }
}
