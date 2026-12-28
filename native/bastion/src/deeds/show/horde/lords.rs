//! What the four leaders share, and the broken sun king: ridges of glowing schist, iron stars from his crown, and the
//! black sun he pulls down with his hammer. The web game's boss-effects, eclipse, eclipse-floor and eclipse-sky.
use super::{body::Body, kit::*};
use crate::deeds::{
    horde::Contact,
    show::storm::{P3, add, less, mul, unit},
};
use std::f32::consts::PI;
const GOLD: Hue = [1., 0.62, 0.17];
const SOOT: Hue = [0.052, 0.043, 0.039];
const MELT: Hue = [1., 0.145, 0.009];
const SUN: Hue = [1., 0.53, 0.074];
const SLIME: Hue = [0.31, 0.44, 0.03];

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
            k.put(Stone::Basalt, add(q, [0., -0.25, 0.]), [s, h, s * 0.8], a + j, 0.37, roll, 1.12 * g);
            if age < 0.7 {
                k.tongue(q, h * 0.91 + 0.78, 0.58, age / 0.7, seed, ink(c, 1.45), mul(b.forward, 0.34))
            }
        }
        if i > 0. {
            k.debris(p, 1.12, age, i as i32 * 22, 0., true);
            k.spray(p, age / 0.49, b.forward, e.r, c, i as i32 * 24, Spray::Hot, 18)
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
        k.put(Stone::Basalt, add(q, [0., -0.26, 0.]), size, u * 7., 1.7 - u * 10., seed, 1.87);
        k.plume(Sheet::Breath, seed, 0.18, ink(c, 1.28 * g), 14, &trail, &|f| 0.34 + 1.07 * f);
        for i in 0..13 {
            let n = i as f32;
            let f = n / 13.;
            let v = add(trail(f), [0., (0.42 * noise(seed + n) - 0.22) * (1. - f), 0.]);
            k.vapour(v, 0.86 * g * (1.36 - f), seed + n, 0.76 - f * 0.52, SOOT);
            k.spark(v, 0.156, g * (0.54 + f), GOLD, 1.)
        }
    } else {
        let size = [0.92 * g, 0.89 * g, 0.97 * g];
        k.put(Stone::Gob, add(q, [0., -0.18, 0.]), size, seed, -7. * u, seed, 0.95);
        k.curve(&trail, 0., 1., 9, 0.114, ink(c, 0.58 * g), 0., 0.87);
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
    k.mark(SCORCH, p, r * 2.7, seed, age, [2.2, 0.75, 0.2], Some(seed));
    let u = age / 0.5;
    let up = add(p, [0., r * 0.7 * ease(u * 1.5), 0.]);
    k.mark(DIRT, up, r * (0.9 + 1.7 * ease(u * 1.6)), seed, u, [0.2, 0.14, 0.1], None);
    for i in 0..4 {
        let i = i as f32;
        let (a, v) = (i * 2.4 + seed, (age - 0.05 * i) / 1.3);
        let q = add(p, [a.sin() * r * 0.5, r * (0.35 + 0.9 * v), a.cos() * r * 0.5]);
        k.puff(q, r * (0.9 + 1.2 * v), seed + i, v, [0.13, 0.105, 0.095])
    }
    k.fault(p, age, r, c, seed);
    k.spray(p, age / 0.51, b.forward, r * 1.76, c, n, Spray::Hot, 41);
    k.strike(p[0], p[2], r, 0.74, 1. - ease((age - 0.52) / 0.97));
    pulse(k, p, c, b.tone.lamp, (-age * 7.).exp() * 2.8, r);
    for j in 0..6 {
        let j = j as f32;
        let u = age / (0.57 + 0.065 * j);
        if u < 1. {
            let lean = [0.66 * (j * 2.4).sin(), 0., 0.66 * (j * 2.4).cos()];
            k.tongue(p, 2.93 - j * 0.27, 1.05, u, j + seed, ink(c, 1.27), lean)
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
    k.spill(p, r * 0.98, 11. + n * 17., age, 1. - ease((age - 1.95) / 0.5), BILE, 8);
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
    k.spray(p, age / 0.46, b.forward, r * 1.49, c, 99 + n as i32, Spray::Venom, 34);
    for j in 0..6 {
        k.toss(Stone::Gob, p, j, 41 + n as i32, age, r * 1.01, r * 0.58, 0.18 * wet, 0.91)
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
            k.tongue(q, f * 1.4, 0.45, (i * 0.31 + f * 0.63).fract(), i, ink(c, f), [0.; 3])
        }
        return;
    }
    k.fault(p, age, r, c, 21.);
    pulse(k, p, c, lamp, 2.6 * (-age * 6.).exp(), 2.52);
    k.spray(p, age / 0.645, [0., 1., 0.], r * 1.57, c, 75, Spray::Spark, 57);
    for j in 0..12 {
        let i = j as f32;
        let u = age / (0.56 + i * 0.033);
        let (a, d) = (i * 2.399, (j % 4) as f32 * 0.39);
        if u < 1. {
            let q = add(p, [a.sin() * d, 0., a.cos() * d]);
            let lean = [0.3 * a.sin(), 0., 0.3 * a.cos()];
            k.tongue(q, 5.2 - d * 2.15, 1.33, u, 18. + i, ink([1., 0.44, 0.043], 1.2), lean)
        }
    }
}

const IMPACT: f32 = 3.1;
const INNER: f32 = 3.;
const OUTER: f32 = 7.5;
const TRAVEL: f32 = 0.78;
pub fn eclipse(b: &Body, k: &mut Kit) {
    let (t, age) = (b.s, b.s - IMPACT);
    if t > b.act.seconds {
        return;
    }
    let pit = b.low(b.when("Edge", IMPACT), 0.062);
    let edge = b.tip("Edge");
    let rise = ease((t - 0.42) / 1.17);
    let split = ease((age - 0.15) / 0.91);
    let gain = rise * (1. - split);
    let drawn = bell(t, 1.33, 2.46, 2.68, 2.94);
    let r =
        if k.solo { 3.31 } else { 2.38 } * (0.37 + 0.63 * rise) * (1. - 0.13 * ease((t - 2.47) / 0.284) + 0.26 * split);
    let sun = add(b.local(-2.54, 6.51, -2.55), [0., -2.91 * (1. - rise), 0.]);
    let shake = 0.034 * bell(t, 1.42, 2.41, 2.47, 2.65) + if age >= 0. { 0.32 * (-age * 5.55).exp() } else { 0. };
    k.jolt([pit[0], pit[2], shake * 2.4]);
    let dim = 0.93 * bell(t, 0.42, 1.89, 3.12, 5.42) * (1. - 0.67 * bell(age, -0.029, 0.006, 0.027, 0.204));
    k.veil(Veil::Sun, b.root, pit, OUTER * (0.84 + 0.52 * rise), t * 0.49, dim);
    if gain > 0.002 {
        sky(k, sun, r, t, age, gain)
    }
    planted(b, k, t);
    hammer(b, k, edge, drawn, pit, sun, r);
    floor(b, k, pit, t, age);
    if age >= 0. {
        ejecta(b, k, pit, age);
        ash(k, sun, r, age)
    }
}
/// He sets his foot down to carry the sun.
fn planted(b: &Body, k: &mut Kit, t: f32) {
    if t <= 0.49 || t >= 1.23 {
        return;
    }
    let boot = b.ground(0.58, 1.01);
    let u = (t - 0.49) / 0.74;
    for i in 0..11 {
        let a = i as f32 * 2.4;
        let q = add(boot, mul([a.sin(), 0., a.cos()], 1.93 * u));
        k.dust(q, 0.68 + u, i as f32, u, [0.191, 0.13, 0.093]);
        k.toss(Stone::Clod, boot, i, 11, t - 0.49, 1.61, 0.68, 0.15 * (1. - u), 0.13)
    }
}
/// The black sun. Arches of plasma leave its limb, turn over and fall back.
fn sky(k: &mut Kit, mid: P3, r: f32, t: f32, age: f32, gain: f32) {
    k.vision(Vision::Sky, [mid[0], mid[1], mid[2], r, t, ease((age - 0.12) / 0.93), gain, 0.]);
    let look = unit(less(k.eye, mid));
    let right = unit([look[2], 0., -look[0]]);
    let up = unit([-look[1] * look[0], look[0] * look[0] + look[2] * look[2], -look[1] * look[2]]);
    let ray = |a: f32, rho: f32, deep: f32| {
        add(mid, add(add(mul(right, a.sin() * rho), mul(up, a.cos() * rho)), mul(look, deep)))
    };
    for n in 0..k.many(13, 5) {
        let i = n as f32;
        let u = (noise(i + 35.) + t * (0.32 + 0.23 * noise(i + 92.))).fract();
        let alpha = (u * PI).sin() * gain;
        let a = i * 2.399 + t * 0.16 + 0.34 * noise(i);
        let span = 0.26 + noise(i + 52.) * 0.65;
        let h = 0.12 + 0.49 * noise(i + 71.).powi(2);
        let arc = |f: f32| {
            let s = (PI * f).sin();
            let turn = a + span * (f - 0.5) + 0.14 * s * (4. * u + i).sin();
            ray(turn, r * (0.986 + s * (h * alpha + 0.037 * (f * 11. + i + t * 5.).sin())), 0.23 * s)
        };
        let c = ink([1., 0.194, 0.019], alpha * 1.82);
        k.plume(Sheet::Tongue, i, u, c, 12, &arc, &|f| r * (0.039 + 0.087 * (f * PI).sin()));
        k.curve(&arc, 0.04, 0.96, 13, 0.035, ink(GOLD, alpha * 0.94), 0., 0.37);
        k.spark(arc(u), 0.137, alpha, GOLD, 1.)
    }
}
/// The hammer drinks the sun, grows a shell of fire about its head and comes down with it.
fn hammer(b: &Body, k: &mut Kit, edge: P3, drawn: f32, pit: P3, sun: P3, r: f32) {
    let t = b.s;
    let heat = bell(t, 0.78, 2.51, 3.12, 3.57);
    if heat <= 0. {
        return;
    }
    pulse(k, edge, SUN, [1., 0.235, 0.009], heat * (0.69 + drawn * 0.6), 1.44);
    if heat > 0.14 {
        seethe(k, pit, heat, INNER, 87., MELT)
    }
    for j in 0..if drawn > 0. { k.many(5, 2) } else { 0 } {
        let j = j as f32;
        let angle = t * 1.1 + j * 2.399;
        let arc = |f: f32| {
            let turn = angle
                + f * (0.76 + 0.28 * noise(j * 15.))
                + 0.12 * (f * 7. + t * 3. + j * 12.).sin()
                + 0.047 * (f * 23. + t * 9. + j).sin();
            let rho = r * (1. - f) * (1. + 0.36 * (f * PI).sin());
            let q = add(mix(sun, edge, f), mul(b.forward, rho * turn.cos()));
            [q[0], q[1] + turn.sin() * rho + (f * PI).sin() * 1.04, q[2]]
        };
        let u = (t * 1.56 + noise(j)).fract();
        k.plume(Sheet::Breath, 6. + j, 0.24, ink(MELT, drawn * 0.36), 17, &arc, &|f| 0.56 - 0.364 * f);
        k.curve(&arc, (u - 0.31).max(0.), u, 12, 0.032, ink(SUN, drawn * 0.92), 0., 0.87);
        k.spark(arc(u), 0.24, drawn * 2., SUN, 1.)
    }
    let swell = bell(t, 2.33, 2.843, 3.113, 3.349);
    if swell > 0.001 {
        k.shell(&b.fig, edge, swell)
    }
    if t > 2.905 && t < IMPACT + 0.21 {
        let head = t.min(IMPACT);
        let lo = (t - 0.244).max(2.91);
        let gone = ease((t - IMPACT) / 0.21);
        let when = |f: f32| head - (head - lo) * f;
        k.strip(Sheet::Slash, 7., gone, ink(SUN, 1.78), 32, &|f| {
            let (p, grip) = (b.when("Edge", when(f)), b.when("MaceGrip", when(f)));
            [mix(grip, p, 0.19), mix(grip, p, 1.35)]
        });
        let c = ink(MELT, 1.33 * (1. - gone));
        k.plume(Sheet::Tongue, 15., 0.36, c, 26, &|f| b.when("Edge", when(f)), &|f| 3.3 * (1. - f))
    }
}
fn ejecta(b: &Body, k: &mut Kit, pit: P3, age: f32) {
    if age >= 1.29 {
        return;
    }
    pulse(k, pit, GOLD, [1., 0.082, 0.004], 4.1 * (-age * 7.).exp(), 3.45);
    if age < 0.16 {
        k.halo(add(pit, [0., 1.12, 0.]), 3.15, [1., 0.91, 0.64], 3. * (1. - age / 0.16).powi(3))
    }
    k.spray(pit, age / 0.76, b.forward, 6.4, SUN, 43, Spray::Hot, 68);
    k.debris(pit, 4.71, age, 66, 0., true);
    for j in 0..k.many(12, 5) {
        let j = j as f32;
        let u = age / (0.46 + 0.43 * noise(j + 92.));
        let v = [(j * 2.4).sin(), 0., (j * 2.4).cos()];
        if u < 1. {
            let q = add(pit, mul(v, 0.73));
            k.tongue(q, 6.38 - 0.33 * j, 2.02, u, j + 24., ink(MELT, 1.53), mul(v, 0.37))
        }
    }
}
/// Cooled pieces of the broken star fall behind the king.
fn ash(k: &mut Kit, sun: P3, r: f32, age: f32) {
    if age <= 0.14 || age >= 2.48 {
        return;
    }
    for n in 0..k.many(28, 8) {
        let i = n as f32;
        let (a, g) = (i * 2.399, noise(32. + i));
        let u = (age - 0.14 - g * 0.55) / (0.96 + 0.61 * noise(i + 16.));
        if !(0. ..1.).contains(&u) {
            continue;
        }
        let q = add(sun, [a.sin() * r * (0.67 + u), a.cos() * r * 0.69, a.cos() * 2.11 * u]);
        let low = k.floor(q[0], q[2]);
        let q = [q[0], q[1] * (1. - u * u) + low * u * u + 2.17 * u * (1. - u), q[2]];
        let way = unit([-a.sin() * 0.26, 1., 0.]);
        k.streak(q, way, 0.65 + 1.36 * g, 0.053 + 0.05 * g, u, MELT, i + 41.);
        k.spark(q, 0.13 + 0.15 * g, 1. - u, SUN, 1.)
    }
}
/// Lava under a crust, plates that a pressure front levers out of it, and the ring that runs to its edge.
fn floor(_b: &Body, k: &mut Kit, p: P3, t: f32, age: f32) {
    if t < 1.13 {
        return;
    }
    let pre = bell(t, 1.13, 2.55, 2.87, 3.13);
    let cool = 1. - ease((age - 1.16) / 1.65);
    let warn = bell(t, 1.13, 2.68, 3.08, 3.25);
    k.vision(Vision::Floor, [p[0], p[2], age, warn, 1. - ease((age - 0.83) / 1.97), 0., 0., 0.]);
    for i in 0..k.many(44, 17) {
        plate(k, p, i, pre, age, t, cool)
    }
    if age < 0. {
        return;
    }
    k.strike(p[0], p[2], INNER + 0.82, 0.93, cool);
    if age < 1.17 {
        k.fault(p, age, INNER, MELT, 49.)
    }
    if age < 1.35 {
        let power = 69. * (1. - ease((age - 0.27) / 1.08));
        k.light(add(p, [0., 1.49, 0.]), [1., 0.087, 0.005], power, 8.4)
    }
    if age > TRAVEL + 0.34 {
        return;
    }
    let rho = if age < 0.09 { INNER * ease(age / 0.09) } else { INNER + (OUTER - INNER) * sat(age / TRAVEL) };
    let g = 1. - ease((age - TRAVEL) / 0.33);
    for n in 0..k.many(49, 23) {
        let i = n as f32;
        let a = i * 2.399;
        let q = k.around(p, a, rho - 0.3 * noise(i), 0.064 + 0.29 * noise(27. + i));
        if n % 3 == 0 {
            let way = unit([a.sin(), 0.44, a.cos()]);
            k.streak(q, way, 0.32 + 0.85 * noise(i), 0.035, g * 0.42, [1., 0.26, 0.047], i)
        }
        if n % 2 == 0 {
            k.dust(q, 1.83 * g, i + 39., 0.22 + 0.4 * noise(i), [0.33, 0.16, 0.079])
        }
    }
}
fn plate(k: &mut Kit, p: P3, n: i32, pre: f32, age: f32, t: f32, cool: f32) {
    let i = n as f32;
    let a = i * 2.399 + 0.34 * noise(i);
    let h = noise(i + 97.);
    let d = 1.38 + (OUTER - 1.47) * noise(i + 37.);
    let q = k.around(p, a, d, 0.064);
    let u = age - TRAVEL * ((d - INNER) / (OUTER - INNER)).max(0.);
    if u < 0. {
        // Small stones lift out of the ground while the sun is held over it.
        let g = pre * (0.31 + 1.08 * h);
        let v = 0.137 + 0.48 * noise(i + 23.).powi(3);
        if g > 0.004 {
            let at = add(q, [0., g * (0.91 + 1.43 * noise(34. + i)), 0.]);
            k.put(Stone::Basalt, at, [v * g, 1.64 * v * g, v * g], a, t + i, t * 1.6, 1.26 * g);
            k.spark(q, 0.12 + v, g * 0.8, MELT, 1.)
        }
        return;
    }
    let fall = ease((u - 0.15) / (0.34 + 0.27 * h));
    let sink = ease((u - 0.94) / 1.03);
    let lift = ease((u + 0.023) / 0.143) * (1. - 0.73 * fall) * (1. - sink);
    let w = 0.86 + 1.26 * h * h;
    let size = (1. - sink) * w;
    let at = add(q, [0., -0.14 + 0.32 * lift - 0.4 * sink, 0.]);
    let high = (1.32 + 3.63 * h * h) * lift + 0.72;
    let hot = 1.48 * (1. - fall) + 0.32 * cool;
    if sink < 1. {
        k.put(Stone::Basalt, at, [size, high, size * 0.84], a, 0.57 + lift * 0.59, 0.31 * i.sin(), hot)
    }
    if u < 0.6 {
        let v = k.around(p, a, d + u * 2.17, 0.194 + 0.98 * u);
        k.dust(v, (1.34 + u * 2.) * w, i + 21., u / 0.6, [0.23, 0.128, 0.079]);
        if n % 3 == 1 {
            let lean = [0.33 * a.sin(), 0., 0.33 * a.cos()];
            k.tongue(q, 1.83 * h + 1.09, 1.19, u / 0.6, i + 16., MELT, lean)
        }
    }
    if u > 0.36 && u < 1.66 && n % 3 == 0 {
        let f = (u - 0.36) / 1.3;
        let v = add(q, [f * 0.86, 0.37 + 1.77 * f, 0.]);
        k.vapour(v, (1.18 + 1.09 * f) * w, i + 32., f, [0.137, 0.082, 0.061])
    }
}
