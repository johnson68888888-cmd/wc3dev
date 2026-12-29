//! Shared leader effects, glowing ridges and volleys from the crown.
mod eclipse;
use super::{body::Body, kit::*};
use crate::deeds::{
    horde::Contact,
    show::storm::{P3, add, less, mul, unit},
};
pub(super) use eclipse::eclipse;
use std::f32::consts::PI;
pub(super) const GOLD: Hue = [1., 0.62, 0.17];
pub(super) const SOOT: Hue = [0.052, 0.043, 0.039];
const MELT: Hue = [1., 0.145, 0.009];
const SUN: Hue = [1., 0.53, 0.074];
pub(super) const SLIME: Hue = [0.31, 0.44, 0.03];

/// Light on something small, and the lamp in it.
pub fn pulse(k: &mut Kit, p: P3, c: Hue, lamp: Hue, gain: f32, size: f32) {
    if gain > 0.005 {
        k.halo(p, size, c, gain);
        k.light(add(p, [0., size * 0.28, 0.]), lamp, 6. * size * size * gain, size * 2.84)
    }
}
/// Heat runs together under a place that is about to be struck.
pub fn seethe(k: &mut Kit, p: P3, g: f32, r: f32, seed: f32, c: Hue) {
    if g <= 0. {
        return;
    }
    for i in 0..9 {
        let i = i as f32;
        let a = i * 2.399 + seed;
        let f = (noise(seed + i) + g * 0.94).fract();
        let d = r * (0.56 + noise(i + seed) * 0.45) * (0.96 - f * 0.42);
        let q = k.around(p, a, d, 0.045);
        let t = mix(q, p, 0.27);
        k.ribbon(q, [t[0], q[1], t[2]], 0.024 + 0.019 * g, ink(c, (0.39 + 0.98 * g) * g), 0.64, 0.08);
        k.spark([q[0], q[1] + 0.35 * ease(f), q[2]], 0.085, g * (1. - f), c, 1.35)
    }
}
impl Body<'_> {
    /// Where contact `e` lands.
    pub fn spot(&self, e: &Contact) -> P3 {
        self.ground(if e.along > 0. { e.along * self.reach } else { e.x }, e.z)
    }
    pub fn ground(&self, x: f32, z: f32) -> P3 {
        self.low(self.local(x, 0., z), 0.054)
    }
    pub fn origin(&self, e: &Contact) -> P3 {
        let [x, y, z] = e.origin;
        self.local(x, y, z)
    }
    /// Where a tip is at second `s` of the move.
    pub fn when(&self, name: &str, s: f32) -> P3 {
        if self.act.clip < 2 {
            return self.tip_at(name, self.act.phase(s));
        }
        self.fig.posed(name, self.kin.pose(self.act, s)).unwrap_or_else(|| self.anchor(name))
    }
}
/// The ground tears open in order down the line: plates lift, burn and sink back.
pub fn ridges(b: &Body, k: &mut Kit) {
    super::blows::draw(b, k);
    let c = b.tone.hue;
    for e in &b.act.events {
        let (p, age, i) = (b.spot(e), b.s - e.time, e.order);
        let a = 0.3 + 2.21 * i;
        if age < 0. {
            seethe(k, p, ease((age + 0.42) / 0.42), e.r, a, c);
            continue;
        }
        if age > 1.56 {
            continue;
        }
        let g = ease(age / 0.095) * (1. - ease((age - 0.47) / 0.88));
        k.ribbon(b.ground(e.x - 0.81, e.z - 0.15), b.ground(e.x + 0.82, e.z + 0.15), 0.17, ink(c, 1.44 * g), 0., 0.);
        k.strike(p[0], p[2], e.r * 0.79, 0.61, 1. - ease((age - 0.54) / 0.92));
        for j in 0..5 {
            let j = j as f32;
            let seed = 22. * i + j + 33.;
            let s = 0.45 + 0.51 * noise(seed);
            let q = b.ground(e.x + (noise(seed + 22.) - 0.5) * 0.96, e.z + (j - 2.) * 0.51);
            let h = (1.12 + 1.66 * noise(seed + 4.)) * (1. - (j - 2.).abs() * 0.19) * g;
            let roll = -0.12 + 0.23 * noise(seed + 3.);
            k.put(Stone::Basalt, add(q, [0., -0.25, 0.]), [s, h, s * 0.8], [a + j, 0.37, roll], 1.12 * g);
            if age < 0.7 {
                k.tongue(q, [h * 0.91 + 0.78, 0.58], age / 0.7, seed, ink(c, 1.45), mul(b.forward, 0.34))
            }
        }
        if i > 0. {
            k.debris(p, 1.12, age, i as i32 * 22, 0., true);
            k.spray(p, age / 0.49, b.forward, e.r, c, Spray::Hot.scatter(i as i32 * 24, 18))
        }
        pulse(k, p, c, b.tone.lamp, 1.38 * (-age * 6.).exp(), 1.59)
    }
}
/// Iron out of his crown, or bile out of the jailer's boils: aim, flight and landing share one path.
pub fn volley(b: &Body, k: &mut Kit) {
    let c = b.tone.hue;
    for e in b.act.events.iter().filter(|e| e.kind != "tick") {
        let hot = e.kind == "meteor";
        let age = b.s - e.time;
        let u = 1. + age / (e.time - e.release);
        if u < -0.44 || age > if hot { 1.6 } else { 2.55 } {
            continue;
        }
        let (p, src, seed) = (b.spot(e), b.origin(e), e.order * 21. + 9.);
        if u < 0. {
            let at = if hot { b.tip("Focus") } else { b.anchor(["Boil3", "Boil0", "Boil2"][e.order as usize % 3]) };
            k.halo(at, 0.82, c, ease((0.43 + u) / 0.43));
            continue;
        }
        let path = |f: f32| {
            let v = add(mix(src, p, f), mul(b.side, (e.order - 1.) * 0.48 * (PI * f).sin()));
            [v[0], v[1] + 4. * f * (1. - f) * if hot { 2.53 } else { 3.24 }, v[2]]
        };
        if u < 1. {
            seethe(k, p, ease(u), e.r, seed, c)
        }
        if u < 1.19 {
            flight(b, k, u, &path, hot, seed)
        }
        if age < 0. {
            continue;
        }
        if hot { crater(b, k, e, p, age, seed) } else { sump(b, k, e.order, e.r, p, age) }
    }
}
fn flight(b: &Body, k: &mut Kit, u: f32, path: &dyn Fn(f32) -> P3, hot: bool, seed: f32) {
    let c = b.tone.hue;
    let q = path(sat(u));
    let trail = |f: f32| path((u - (1. - f) * if hot { 0.24 } else { 0.16 }).max(0.));
    let g = 1. - ease((u - 1.) / 0.185);
    if hot {
        let size = [0.78 * g, 0.89 * g, 0.76 * g];
        k.put(Stone::Basalt, add(q, [0., -0.26, 0.]), size, [u * 7., 1.7 - u * 10., seed], 1.87);
        k.plume(Sheet::Breath, paint(seed, 0.18, ink(c, 1.28 * g)), 14, &trail, &|f| 0.34 + 1.07 * f);
        for i in 0..13 {
            let n = i as f32;
            let f = n / 13.;
            let v = add(trail(f), [0., (0.42 * noise(seed + n) - 0.22) * (1. - f), 0.]);
            k.vapour(v, 0.86 * g * (1.36 - f), seed + n, 0.76 - f * 0.52, SOOT);
            k.spark(v, 0.156, g * (0.54 + f), GOLD, 1.)
        }
    } else {
        let size = [0.92 * g, 0.89 * g, 0.97 * g];
        k.put(Stone::Gob, add(q, [0., -0.18, 0.]), size, [seed, -7. * u, seed], 0.95);
        k.trail(&trail, 9, 0.114, ink(c, 0.58 * g), 0.87);
        for j in 0..9 {
            let j = j as f32;
            let v = add(trail(j / 10.), [0., -0.48 * (1. - j / 9.) * noise(j + 65.), 0.]);
            k.drop(v, 0.092 * g, j / 10., SLIME)
        }
    }
    pulse(k, q, c, b.tone.lamp, 0.87 * g, 0.925)
}
fn crater(b: &Body, k: &mut Kit, e: &Contact, p: P3, age: f32, seed: f32) {
    let (c, r, n) = (b.tone.hue, e.r, seed as i32);
    k.debris(p, r, age, n, 0., true);
    k.mark(SCORCH, p, r * 2.7, paint(seed, age, [2.2, 0.75, 0.2]), Some(seed));
    let u = age / 0.5;
    let up = add(p, [0., r * 0.7 * ease(u * 1.5), 0.]);
    k.mark(DIRT, up, r * (0.9 + 1.7 * ease(u * 1.6)), paint(seed, u, [0.2, 0.14, 0.1]), None);
    for i in 0..4 {
        let i = i as f32;
        let (a, v) = (i * 2.4 + seed, (age - 0.05 * i) / 1.3);
        let q = add(p, [a.sin() * r * 0.5, r * (0.35 + 0.9 * v), a.cos() * r * 0.5]);
        k.puff(q, r * (0.9 + 1.2 * v), seed + i, v, [0.13, 0.105, 0.095])
    }
    k.fault(p, age, r, c, seed);
    k.spray(p, age / 0.51, b.forward, r * 1.76, c, Spray::Hot.scatter(n, 41));
    k.strike(p[0], p[2], r, 0.74, 1. - ease((age - 0.52) / 0.97));
    pulse(k, p, c, b.tone.lamp, (-age * 7.).exp() * 2.8, r);
    for j in 0..6 {
        let j = j as f32;
        let u = age / (0.57 + 0.065 * j);
        if u < 1. {
            let lean = [0.66 * (j * 2.4).sin(), 0., 0.66 * (j * 2.4).cos()];
            k.tongue(p, [2.93 - j * 0.27, 1.05], u, j + seed, ink(c, 1.27), lean)
        }
    }
}
/// A sump of bile that bubbles up with each of its bites.
pub fn sump(b: &Body, k: &mut Kit, n: f32, r: f32, p: P3, age: f32) {
    if age > 2.47 {
        return;
    }
    let c = b.tone.hue;
    let wet = ease(age / 0.18) * (1. - ease((age - 2.01) / 0.44));
    let flash = (-(age % 1.) * 6.).exp();
    k.strike(p[0], p[2], 0.88 * r, 0.68, wet);
    k.spill(p, r * 0.98, 11. + n * 17., [age, 1. - ease((age - 1.95) / 0.5)], BILE, 8);
    for i in 0..13 {
        let j = i as f32;
        let u = (age * 1.6 + noise(j + 12. + n)).fract();
        let (a, d) = (2.399 * j, r * (0.17 + 0.78 * noise(j + 20. + n)));
        let v = add(p, [a.cos() * d, u * (0.62 + 0.57 * flash), a.sin() * d]);
        k.vapour(v, wet * (0.49 + 0.77 * u), j + 25., u, [0.109, 0.192, 0.023]);
        if i % 3 == 0 {
            k.drop(v, 0.061 * wet, u, [0.28, 0.45, 0.003])
        } else {
            k.spark(v, 0.144, wet * (0.743 + 1.26 * flash) * (1. - u), c, 1.)
        }
    }
    pulse(k, p, c, b.tone.lamp, flash, 1.67);
    k.spray(p, age / 0.46, b.forward, r * 1.49, c, Spray::Venom.scatter(99 + n as i32, 34));
    for j in 0..6 {
        k.toss(
            Stone::Gob,
            p,
            j,
            41 + n as i32,
            age,
            Toss { reach: r * 1.01, up: r * 0.58, size: 0.18 * wet, wet: 0.91 },
        )
    }
}
/// His crown bursts where he struck: `age` below 0 while it still gathers.
pub fn blast(k: &mut Kit, p: P3, age: f32, r: f32, c: Hue, lamp: Hue) {
    if !(-0.65..=1.52).contains(&age) {
        return;
    }
    if age < 0. {
        let f = 1. + age / 0.65;
        seethe(k, p, f, r, 19., c);
        k.halo(p, 2., c, f * f);
        for i in 0..5 {
            let i = i as f32;
            let q = add(p, [0.53 * (i * 2.4).sin(), 0., 0.53 * (i * 2.4).cos()]);
            k.tongue(q, [f * 1.4, 0.45], (i * 0.31 + f * 0.63).fract(), i, ink(c, f), [0.; 3])
        }
        return;
    }
    k.fault(p, age, r, c, 21.);
    pulse(k, p, c, lamp, 2.6 * (-age * 6.).exp(), 2.52);
    k.spray(p, age / 0.645, [0., 1., 0.], r * 1.57, c, Spray::Spark.scatter(75, 57));
    for j in 0..12 {
        let i = j as f32;
        let u = age / (0.56 + i * 0.033);
        let (a, d) = (i * 2.399, (j % 4) as f32 * 0.39);
        if u < 1. {
            let q = add(p, [a.sin() * d, 0., a.cos() * d]);
            let lean = [0.3 * a.sin(), 0., 0.3 * a.cos()];
            k.tongue(q, [5.2 - d * 2.15, 1.33], u, 18. + i, ink([1., 0.44, 0.043], 1.2), lean)
        }
    }
}
