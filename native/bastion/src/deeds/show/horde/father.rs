//! The grieving father: blood thrown, bones driven up through broken earth, life drawn out of the ground to his ruby,
//! and the bell that stops time. The web game's father-rites, father-scars, father-midnight and father-regalia.
use super::{
    super::storm::Figure,
    aura::Mood,
    body::Body,
    kit::*,
    lords::{pulse, seethe},
};
use crate::deeds::{
    horde::{Technique, Verse},
    show::{
        dice,
        ink::place,
        storm::{P3, TAU, add, less, mul, spun, unit},
    },
};
use std::f32::consts::PI;

const BLOOD: Hue = [1., 0.02, 0.045];
const CLOT: Hue = [0.2, 0.006, 0.01];
const SOUL: Hue = [0.5, 0.24, 1.];
const GOLD: Hue = [1., 0.53, 0.1];
const PALE: Hue = [1., 0.83, 0.62];
const SHADE: Hue = [0.12, 0.085, 0.19];
const ASH: Hue = [0.15, 0.14, 0.155];
const RED_LAMP: Hue = [0.85, 0.015, 0.02];
/// Red and violet heat in the seams of thrown rock.
const SEAM: Hue = [3.4, 0.11, 0.09];
const COLD: Hue = [1.1, 0.3, 3.1];
/// The bell gathers, holds time and lets go of it, seconds from the toll.
const GATHER: f32 = 1.62;
const LOCK: f32 = 0.7;

fn rare(i: i32, k: i32) -> f32 {
    dice(i, k).powf(2.5)
}
/// Out of the ground with a jolt, a little too far, and back.
fn heave(u: f32) -> f32 {
    let u = sat(u);
    u * (1. + 1.4 * (1. - u) * u.sqrt())
}
fn ribs(act: &Technique) -> f32 {
    act.events.last().map_or(1., |e| e.r)
}
pub fn cast(b: &Body, k: &mut Kit) {
    let Some(e) = b.act.events.last() else { return };
    let age = b.s - e.time;
    if age >= 0. {
        return;
    }
    let (u, n) = (sat(b.s / e.time), b.act.clip);
    let soul = n == 2;
    for (i, name) in ["HandR", "HandL"].into_iter().enumerate() {
        clot(k, b.anchor(name), u, soul, n == 3, i as i32)
    }
    let to = b.floor(b.local(b.reach, 0., 0.));
    match n {
        0 if u > 0.68 => {
            for (name, side) in [("HandR", -1.), ("HandL", 1.)] {
                jet(k, b.anchor(name), add(to, [0., 1., 0.]), (u - 0.68) / 0.32, side)
            }
        }
        1 => {
            let r = ribs(b.act);
            for i in 0..4 {
                let q = b.floor(b.local(b.reach * (i as f32 + 0.6) / 4., 0., 0.));
                seethe(k, q, u * 0.8, r, 11. + i as f32, BLOOD)
            }
            road(k, to, b.forward, b.reach, r, age)
        }
        2 => harvest(k, to, e.r, u, b.anchor("Ruby")),
        3 => {
            seethe(k, to, sat(1. + age / GATHER), e.r, 37., BLOOD);
            midnight(k, to, b.forward, e.r, age)
        }
        _ => {}
    }
}
/// What a lament leaves where it came down, `age` seconds after.
pub fn verse(k: &mut Kit, v: &Verse, act: &Technique, age: f32) {
    let p = [v.p.0, k.floor(v.p.0, v.p.1) + 0.05, v.p.1];
    let r = ribs(act);
    let seed = ((v.p.0 * 7. + v.p.1 * 13.).round().abs() as i32) % 89;
    let way = [v.yaw.sin(), 0., v.yaw.cos()];
    match v.n {
        0 => bleed(k, p, age, seed),
        1 => road(k, p, way, v.reach, r, age),
        2 => withered(k, p, r, age, seed),
        _ => {
            midnight(k, p, way, r, age);
            tolled(k, p, r, age, seed)
        }
    }
}
/// Blood, or breath of the dead, drawn together at a hand while he winds up.
fn clot(k: &mut Kit, hand: P3, u: f32, soul: bool, big: bool, own: i32) {
    let show = sat(u * 3.) * sat((1. - u) * 9.);
    if show <= 0. {
        return;
    }
    let hue = if soul { SOUL } else { BLOOD };
    k.halo(hand, if big { 0.9 } else { 0.6 }, hue, (0.25 + 0.5 * u) * show);
    for i in 0..k.many(if big { 11 } else { 7 }, 4) {
        let n = i + own * 17;
        let run = (u * (1.6 + dice(n, 1)) + dice(n, 2)).fract();
        let r = (1. - run) * (0.85 + dice(n, 3)) * if big { 1.35 } else { 1. } + 0.05;
        let a = n as f32 * 2.4 + run * 4.5;
        let lift = (dice(n, 4) - 0.6) * 2.6 * (1. - run);
        let dir = unit([-a.sin() - a.cos() * 0.6, -lift, a.cos() - a.sin() * 0.6]);
        let p = add(hand, [a.cos() * r, lift, a.sin() * r]);
        let size = (0.05 + 0.1 * rare(n, 5)) * show * (run * 5.).min(1.);
        if soul {
            k.streak(p, dir, 0.7, 0.12, 1. - show * (run * PI).sin(), ink(SOUL, 1.1), n as f32)
        } else {
            k.fling(p, dir, size, 3., CLOT)
        }
    }
}
/// Blood leaves a hand and bows to its mark.
fn jet(k: &mut Kit, from: P3, to: P3, t: f32, side: f32) {
    let d = less(to, from);
    let far = d[0].hypot(d[2]).max(0.1);
    let across = [d[2] / far, 0., -d[0] / far];
    let path = |u: f32| {
        let arch = (PI * u).sin();
        add(add(from, mul(d, u)), add(mul(across, arch * 0.75 * side), [0., arch * 0.85, 0.]))
    };
    for i in 0..k.many(40, 16) {
        let u = t * 1.12 - i as f32 / 40. * 0.4 - 0.05 * dice(i, 11);
        if u <= 0. || u >= 1. {
            continue;
        }
        let p = add(path(u), [0., (dice(i, 13) - 0.5) * 0.3, 0.]);
        let p = add(p, mul(across, (dice(i, 12) - 0.5) * 0.36));
        let dir = unit(less(path((u + 0.02).min(1.)), path((u - 0.02).max(0.))));
        let size = (0.1 * (1. - i as f32 / 44.) + 0.03) * (0.45 + 0.9 * rare(i, 14));
        k.fling(p, dir, size, 4.5, CLOT);
        if i % 4 == 0 {
            k.vapour(p, 0.7, i as f32, 0.35 + i as f32 * 0.014, [0.26, 0.03, 0.03])
        }
    }
    let head = sat(t * 1.12);
    k.curve(&path, (head - 0.34).max(0.), head, 14, 0.13, ink(BLOOD, 1.25), 0., 0.95)
}
fn bleed(k: &mut Kit, p: P3, a: f32, seed: i32) {
    let mid = add(p, [0., 1., 0.]);
    k.halo(mid, 1.2, BLOOD, 1.1 * (-a * 11.).exp());
    k.spray(mid, a / 0.7, [0., 0.3, 0.], 3.4, BLOOD, seed, Spray::Blood, 48);
    k.spill(p, 1.15, seed as f32, a, 1. - ease((a - 1.9) / 1.), GORE, 7);
    k.strike(p[0], p[2], 0.8, 0.35, 1. - ease((a - 1.2) / 1.2));
    for i in 0..k.many(6, 3) {
        let i = i as f32;
        let q = k.around(p, i * 2.4, 0.5 * noise(i), 0.5 + a);
        k.vapour(q, 1.1 + a, i + seed as f32, a / (0.9 + 0.4 * noise(i)), [0.22, 0.035, 0.03])
    }
}
/// A slab levered up out of the ground, leaning away from the blow.
#[allow(clippy::too_many_arguments)]
fn slab(k: &mut Kit, p: P3, turn: f32, long: f32, tall: f32, up: f32, lean: f32, heat: f32, seed: i32) {
    if up <= 0.01 {
        return;
    }
    let size = [long * 0.62, tall * up, long * 0.36];
    let q = [p[0], k.floor(p[0], p[2]) + tall * up * 0.22, p[2]];
    k.put(Stone::Basalt, q, size, turn, lean * up * 0.7, 0.3 * (dice(seed, 9) - 0.5), heat)
}
/// Bones break out along the strip that ends at `p`, each in its own broken earth.
fn road(k: &mut Kit, p: P3, way: P3, long: f32, half: f32, age: f32) {
    let side = beside(way);
    let yaw = way[0].atan2(way[2]);
    let n = ((long * 3.).ceil() as i32).clamp(7, if k.solo { 34 } else { 18 });
    k.seam = SEAM;
    for i in 0..n {
        let u = (i as f32 + 0.2 + 0.7 * dice(i, 31)) / n as f32;
        let t = age + (1. - u) * 0.55 - 0.06 * dice(i, 32);
        if t <= -0.02 {
            continue;
        }
        let off = if i & 1 == 1 { 1. } else { -1. } * (0.12 + 0.78 * dice(i, 33));
        let q = add(p, add(mul(way, (u - 1.) * long), mul(side, off * half)));
        fang(k, [q[0], k.floor(q[0], q[2]), q[2]], yaw, off, u, t, i)
    }
    if age >= 0. {
        for i in 0..5 {
            let q = add(p, mul(way, -long * i as f32 / 4.));
            k.strike(q[0], q[2], half * 0.85, 0.5, 1. - ease((age - 1.6) / 1.2))
        }
        pulse(k, add(p, [0., 0.8, 0.]), BLOOD, RED_LAMP, (-age * 8.).exp(), half * 1.4)
    }
    k.seam = [0.; 3]
}
fn fang(k: &mut Kit, p: P3, yaw: f32, off: f32, u: f32, t: f32, i: i32) {
    let size = rare(i, 41);
    let tall = (1. + 2.3 * size + 0.5 * u) * (1. - 0.25 * off.abs());
    let sink = ease((t - 1.5 - 0.5 * dice(i, 42)) / 1.);
    let up = heave(t / (0.13 + 0.06 * size)) * (1. - sink);
    let turn = yaw + if off > 0. { PI } else { 0. } + (dice(i, 43) - 0.5) * 1.7;
    let lean = (0.1 + 0.4 * dice(i, 44)) * if off > 0. { -1. } else { 1. };
    let tilt = (dice(i, 45) - 0.35) * 0.6;
    let r = 0.24 + 0.24 * size + 0.05 * u;
    k.bone(add(p, [0., -0.25, 0.]), [r, tall * up, r], [turn, tilt, lean], 0.2 + 0.5 * dice(i, 46));
    if size > 0.3 {
        // Smaller ribs break out beside the great ones.
        let q = k.around(p, i as f32 * 2.4, 0.36, -0.2);
        k.bone(q, [0.17, tall * 0.5 * up, 0.17], [turn + 1.1, -tilt, lean * 1.5], 0.6)
    }
    for j in 0..2 {
        let a = i as f32 * 2.4 + j as f32 * 2.9;
        let big = 0.24 + 0.42 * dice(i * 2 + j, 47);
        let q = k.around(p, a, 0.36, 0.);
        slab(k, q, a, big, big * 0.8, up, 0.75, 0.6 * (-t).exp(), i * 2 + j)
    }
    if i % 3 == 0 {
        k.spray(add(p, [0., 0.3, 0.]), t / 0.62, [0., 1., 0.], 2.2, BLOOD, i, Spray::Blood, 11);
        for j in 0..3 {
            k.toss(Stone::Clod, p, j, i, t, 1.5, 1.1, 0.24, 0.4)
        }
    }
    if i % 2 == 0 && t > 0. {
        let high = (1. + 1.1 * dice(i, 48)) * (1. - (-t * 6.).exp());
        k.dust(add(p, [0., 0.3 + high * 0.4, 0.]), high + t * 0.7, i as f32, t / 1.1, EARTH)
    }
}
/// A soul wrung out of the ground, streaming towards `to`.
fn wring(k: &mut Kit, from: P3, to: P3, t: f32, wide: f32, seed: i32) {
    if t <= 0. || t >= 1.45 {
        return;
    }
    let s = seed as f32;
    let d = less(to, from);
    let path = |u: f32| {
        let sway = (PI * u).sin() * 0.55;
        let q = add(from, mul(d, u * u * (1.6 - 0.6 * u)));
        let turn = s * 2.4 + u * 5.;
        add(q, [turn.cos() * sway, (PI * u).sin() * 0.9 * (0.4 + noise(s)), turn.sin() * sway])
    };
    let (head, tail) = (t.min(1.), (t - 0.42).max(0.));
    k.curve(&path, tail, head, 14, 0.15 * wide, ink(SOUL, 0.95), 0.1, 0.9);
    k.curve(&path, tail, head, 14, 0.36 * wide, ink(SOUL, 0.2), 0.2, 0.8);
    if t < 1. {
        k.spark(path(head), 0.42 * wide, 0.55, SOUL, 1.2);
        k.vapour(path(t * 0.6), 1.3 * wide, s * 1.9, 0.1 + t * 0.85, SHADE)
    }
}
fn harvest(k: &mut Kit, p: P3, r: f32, u: f32, ruby: P3) {
    seethe(k, p, u, r, 23., SOUL);
    for i in 0..k.many(11, 6) {
        let out = r * (0.06 + 0.9 * dice(i, 51)).sqrt();
        let q = k.around(p, i as f32 * 2.4, out, 0.);
        wring(k, q, ruby, u * 1.75 - 0.12 - 0.72 * dice(i, 52), 0.8 + 0.5 * dice(i, 53), i)
    }
    pulse(k, ruby, BLOOD, RED_LAMP, ease((u - 0.45) / 0.5) * 0.8, 0.9)
}
fn withered(k: &mut Kit, p: P3, r: f32, a: f32, seed: i32) {
    let s = seed as f32;
    pulse(k, add(p, [0., 0.9, 0.]), SOUL, [0.12, 0.05, 0.6], 1.3 * (-a * 8.).exp(), 1.7);
    k.strike(p[0], p[2], r * 0.9, 0.42, 1. - ease((a - 1.6) / 1.2));
    k.fault(p, a, r * 0.8, SOUL, s);
    k.seam = COLD;
    for i in 0..k.many(13, 7) {
        let turn = i as f32 * 2.4 + s;
        let out = r * (0.25 + 0.65 * dice(i + seed, 61));
        let q = k.around(p, turn, out, 0.);
        let size = rare(i + seed, 62);
        let up = heave((a - 0.04 * out) / 0.2) * (1. - ease((a - 1.6) / 1.));
        slab(k, q, turn, 0.25 + 0.6 * size, 0.2 + 0.4 * size, up, 0.5, 0.8 * (-a * 1.3).exp(), i + seed);
        if i < 5 {
            // The last breath rises.
            let top = add(mix(q, p, 0.3), [0., 2.8, 0.]);
            wring(k, q, top, a * 0.6 - 0.3 * dice(i, 63), 0.9, i)
        }
    }
    k.seam = [0.; 3];
    k.billow(p, a, r * 0.8, ASH)
}
fn tolled(k: &mut Kit, p: P3, r: f32, a: f32, seed: i32) {
    pulse(k, add(p, [0., 1., 0.]), [1., 0.13, 0.08], RED_LAMP, 1.9 * (-a * 7.).exp(), 2.6);
    k.jolt([p[0], p[2], 0.5 * (-a * 6.).exp()]);
    k.strike(p[0], p[2], r * 0.95 * (a / 0.15).min(1.), 0.7, 1. - ease((a - 1.8) / 1.));
    k.fault(p, a, r * 0.9, BLOOD, seed as f32);
    let sunk = ease((a - 1.8) / 1.);
    k.seam = SEAM;
    for i in 0..k.many(58, 26) {
        let id = i + seed * 67;
        let turn = i as f32 * 2.39996 + dice(id, 71) * 0.7;
        let out = r * (0.16 + 0.84 * ((i as f32 + dice(id, 72)) / 58.).sqrt()).min(0.94);
        let own = a - out / r * 0.15 - 0.04 * dice(id, 73);
        let size = rare(id, 74);
        let up = heave(own / 0.17) * (1. - sunk);
        let heat = 0.95 * (-own.max(0.) * 1.2).exp();
        let q = k.around(p, turn, out, 0.);
        slab(k, q, turn, 0.24 + 1.2 * size, 0.28 + 1.25 * size, up, 0.35 + 0.7 * dice(id, 75), heat, id)
    }
    k.seam = [0.; 3];
    k.debris(p, r * 0.9, a, seed, 0.3, true);
    k.spray(add(p, [0., 0.3, 0.]), a / 1.1, [0., 1., 0.], 5.4, BLOOD, seed, Spray::Blood, 60);
    k.billow(p, a, r * 0.85, ASH)
}
/// The dial comes down over the mark, its hands run backwards, time stops, and the field breaks on the toll.
fn midnight(k: &mut Kit, p: P3, way: P3, r: f32, age: f32) {
    if !(-GATHER..=0.93).contains(&age) {
        return;
    }
    let turn = sat((-age - LOCK) / (GATHER - LOCK)).powf(1.61);
    let show = sat((age + GATHER) * 1.33);
    let split = sat(age.max(0.) / 0.28);
    let drain = sat((age + LOCK + 0.33) / 0.33) * sat(1. - age / 0.44);
    let snap = if age < 0. { 0. } else { sat(1. - age / 0.24).powi(2) };
    k.vision(Vision::Still, [p[0], p[1], p[2], r, age + LOCK, drain, snap, 0.]);
    let dial = show * (1. - split) * (1. - split);
    if dial > 0.002 {
        let size = 2.96 * (0.34 + 0.66 * show) * (1. + split * 0.68);
        k.dial(add(p, [0., 2.54 + 2.68 * show, 0.]), size, None, 0.84 * dial, 0.001 + turn * 10.7)
    }
    glass(k, p, r, turn * 3.65, age, show);
    let yaw = way[0].atan2(way[2]);
    escapement(k, p, r, yaw, turn, age, show);
    ticks(k, p, r, yaw + turn * 1.87, age, show);
    incisions(k, p, r, age);
    let heat = sat(1. - age / 0.41);
    for j in 0..if age >= 0. && heat > 0. { 6 } else { 0 } {
        let a = j as f32 * 2.41;
        let to = k.around(p, a, r, 0.);
        let c = if j % 2 == 1 { BLOOD } else { GOLD };
        fork(k, add(p, [0., 5.98, 0.]), to, j as f32, 0.11, ink(c, 2.2 * heat))
    }
}
/// Every chip has an orbit of its own. When time stops they hang, and on the toll they fly.
fn glass(k: &mut Kit, p: P3, reach: f32, turn: f32, age: f32, show: f32) {
    let free = sat(age / 0.91);
    let gone = 1. - (1. - free).powi(3);
    for i in 0..k.many(50, 24) {
        let n = i as f32;
        let (f, h) = ((n * 0.713).fract(), (n * 0.389).fract());
        let a = n * 2.39996 + turn * (0.43 + 0.54 * f) + 0.38 * gone;
        let r = (0.44 + 0.53 * f) * reach * (0.76 + 0.24 * show + 0.9 * gone);
        let y = (0.28 + 5.87 * h) * show * (1. - free * free) + 10. * free * (1. - free);
        let q = [p[0] + a.sin() * r, p[1] + y, p[2] + a.cos() * r];
        let spin = turn * 0.72 + gone * 5.26;
        let w = (0.024 + 0.089 * f) * show * (1. - free);
        let size = [w, (0.12 + 0.58 * h) * 0.5 * show * (1. - free), w];
        k.gem(q, size, [a, spin + f * 4.1, spin + f * 7.], show, i % 4 == 0);
        if i % 5 == 0 {
            k.spark(q, w * 5., 0.7 * show, PALE, 1.)
        }
    }
}
/// Torn strips of the clockwork climb the dome, hang still and burst.
fn escapement(k: &mut Kit, p: P3, reach: f32, yaw: f32, turn: f32, age: f32, show: f32) {
    let flight = sat(age / 0.54);
    if flight >= 1. {
        return;
    }
    let burst = 1. - (1. - flight).powi(3);
    let fade = show * (1. - flight) * (1. - flight);
    let glint = sat(1. - (age + LOCK).abs() * 7.);
    let spin = yaw + turn * 1.87 - burst * 0.53;
    for j in 0..12 {
        let n = j as f32;
        let a = spin + n * PI / 6.;
        let phase = n * 2.39996;
        let long = 0.36 + 0.28 * phase.sin().powi(2);
        let lift = (0.61 + 0.53 * phase.cos()) * (0.3 + show * 0.7);
        let path = |u: f32| {
            let t = a - u * long;
            let arc = lift * (1. - 0.88 * u);
            let r = reach * (arc.cos() + 0.83 * burst) * (0.79 + 0.21 * show);
            let y = 0.1 + reach * arc.sin() + burst * (lift + 0.42);
            add(p, [t.sin() * r, y, t.cos() * r])
        };
        let wide = 2.4 * (0.017 + 0.032 * (j % 3) as f32 + glint * 0.03);
        let c = if j % 4 > 0 { ink(GOLD, 1.9) } else { ink(PALE, 1.7) };
        reversed(k, &path, wide, ink(c, fade));
        k.spark(path(0.), 0.16 + 0.2 * glint, fade, GOLD, 1.)
    }
}
/// A trail that is widest where `path` begins.
fn reversed(k: &mut Kit, path: &dyn Fn(f32) -> P3, wide: f32, c: Hue) {
    k.curve(&|f| path(1. - f), 0., 1., 12, wide, c, 0., 0.9)
}
/// Sixty marks of a dial on the ground.
fn ticks(k: &mut Kit, p: P3, reach: f32, yaw: f32, age: f32, show: f32) {
    let split = sat(age * 4.);
    let fade = show * (1. - split);
    for j in 0..if fade > 0.01 { 60 } else { 0 } {
        let a = yaw + j as f32 * PI / 30.;
        let big = j % 5 == 0;
        let r = reach * (0.985 + 0.36 * split);
        let long = if big { 0.43 } else { 0.144 } * fade;
        let from = k.around(p, a, r, 0.136 + split);
        let to = add(k.around(p, a, r - long, 0.136 + split), [0., long * 0.27, 0.]);
        k.ribbon(from, to, if big { 0.11 } else { 0.055 } * fade, ink(GOLD, 1.7 * fade), 0., 0.35)
    }
}
/// Straight cuts through the held air, one after another.
fn incisions(k: &mut Kit, p: P3, reach: f32, age: f32) {
    for j in 0..9 {
        let n = j as f32;
        let q = sat((age + 0.31 - n * 0.033) * 18.);
        let fade = sat((0.5 - age - 0.01 * n) / 0.44);
        if q <= 0. || fade <= 0. {
            continue;
        }
        let (s, c) = (n * 2.41).sin_cos();
        let d = reach * (0.67 + (j % 4) as f32 * 0.11) * (1. + age.max(0.) * 3.6);
        let core = if age >= 0. { sat(1. - age * 3.4) } else { 0. };
        let wide = 2. * (0.031 + core * 0.117) * fade;
        let h = 0.71 + 0.52 * (j % 5) as f32;
        let path = |t: f32| {
            let v = d * (2. * q * t - 1.);
            add(p, [c * v, h + (n * 4.4).sin() * 0.82 * v, s * v])
        };
        let hue = if j % 3 > 0 { ink(BLOOD, 2.6 * fade) } else { ink(PALE, 2. * fade) };
        k.curve(&path, 0.5, 1., 6, wide, hue, 0., 0.);
        reversed(k, &|t| path(t * 0.5), wide, hue)
    }
}
fn fork(k: &mut Kit, from: P3, to: P3, seed: f32, wide: f32, c: Hue) {
    let d = less(to, from);
    let across = unit(beside(d));
    let long = far(from, to);
    let f = seed * 38.5;
    let path = |t: f32| {
        let n = t * 28.;
        let w = (t * PI).sin() * long;
        let side = 0.026 * (n * 19.8 + f).sin() + 0.057 * (n * 0.44 + f).sin() + 0.016 * (n * 4.07 + f).cos();
        let h = 0.014 * (n * 3.35 + f).sin() + 0.051 * (n * 0.32).sin();
        add(add(from, mul(d, t)), add(mul(across, w * side), [0., w * h, 0.]))
    };
    k.curve(&path, 0., 1., 28, wide, c, 0., 0.2)
}
/// The clock he carries between his wings, its weights, and sand that runs upwards.
pub fn regalia(k: &mut Kit, fig: &Figure, h: f32, m: &Mood, alive: f32) {
    let (Some(right), Some(left)) = (fig.on("WingR"), fig.on("WingL")) else { return };
    let scale = h / 6.4 * 3.12;
    let yaw = (right[2] - left[2]).atan2(left[0] - right[0]);
    let (sn, cs) = yaw.sin_cos();
    let back = scale * 0.32;
    let mid = mix(right, left, 0.5);
    let p = add(mid, [-sn * back, scale * 0.47, -cs * back]);
    let r = 0.74 * scale;
    let gain = [0.23, 0.5, 0.23, 1.][m.clip.saturating_sub(2).min(3)];
    let power = if m.clip == 0 || m.clip == 1 || m.clip == 4 { 0. } else { sat(m.t * 3.2) * sat((0.85 - m.t) * 2.94) };
    let power = power * gain;
    k.hours(p, r, yaw, (0.59 + power * 0.34) * alive);
    k.dial(p, r, Some(yaw), (0.62 + power * 0.34) * alive, -0.01 - k.time * 0.31);
    let across = [cs, 0., -sn];
    for j in -1..=1 {
        let long = if j == 0 { 1.04 } else { 0.57f32 };
        let swing = (k.time * 3.57 / long.sqrt() + j as f32 * 0.17).sin() * (0.105 + 0.077 * power);
        let top = add(add(p, mul(across, j as f32 * r * 0.53)), [0., -r * if j == 0 { 0.738 } else { 0.51 }, 0.]);
        let end = add(top, add(mul(across, r * long * swing.sin()), [0., -r * long * swing.cos(), 0.]));
        let w = r * if j == 0 { 0.093 } else { 0.058 } * alive;
        k.ribbon(top, end, 0.028, ink(GOLD, 0.8 * alive), 0.1, 0.2);
        k.gem(end, [w, w * 2.4, w], [yaw, 0., swing], (0.69 + power * 0.2) * alive, false);
        k.gem(end, [w * 1.12, w * 1.49, w * 1.12], [yaw + 0.785, 0., swing], (0.63 + power * 0.49) * alive, true)
    }
    for i in 0..k.many(24, 9) {
        let n = i as f32;
        let u = (n * 0.618 + k.time * (0.32 + 0.024 * (i % 5) as f32)).fract();
        let a = n * 2.4 + u * 2.1;
        let out = if i % 2 == 1 { 1. } else { -1. } * (0.63 + 0.17 * a.cos() + 0.16 * (1. - u)) * r;
        let deep = a.sin() * 0.22 * r;
        let q = add(p, [cs * out + sn * deep, -r * (2.49 - 2.31 * u), cs * deep - sn * out]);
        let w = 0.021 * r * (u * PI).sin() * (0.79 + 0.56 * power) * alive;
        let c = if i % 3 > 0 { ink(GOLD, 1.2) } else { ink(BLOOD, 1.6) };
        k.ribbon(q, add(q, [0., -6.3 * w, 0.]), 2. * w, c, 0.1, 0.95)
    }
    if let Some(ruby) = fig.on("Ruby") {
        let beat = 0.5 + 0.12 * (k.time * 4.6).sin() + power;
        k.spark(ruby, 0.34, 0.3 * beat * alive, BLOOD, 1.);
        if k.alone {
            k.light(add(ruby, mul([sn, 0., cs], 0.5)), RED_LAMP, 1.1 * beat * alive, h * 0.4)
        }
    }
}
impl Kit {
    /// A bone rooted at `p`; `gore` is how far up the blood reaches.
    fn bone(&mut self, p: P3, size: P3, turned: P3, gore: f32) {
        if size[1] > 0.02 {
            let [x, y, z] = spun(size, turned[0], turned[1], turned[2]);
            let seed = (p[0].abs() * 3.7 + p[2].abs() * 1.9) % 17.;
            self.stones[Stone::Bone as usize].push(place(p, x, y, z, [gore, seed, 0., 0.]))
        }
    }
    fn gem(&mut self, p: P3, size: P3, turned: P3, lit: f32, red: bool) {
        if size[0] > 0.001 && lit > 0.01 {
            let [x, y, z] = spun(size, turned[0], turned[1], turned[2]);
            let own = [lit, f32::from(red), 0., 0.];
            self.visions[Vision::Gem as usize].push(place(p, x, y, z, own))
        }
    }
    fn hours(&mut self, p: P3, r: f32, yaw: f32, lit: f32) {
        if lit > 0.05 {
            let [x, y, z] = spun([r; 3], yaw, 0., 0.);
            self.visions[Vision::Hours as usize].push(place(p, x, y, z, [lit, 0., 0., 0.]))
        }
    }
    /// The open face of the clock, `r` metres about. Without a bearing it turns to the eye. `hands` below 0 is the one
    /// he wears, whose middle stays open.
    fn dial(&mut self, p: P3, r: f32, yaw: Option<f32>, lit: f32, hands: f32) {
        self.vision(Vision::Dial, [p[0], p[1], p[2], r, yaw.unwrap_or(TAU * 4.), lit, hands, 0.])
    }
}
