//! The four laments of the grieving father. Blood wept out of his ruby falls on one man and creeps home. A corridor of
//! ribs grows out of the ground and shuts like a chest. Souls are wrung out of the living and the earth rises after
//! them. The bell of the last night hangs over the field, time stands still under it, and then it falls.
use super::{
    body::Body,
    father::{BLOOD, RED_LAMP, SOUL},
    ground::Wave,
    kit::*,
    lords::pulse,
};
use crate::deeds::show::{
    dice,
    ink::{place, rod},
    storm::{P3, TAU, add, cross, less, mul, spun, unit},
};
use std::f32::consts::PI;

const SOIL: Hue = [0.19, 0.155, 0.115];
const ASH: Hue = [0.13, 0.125, 0.14];
const MIST: Hue = [0.17, 0.018, 0.02];
/// The bell swings, holds time and falls, seconds from the toll.
const HANGS: f32 = 1.62;
const LOCK: f32 = 0.7;
const FALLS: f32 = 0.17;
/// Metres of the bell, and how high its mouth hangs.
const BELL: f32 = 4.2;
const HIGH: f32 = 3.7;

fn rare(i: i32, k: i32) -> f32 {
    dice(i, k).powf(2.5)
}
impl Kit {
    /// A drop of blood with a body, drawn out along `v`.
    fn clot(&mut self, p: P3, v: P3, size: f32, long: f32) {
        if size > 0.006 {
            let y = if v == [0.; 3] { [0., 1., 0.] } else { unit(v) };
            self.visions[Vision::Clot as usize].push(rod(p, y, size / long.sqrt(), size * long, [0.85, 0., 0., 0.]))
        }
    }
    /// A soul torn out of a living man; `t` is how far it is gone.
    pub fn wail(&mut self, p: P3, high: f32, long: f32, turned: P3, t: f32) {
        self.ghost(p, high, long, turned, t);
        if let Some(row) = self.visions[Vision::Ghost as usize].rows.last_mut().filter(|_| high >= 0.03) {
            (row[13], row[14]) = (1., t)
        }
    }
    /// A crown of blood thrown up `r` metres round, `high` and `out`.
    #[allow(clippy::too_many_arguments)]
    fn crown(&mut self, p: P3, r: f32, high: f32, out: f32, age: f32, [rise, hang, fall]: P3, seed: i32) {
        if age > 0. && age < rise + hang + fall {
            let mut row = [0.; 16];
            row[..12].copy_from_slice(&[p[0], p[2], seed as f32, r, r, high, out, age, rise, hang, fall, seed as f32]);
            row[13] = 0.36;
            self.visions[Vision::Crown as usize].push(row)
        }
    }
    /// A rib rooted at `p` that bends over towards `inward`, leaning that way by `shut` radians.
    #[allow(clippy::too_many_arguments)]
    fn rib(&mut self, p: P3, inward: f32, tall: f32, thick: f32, shut: f32, gore: f32, seed: i32) {
        if tall > 0.05 {
            let [x, y, z] = spun([thick, tall, tall], inward, shut, 0.);
            self.visions[Vision::Rib as usize].push(place(p, x, y, z, [gore, (seed % 17) as f32, 0., 0.]))
        }
    }
}
/// A rope of blood along `path` between two shares of it: beads that run into each other and shed drops.
fn rope(k: &mut Kit, path: &dyn Fn(f32) -> P3, tail: f32, head: f32, wide: f32, seed: i32) {
    let long = far(path(tail), path(head)).max(0.05);
    let n = ((long / (wide * 0.4)).ceil() as i32).clamp(3, if k.solo { 64 } else { 22 });
    for i in 0..n {
        let f = (i as f32 + 0.5) / n as f32;
        let u = tail + (head - tail) * f;
        let way = less(path((u + 0.015).min(1.)), path((u - 0.015).max(0.)));
        // It swells at its head and pinches into drops towards its tail.
        let pinch = 1. - 0.55 * (1. - f) * (0.5 + 0.5 * (i as f32 * 1.9 + k.time * 14. + seed as f32).sin());
        let own = i + seed * 71;
        let size = wide
            * (0.25 + 0.75 * f.powf(0.7))
            * pinch
            * (0.6 + 0.7 * dice(own, 5))
            * if i == n - 1 { 1.25 } else { 1. };
        let off = [dice(own, 6) - 0.5, dice(own, 7) - 0.5, dice(own, 8) - 0.5];
        k.clot(add(path(u), mul(off, wide * (0.5 + 0.5 * (1. - f)))), way, size, 2.4 + 1.6 * dice(own, 9));
        if i % 3 == 0 {
            let id = i + seed * 53;
            let age = (1. - f) * 0.24;
            let off = [dice(id, 1) - 0.5, dice(id, 2) - 0.2 - 9. * age, dice(id, 3) - 0.5];
            k.clot(add(path(u), mul(off, wide * 2.4 + age)), add(way, [0., -1.5, 0.]), wide * 0.34 * dice(id, 4), 2.2)
        }
    }
}
/// The ruby bleeds into both hands until they are full, and he throws it: two ropes that wind about each other.
pub fn weep(k: &mut Kit, b: &Body, to: P3, u: f32) {
    const THROWS: f32 = 0.7;
    let ruby = b.anchor("Ruby");
    let hands = [b.anchor("HandR"), b.anchor("HandL")];
    let full = ease(u / 0.6) * (1. - ease((u - THROWS) / 0.1));
    pulse(k, ruby, BLOOD, RED_LAMP, 0.55 * ease(u * 3.) * (1. - ease((u - 0.8) / 0.2)), 0.7);
    for (i, &hand) in hands.iter().enumerate() {
        let own = i as i32;
        if u < THROWS {
            let side = if i == 0 { 1. } else { -1. };
            let path = |f: f32| {
                let sag = (PI * f).sin();
                let q = mix(ruby, hand, f);
                add(
                    q,
                    add(
                        mul(b.forward, 0.45 * sag),
                        [0., -0.3 * sag + 0.05 * (f * 9. - b.s * 11.).sin(), side * 0.1 * sag],
                    ),
                )
            };
            let head = sat(u * 2.6);
            rope(k, &path, (head - 0.75).max(0.), head, 0.085, own + 3);
        }
        gather(k, b, hand, full, own);
        if u > THROWS {
            let t = (u - THROWS) / (1. - THROWS);
            let mark = add(to, [0., 1., 0.]);
            let d = less(mark, hand);
            let across = unit(beside(d));
            let up = unit(cross(across, d));
            let path = |f: f32| {
                let turn = f * TAU * 1.15 + i as f32 * PI;
                let r = 0.42 * (PI * f).sin();
                let q = add(add(hand, mul(d, f)), [0., 0.8 * (PI * f).sin(), 0.]);
                add(q, add(mul(across, turn.cos() * r), mul(up, turn.sin() * r)))
            };
            let head = sat(t * 1.02).powf(1.25);
            rope(k, &path, (head - 0.42).max(0.), head, 0.24, own + 7);
            k.curve(&path, (head - 0.5).max(0.), head, 14, 0.12, ink(BLOOD, 0.45), 0., 0.95)
        }
    }
}
/// What has gathered turns about itself, a heavy lump that never keeps its shape.
fn gather(k: &mut Kit, b: &Body, hand: P3, full: f32, own: i32) {
    for j in 0..k.many(9, 4) {
        let id = j + own * 29;
        let a = j as f32 * 2.4 + b.s * (5. + 3. * dice(id, 1));
        let r = 0.2 * full * (0.3 + 0.8 * dice(id, 2)) * (1. + 0.25 * (b.s * 17. + j as f32).sin());
        let q = add(hand, [a.cos() * r, (a * 1.3).sin() * r - 0.03, a.sin() * r]);
        k.clot(q, [-a.sin(), 0.3, a.cos()], 0.25 * full * (0.5 + 0.6 * dice(id, 3)), 1.2)
    }
}
/// Blood wells up in both hands and runs out between the fingers.
pub fn brim(k: &mut Kit, b: &Body, u: f32, size: f32) {
    let full = size * ease(u * 2.) * (1. - ease((u - 0.86) / 0.14));
    pulse(k, b.anchor("Ruby"), BLOOD, RED_LAMP, 0.5 * full, 0.8);
    for (i, name) in ["HandR", "HandL"].into_iter().enumerate() {
        let hand = b.anchor(name);
        gather(k, b, hand, full, i as i32);
        for j in 0..k.many(7, 3) {
            let f = (b.s * 1.9 + dice(j + 9 * i as i32, 5)).fract();
            let q = add(hand, [0.12 * (dice(j, 6) - 0.5), -4.5 * f * f, 0.12 * (dice(j, 7) - 0.5)]);
            k.clot(q, [0.; 3], 0.09 * full * (1. - 0.6 * f), 1.4 + 2. * f)
        }
    }
}
/// It bursts on the man, stands for a moment as a crown, lies there, and what is left of him runs home to the ruby.
pub fn wept(k: &mut Kit, p: P3, way: P3, reach: f32, a: f32, seed: i32) {
    let mid = add(p, [0., 1., 0.]);
    pulse(k, mid, BLOOD, RED_LAMP, 0.4 * (-a * 9.).exp(), 1.3);
    k.jolt([p[0], p[2], 0.22 * (-a * 9.).exp()]);
    k.strike(p[0], p[2], 0.95, 0.4, 1. - ease((a - 1.6) / 1.1));
    k.crown(p, 0.42, 1.9, 1.15, a, [0.1, 0.06, 0.42], seed);
    k.crown(p, 0.8, 0.9, 0.9, a - 0.05, [0.09, 0.03, 0.34], seed + 5);
    k.spill(p, 1.3, seed as f32, a, 1. - ease((a - 1.7) / 1.1), mul(GORE, 0.4), 8);
    k.heave(p, 0.35, 1.5, 9, 0.34, Wave { age: a, pace: 13., hold: 0.9, heat: 0., wet: 0.7, tip: 0.55 }, seed);
    k.hurl(p, 0.5, a, 12, 4.2, 0.2, seed, 0.7);
    for i in 0..k.many(34, 16) {
        let id = i + seed * 43;
        let turn = i as f32 * 2.4 + dice(id, 1);
        let v = 1.2 + 4.2 * dice(id, 2);
        let lift = 1.5 + 5. * dice(id, 3);
        let y = 0.7 + lift * a - 8. * a * a;
        if y > 0. {
            let q = add(p, [turn.sin() * v * a, y, turn.cos() * v * a]);
            let dir = [turn.sin() * v, lift - 16. * a, turn.cos() * v];
            k.clot(q, dir, 0.05 + 0.2 * rare(id, 4), 1.9)
        }
    }
    for i in 0..k.many(5, 3) {
        let n = i as f32;
        let q = k.around(p, n * 2.4, 0.5 * noise(n), 0.7 + 0.9 * a);
        k.vapour(q, 1.2 + 1.2 * a, n + seed as f32, a / (0.9 + 0.5 * noise(n)), MIST)
    }
    let home = add(add(p, mul(way, -reach)), [0., 4.2, 0.]);
    for i in 0..k.many(9, 4) {
        let id = i + seed * 19;
        let u = (a - 0.32 - 0.5 * dice(id, 11)) / 0.75;
        if !(0. ..1.).contains(&u) {
            continue;
        }
        let from = k.around(p, i as f32 * 2.4, 0.9 * dice(id, 12), 0.05);
        let bow = [(dice(id, 13) - 0.5) * 2.2, 0.6 + dice(id, 14), (dice(id, 15) - 0.5) * 2.2];
        let path = |f: f32| add(mix(from, home, f * f), mul(bow, (PI * f).sin()));
        k.clot(path(u), less(path((u + 0.03).min(1.)), path(u)), 0.12 * (1. - 0.5 * u) * ease(u * 6.), 3.4);
        k.curve(&path, (u - 0.16).max(0.), u, 6, 0.05, ink(BLOOD, 0.6), 0., 0.95)
    }
}
/// The corridor runs from him to its end at `p`. Its ribs come up open, one pair after the other, and shut on the blow.
pub fn corridor(k: &mut Kit, p: P3, way: P3, long: f32, half: f32, age: f32) {
    const RUNS: f32 = 0.62;
    let side = beside(way);
    let yaw = way[0].atan2(way[2]);
    let pairs = ((long / 0.66).ceil() as i32).clamp(4, if k.solo { 17 } else { 9 });
    let shut = ease((age + 0.1) / 0.1);
    let strain = if (0. ..0.5).contains(&age) { 0.05 * (age * 60.).sin() * (-age * 9.).exp() } else { 0. };
    let at = |u: f32, off: f32| add(p, add(mul(way, (u - 1.) * long), mul(side, off)));
    for i in 0..pairs {
        let u = (i as f32 + 0.75) / pairs as f32;
        let t = age + (1. - u) * RUNS;
        if t <= -0.05 {
            continue;
        }
        for s in [-1., 1.] {
            let id = i * 2 + (s > 0.) as i32;
            let own = t - 0.05 * dice(id, 1);
            let gone = ease((age - 1.25 - 0.55 * dice(id, 2)) / 0.75);
            let up = (1. - (1. - sat(own / 0.15)).powi(3)) * (1. - gone);
            let q = at(u + 0.02 * (dice(id, 3) - 0.5), s * half * (1.02 + 0.12 * dice(id, 4)));
            let tall = (1.9 + 1.1 * u + 0.75 * rare(id, 5)) * (0.86 + 0.14 * shut);
            let foot = [q[0], k.floor(q[0], q[2]) - 0.3 - tall * 0.95 * (1. - up), q[2]];
            let away = yaw + if s > 0. { -PI * 0.5 } else { PI * 0.5 } + (dice(id, 6) - 0.5) * 0.34;
            let lean = -0.62 + (0.8 + 0.12 * dice(id, 7)) * shut + strain;
            k.rib(foot, away + PI, tall, 0.85 + 0.5 * dice(id, 8) + 0.2 * u, lean, 0.12 + 0.32 * dice(id, 9), id);
            // The ground stands open round each root.
            for j in 0..3 {
                let n = id * 5 + j;
                let open = super::ground::swing(own - 0.02 * j as f32, 1.5 - age.min(0.) + 0.5 * dice(n, 11));
                let q = add(q, add(mul(side, s * (0.12 + 0.2 * j as f32)), mul(way, (j as f32 - 1.) * 0.36)));
                let size = 0.24 + 0.26 * dice(n, 12);
                let turn = away + (j as f32 - 1.) * 0.7;
                k.plate(q[0], q[2], turn, [size * 1.2, size], open * (0.5 + 0.5 * dice(n, 13)), 0., n, 0., 0.35)
            }
            k.hurl(q, 0.2, own, 4, 3.6, 0.22, id + 9, 0.2);
            if i % 2 == 0 && own > 0. {
                k.dust(add(q, [0., 0.35 + own * 0.5, 0.]), 0.9 + own * 1.1, id as f32, own / 1.2, SOIL)
            }
        }
        spine(k, at(u - 0.02, 0.), yaw, t, age, i)
    }
    if age < 0. {
        return;
    }
    k.jolt([p[0], p[2], 0.4 * (-age * 8.).exp()]);
    for i in 0..5 {
        let q = at(i as f32 / 4., 0.);
        k.strike(q[0], q[2], half * 0.95, 0.55, 1. - ease((age - 1.6) / 1.2));
        if i % 2 == 0 {
            pulse(k, add(q, [0., 1., 0.]), BLOOD, RED_LAMP, 0.7 * (-age * 9.).exp(), half * 1.2)
        }
        // Shut, it presses the blood out between its ribs.
        k.crown(q, 0.35, 1.3 + 0.7 * dice(i, 3), 0.9, age - 0.02 * i as f32, [0.08, 0.04, 0.38], i * 7 + 3)
    }
    for i in 0..k.many(38, 16) {
        let u = dice(i, 31);
        let v = [dice(i, 32) - 0.5, 0.35 + 0.65 * dice(i, 33), dice(i, 34) - 0.5];
        let y = 1.2 + 6. * v[1] * age - 8. * age * age;
        if y > 0. {
            let q = add(at(u, 0.), [v[0] * 5. * age, y, v[2] * 5. * age]);
            k.clot(q, [v[0] * 5., 6. * v[1] - 16. * age, v[2] * 5.], 0.04 + 0.13 * rare(i, 35), 2.)
        }
    }
}
/// Vertebrae down the middle: short thorns that lift the man off his feet.
fn spine(k: &mut Kit, p: P3, yaw: f32, t: f32, age: f32, i: i32) {
    let up = sat((t - 0.08) / 0.12) * (1. - ease((age - 1.1 - 0.4 * dice(i, 41)) / 0.7));
    for j in 0..3 {
        let id = i * 3 + j;
        let q = k.around(p, dice(id, 42) * TAU, 0.38 * dice(id, 43), -0.15);
        let tall = (0.35 + 0.75 * rare(id, 44)) * up;
        let r = 0.09 + 0.08 * dice(id, 45);
        k.bone(
            q,
            [r, tall, r],
            [yaw + dice(id, 46) * TAU, (dice(id, 47) - 0.5) * 0.7, (dice(id, 48) - 0.5) * 0.7],
            0.55,
        )
    }
}
/// Souls are wrung out of the men and the ground follows them up: plates loosen, stones hang, all of it towards his ruby.
pub fn harvest(k: &mut Kit, p: P3, r: f32, u: f32, ruby: P3) {
    let to = less(ruby, p);
    let yaw = to[0].atan2(to[2]);
    k.heave(p, 0.2, r, 26, 0.42, Wave { age: u * 1.3, pace: 7., hold: 9., heat: 0., wet: 0., tip: 0.2 + 0.3 * u }, 5);
    for i in 0..k.many(30, 14) {
        let late = 0.45 * dice(i, 51);
        let f = sat((u - late) / (1. - late));
        let from = k.around(p, i as f32 * 2.4, r * (0.1 + 0.85 * dice(i, 52)).sqrt(), 0.);
        let high = (0.5 + 2.9 * dice(i, 53)) * f.powf(1.6);
        let pull = 0.16 * f * f * dice(i, 54);
        let wave = (u * 5. + i as f32).sin() * 0.06;
        let q = add(from, [to[0] * pull, high + wave, to[2] * pull]);
        let size = (0.06 + 0.24 * rare(i, 55)) * ease(f * 5.);
        k.lump(q, from, size, [i as f32, f * 2.4 + i as f32, f * 1.7], i, 0., 0.)
    }
    for i in 0..k.many(12, 6) {
        let late = 0.04 + 0.5 * i as f32 / 12.;
        let t = (u - late) / 0.46;
        if !(0. ..1.).contains(&t) {
            continue;
        }
        let from = k.around(p, i as f32 * 2.4 + 1., r * (0.2 + 0.7 * dice(i, 61)), 0.);
        let sway = [(dice(i, 62) - 0.5) * 2.4, 0.9 * dice(i, 63), (dice(i, 64) - 0.5) * 2.4];
        // First it clings to the ground, then it is torn away faster and faster.
        let path = |f: f32| {
            let g = f * f * (1.5 - 0.5 * f);
            add(mix(from, ruby, g), mul(sway, (PI * g).sin()))
        };
        let way = less(path((t + 0.04).min(1.)), path(t));
        let flat = way[0].hypot(way[2]);
        let pitch = flat.atan2(way[1].max(0.001)) * ease(t * 2.);
        let near = 1. - 0.72 * t * t;
        k.wail(path(t), 1.65 * near, 1. + 1.1 * t, [yaw + 0.4 * sway[0], pitch, 0.], t);
        for j in 0..3 {
            // Shreds of it stay on the way.
            let w = j as f32 * 2.1 + i as f32;
            let strand = |f: f32| {
                let g = path(f);
                let r = 0.3 * (1. - f) + 0.05;
                add(g, [(w + f * 9.).sin() * r, (w * 1.7 + f * 7.).cos() * r, (w + f * 8.).cos() * r])
            };
            k.curve(&strand, (t - 0.42).max(0.), t, 9, 0.045, ink(SOUL, 0.55), 0.1, 0.95)
        }
        k.vapour(path(t * 0.75), 1.5 * near, i as f32 * 1.9, 0.12 + t * 0.8, [0.1, 0.06, 0.17])
    }
    for i in 0..k.many(10, 5) {
        let n = i as f32;
        let f = (u * 1.7 + noise(n)).fract();
        let q = k.around(p, n * 2.4, r * (1.05 - 0.5 * f) * (0.6 + 0.4 * noise(n + 3.)), 0.25 + 0.5 * f);
        k.dust(q, 0.9 + 0.8 * f, n + 60., 0.15 + 0.8 * f, mul(ASH, ease(u * 2.)))
    }
    pulse(k, ruby, BLOOD, RED_LAMP, (0.25 + 0.2 * (u * 30.).sin()) * ease(u * 2.) + 0.5 * ease((u - 0.7) / 0.3), 0.9)
}
/// The thread snaps: what hung in the air falls, the plates slam shut, and the ground is left grey.
pub fn harvested(k: &mut Kit, p: P3, r: f32, a: f32, seed: i32) {
    pulse(k, add(p, [0., 0.9, 0.]), SOUL, [0.12, 0.05, 0.6], 1.1 * (-a * 9.).exp(), 1.7);
    k.jolt([p[0], p[2], 0.42 * (-a * 7.).exp()]);
    k.strike(p[0], p[2], r * 0.95, 0.5, 1. - ease((a - 1.7) / 1.2));
    k.heave(p, 0.2, r, 30, 0.5, Wave { age: a, pace: 16., hold: 1.1, heat: 0., wet: 0.15, tip: 0.85 }, seed);
    k.hurl(p, r * 0.7, a, 30, 6., 0.34, seed + 1, 0.1);
    k.skirt(p, 0.4, r * 1.25, a, 16, 1.5, ASH, seed);
    k.fault(p, a * 0.8, r * 0.7, mul(SOUL, 0.55), seed as f32);
    for i in 0..k.many(6, 3) {
        // The last of them do not reach him: they rise and are gone.
        let t = (a - 0.05 - 0.4 * dice(i + seed, 71)) / 1.1;
        if (0. ..1.).contains(&t) {
            let q = k.around(p, i as f32 * 2.4 + seed as f32, r * 0.75 * dice(i, 72).sqrt(), 0.2 + 3.1 * t * t);
            let show = (PI * t).sin();
            k.wail(q, 1.35 * show, 1. + 0.5 * t, [i as f32 * 1.7 + t, 0.15, 0.], 0.35 + 0.6 * t);
            k.vapour(q, 1.5, i as f32 + 30., 0.1 + 0.85 * t, [0.09, 0.055, 0.15])
        }
    }
    for i in 0..k.many(34, 14) {
        // Ash comes down for a long while.
        let id = i + seed * 11;
        let t = a / (1.4 + 1.3 * dice(id, 81));
        let turn = i as f32 * 2.4;
        let q = k.around(
            p,
            turn,
            r * 1.1 * dice(id, 82).sqrt() + 0.2 * (t * 5.).sin(),
            0.06 + 2.6 * (1. - t) * dice(id, 83),
        );
        k.leaf(q, 0.07 + 0.08 * dice(id, 84), i as f32, i as f32 + a * 2.2, t, [0.05, 0.047, 0.055])
    }
}
/// Where the bell is `age` seconds from the toll: its mouth above the ground and how far it leans.
fn hangs(age: f32) -> (f32, f32) {
    let show = ease((age + HANGS) / 0.55);
    let swing = |s: f32| 0.34 * (s * 6.83).sin();
    if age < -LOCK {
        return (HIGH + 1.1 * (1. - show), swing(age + HANGS) * show);
    }
    // Time stops it in the middle of its swing. Then it comes down upright.
    let fall = sat((age + FALLS) / FALLS);
    (HIGH * (1. - fall * fall), swing(HANGS - LOCK) * (1. - ease(fall * 1.6)))
}
/// His chains hold it over the field. Under it time stands still, and then he lets go.
pub fn tolling(k: &mut Kit, b: &Body, p: P3, age: f32) {
    let hook = add(p, [0., hangs(age).0 + BELL, 0.]);
    if age > -HANGS + 0.12 && age < -FALLS * 0.7 {
        for (i, name) in ["HandR", "HandL"].into_iter().enumerate() {
            let hand = b.anchor(name);
            let taut = ease((age + HANGS - 0.12) / 0.3);
            let slack = 1.3 - 1.1 * taut + 0.12 * (age * 11. + i as f32).sin() * f32::from(age < -LOCK);
            let path = |f: f32| add(mix(hand, hook, f * taut), [0., -slack * (PI * f).sin(), 0.]);
            k.chain(&path, 26, i as f32 * 2., 0.62)
        }
    }
    let ready = ease((age + HANGS) / 0.9);
    pulse(k, b.anchor("Ruby"), BLOOD, RED_LAMP, 0.6 * ready, 0.9);
}
/// The bell itself, what hangs in the air under it, and the stopped field.
pub fn vault(k: &mut Kit, p: P3, yaw: f32, r: f32, age: f32) {
    if age < -HANGS {
        return;
    }
    let (high, lean) = hangs(age);
    if age < 2.9 {
        let [x, y, z] = spun([BELL; 3], yaw, 0., -lean);
        let show = ease((age + HANGS) / 0.6);
        let heat = if age < 0. { 0.2 + 0.9 * ease((age + LOCK + 0.1) / 0.6) } else { 1.5 * (-age * 2.6).exp() };
        let own = [age, heat, show, p[1]];
        let foot = less(add(p, [0., high + BELL, 0.]), y);
        k.visions[Vision::Bell as usize].push(place(foot, x, y, z, own))
    }
    let drain = sat((age + LOCK + 0.25) / 0.25) * sat(1. - age / 0.35);
    if age < 0.4 {
        k.vision(Vision::Still, [p[0], p[1], p[2], r, age + LOCK, drain, 0., 0.])
    }
    if age >= 0. {
        return;
    }
    // Dust shaken loose by its swing falls until time stops, and then it hangs where it is.
    let clock = (age.min(-LOCK) + HANGS) + 0.03 * (age + LOCK).max(0.);
    let show = ease((age + HANGS) / 0.5);
    for i in 0..k.many(44, 20) {
        let fall = (clock * (0.7 + 0.5 * dice(i, 91)) + dice(i, 92)).fract();
        let turn = i as f32 * 2.4;
        let q = k.around(p, turn, r * 0.95 * dice(i, 93).sqrt(), 0.1 + 4.4 * (1. - fall * fall));
        if i % 2 == 0 {
            let size = (0.05 + 0.15 * rare(i, 94)) * show;
            k.lump(q, q, size, [turn, fall * 5. + turn, turn * 0.7], i, 0., 0.)
        } else {
            let w = 0.025 + 0.06 * dice(i, 95);
            k.gem(q, [w * show, w * 3.2 * show, w * show], [turn, fall * 4., turn], 0.5 * show, i % 3 == 0)
        }
    }
    // The ground gives under its weight before it is there.
    let strain = ease((age + LOCK) / LOCK);
    let w = Wave { age: strain * 0.6, pace: 8., hold: 9., heat: 0.5 * strain, wet: 0., tip: 0.13 };
    k.heave(p, 0.3, r * 0.95, 26, 0.55, w, 3);
    for i in 0..k.many(12, 6) {
        let n = i as f32;
        let f = ((age + HANGS) * 0.8 + noise(n)).fract();
        let q = k.around(p, n * 2.4, r * (0.95 - 0.35 * f), 0.3);
        k.dust(q, 0.9 + f, n + 8., 0.2 + 0.75 * f, mul(SOIL, show))
    }
}
/// It strikes the ground and breaks. Three tolls run out through the earth, each weaker than the last.
pub fn tolled(k: &mut Kit, p: P3, r: f32, a: f32, seed: i32) {
    pulse(k, add(p, [0., 1.2, 0.]), [1., 0.16, 0.07], RED_LAMP, 1.6 * (-a * 8.).exp(), 2.7);
    for (i, power) in [(0, 0.75), (1, 0.4), (2, 0.22)] {
        let own = a - 0.3 * i as f32;
        if own >= 0. {
            k.jolt([p[0], p[2], power * (-own * 7.).exp()]);
            let reach = r * (1. + 0.16 * i as f32);
            k.skirt(p, r * 0.5, reach * 1.35, own, 20 - 4 * i, 2.1 - 0.4 * i as f32, SOIL, seed + i)
        }
    }
    k.strike(p[0], p[2], r * 0.98, 0.8, 1. - ease((a - 1.9) / 1.1));
    k.fault(p, a * 0.7, r * 0.95, BLOOD, seed as f32);
    let w = Wave { age: a, pace: 19., hold: 1.5, heat: 0.9, wet: 0.2, tip: 1.05 };
    k.heave(p, 0.5, r, 58, 0.72, w, seed);
    k.heave(p, r * 0.7, r * 1.25, 22, 0.36, Wave { age: a - 0.3, tip: 0.4, hold: 0.5, heat: 0., ..w }, seed + 3);
    k.hurl(p, r * 0.8, a, 54, 9.5, 0.6, seed, 0.15);
    k.crown(p, 1.9, 1.9, 1.9, a, [0.1, 0.05, 0.45], seed);
    k.crown(p, 2.7, 1.1, 1.6, a - 0.06, [0.1, 0.03, 0.4], seed + 4);
    for i in 0..k.many(44, 18) {
        let id = i + seed * 7;
        let turn = i as f32 * 2.4;
        let v = 2. + 6. * dice(id, 101);
        let lift = 3. + 7. * dice(id, 102);
        let y = 0.4 + lift * a - 9. * a * a;
        if y > 0. {
            let q = add(p, [turn.sin() * (1. + v * a), y, turn.cos() * (1. + v * a)]);
            let dir = [turn.sin() * v, lift - 18. * a, turn.cos() * v];
            k.clot(q, dir, 0.05 + 0.18 * rare(id, 103), 2.)
        }
    }
    for i in 0..k.many(9, 4) {
        let n = i as f32;
        let q = k.around(p, n * 2.4, r * 0.55 * noise(n), 0.7 + 1.5 * a * (0.4 + noise(n + 2.)));
        k.puff(q, 1.9 + 1.6 * a, n + 3., a / (1.3 + 0.6 * noise(n)), mul(ASH, 1.2))
    }
}
