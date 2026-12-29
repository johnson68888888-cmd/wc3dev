//! Blood and souls of the laments and the first attack from the ruby.
mod ribs;
pub(super) use ribs::corridor;
mod harvest;
pub(super) use harvest::{harvest, harvested};
mod knell;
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
pub(super) use knell::{tolled, tolling, vault};
use std::f32::consts::PI;

const SOIL: Hue = [0.19, 0.155, 0.115];
const ASH: Hue = [0.13, 0.125, 0.14];
const MIST: Hue = [0.17, 0.018, 0.02];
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
    fn crown(&mut self, p: P3, [r, high, out]: P3, age: f32, [rise, hang, fall]: P3, seed: i32) {
        if age > 0. && age < rise + hang + fall {
            let mut row = [0.; 16];
            row[..12].copy_from_slice(&[p[0], p[2], seed as f32, r, r, high, out, age, rise, hang, fall, seed as f32]);
            row[13] = 0.36;
            self.visions[Vision::Crown as usize].push(row)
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
            k.curve(&path, [(head - 0.5).max(0.), head], 14, 0.12, ink(BLOOD, 0.45), [0., 0.95])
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
    k.crown(p, [0.42, 1.9, 1.15], a, [0.1, 0.06, 0.42], seed);
    k.crown(p, [0.8, 0.9, 0.9], a - 0.05, [0.09, 0.03, 0.34], seed + 5);
    k.spill(p, 1.3, seed as f32, [a, 1. - ease((a - 1.7) / 1.1)], mul(GORE, 0.4), 8);
    k.heave(p, [0.35, 1.5], 9, 0.34, Wave { age: a, pace: 13., hold: 0.9, heat: 0., wet: 0.7, tip: 0.55 }, seed);
    k.hurl(p, 0.5, a, Chunks { count: 12, power: 4.2, size: 0.2, seed, wet: 0.7 });
    blood(k, p, a, seed, Burst::Ruby);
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
        k.curve(&path, [(u - 0.16).max(0.), u], 6, 0.05, ink(BLOOD, 0.6), [0., 0.95])
    }
}
#[derive(Clone, Copy)]
enum Burst {
    Ruby,
    Bell,
}
fn blood(k: &mut Kit, p: P3, a: f32, seed: i32, burst: Burst) {
    let count = match burst {
        Burst::Ruby => k.many(34, 16),
        Burst::Bell => k.many(44, 18),
    };
    for i in 0..count {
        let (id, turn, v, lift, y) = match burst {
            Burst::Ruby => {
                let id = i + seed * 43;
                let turn = i as f32 * 2.4 + dice(id, 1);
                let v = 1.2 + 4.2 * dice(id, 2);
                let lift = 1.5 + 5. * dice(id, 3);
                let y = 0.7 + lift * a - 8. * a * a;
                (id, turn, v, lift, y)
            }
            Burst::Bell => {
                let id = i + seed * 7;
                let turn = i as f32 * 2.4;
                let v = 2. + 6. * dice(id, 101);
                let lift = 3. + 7. * dice(id, 102);
                let y = 0.4 + lift * a - 9. * a * a;
                (id, turn, v, lift, y)
            }
        };
        if y > 0. {
            let q = match burst {
                Burst::Ruby => add(p, [turn.sin() * v * a, y, turn.cos() * v * a]),
                Burst::Bell => add(p, [turn.sin() * (1. + v * a), y, turn.cos() * (1. + v * a)]),
            };
            let fall = match burst {
                Burst::Ruby => 16.,
                Burst::Bell => 18.,
            };
            let dir = [turn.sin() * v, lift - fall * a, turn.cos() * v];
            match burst {
                Burst::Ruby => k.clot(q, dir, 0.05 + 0.2 * rare(id, 4), 1.9),
                Burst::Bell => k.clot(q, dir, 0.05 + 0.18 * rare(id, 103), 2.),
            }
        }
    }
}
