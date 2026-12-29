//! The plague king gathers strength, bellows and charges.
mod nova;
mod rot;
pub(super) use rot::idle;
mod scars;
use super::{super::storm::Figure, aura::Mood, body::Body, kit::*};
use crate::deeds::{
    horde::{Verse, Wound},
    show::{
        dice,
        storm::{P3, TAU, add, cross, less, mul, unit},
    },
};
use nova::fork;
pub(super) use scars::scar;
use scars::wrung;
use std::f32::consts::PI;

/// Light of the rot, of the soul it tears out, and the lamps they throw.
const ROT: Hue = [0.34, 1., 0.05];
const PALE: Hue = [0.72, 1., 0.42];
const LAMP: Hue = [0.32, 0.9, 0.06];
/// Light in the seams of the rock he breaks.
const SEAM: Hue = [0.2, 0.95, 0.05];
/// Death has another light than rot: the violet of the eye that drinks the field.
const DOOM: Hue = [0.42, 0.15, 1.5];
const DOOM_PALE: Hue = [0.72, 0.5, 1.6];
const DOOM_LAMP: Hue = [0.45, 0.2, 1.];
const DOOM_SEAM: Hue = [0.3, 0.09, 1.2];
const DOOM_VEIN: Hue = [0.2, 0.09, 1.15];
const ASH: Hue = [0.15, 0.145, 0.16];
/// How high the eye hangs when he bursts, and how wide it is.
const EYE: (f32, f32) = (6.5, 3.35);
const FUME: Hue = [0.135, 0.17, 0.05];
/// Cracks cool through their red share, so theirs is small.
const VEIN: Hue = [0.12, 1., 0.04];
/// Hardest blow that heaves the soil without drawing blood out of it.
const DRY: f32 = 0.41;
const SOIL: Hue = [0.17, 0.145, 0.095];
/// Seconds the broken ground stands before it sinks.
const STANDS: f32 = 1.75;

/// A bank of reek with a body, lit from above.
fn gas(k: &mut Kit, p: P3, size: f32, seed: f32, u: f32, thick: f32) {
    k.dust(p, size, seed, u, mul(FUME, thick));
    k.vapour(p, size * 1.25, seed + 0.4, u, mul(FUME, 1.7))
}
/// Out of the ground with a jolt, a little too far, and back.
fn heave(u: f32) -> f32 {
    let u = sat(u);
    u * (1. + 1.4 * (1. - u) * u.sqrt())
}
fn sunk(age: f32) -> f32 {
    ease((age - STANDS) / 1.05)
}
/// A slab of bedrock that leans away from the blow, `up` of the way out of the ground.
fn slab(k: &mut Kit, p: P3, turn: f32, size: [f32; 2], rise: [f32; 2], heat: f32, seed: i32) {
    plate(k, p, turn, size, rise, mul(SEAM, heat), seed)
}
fn plate(k: &mut Kit, p: P3, turn: f32, [wide, high]: [f32; 2], [up, lean]: [f32; 2], seam: Hue, seed: i32) {
    if up <= 0.01 {
        return;
    }
    let y = k.floor(p[0], p[2]) - high * 0.6 + high * 0.86 * up;
    let size = [wide * (1. + 0.7 * dice(seed, 91)), high * 0.9, wide * (0.6 + 0.4 * dice(seed, 92))];
    let roll = (dice(seed, 93) - 0.5) * 0.7;
    // Cold rock still tells the shader that it is lit from within, or it would change its shade as it cools.
    k.seam = seam.map(|v| v.max(0.006));
    let glow = seam.into_iter().fold(0., f32::max).min(1.);
    k.put(Stone::Basalt, [p[0], y, p[2]], size, [turn, lean * up, roll], glow);
    k.seam = [0.; 3]
}
/// Bile bursts upright out of a crack: a torn sheet, thrown drops and the reek that stays over it.
fn gush(k: &mut Kit, p: P3, age: f32, high: f32, seed: i32) {
    let u = age / (0.5 + 0.35 * dice(seed, 21));
    if !(0. ..1.).contains(&u) {
        return;
    }
    let turn = dice(seed, 22) * TAU;
    let lean = [turn.sin() * 0.32, 0., turn.cos() * 0.32];
    let top = high * (1. - (1. - u).powi(2));
    let path = |f: f32| add(p, [lean[0] * top * f, top * f - high * 0.7 * u * u * f, lean[2] * top * f]);
    k.plume(Sheet::Wave, paint(seed as f32, 0.2 + 0.8 * u, ink(BILE, 1.6)), 7, &path, &|f| high * (0.13 + 0.2 * f));
    k.plume(Sheet::Tongue, paint(seed as f32 + 5., u, ink(ROT, 0.42 * (1. - u))), 6, &path, &|f| {
        high * (0.2 - 0.1 * f)
    });
    for i in 0..k.many(7, 3) {
        let n = i + seed * 9;
        let a = turn + (dice(n, 23) - 0.5) * 3.;
        let v = 0.5 + 0.7 * dice(n, 24);
        let q = add(p, [a.sin() * u * high * 0.5 * v, high * (2.9 * u * v - 3. * u * u), a.cos() * u * high * 0.5 * v]);
        let dir = unit([a.sin() * 0.5, 2.9 * v - 6. * u, a.cos() * 0.5]);
        k.fling(q, dir, high * (0.02 + 0.045 * rare(n, 25)) * (1. - u * 0.6), 2.4, [0.3, 0.44, 0.03])
    }
}
/// Heavy reek that rolls out of the wound for as long as it is open.
fn reek(k: &mut Kit, p: P3, r: f32, age: f32, n: i32, seed: i32) {
    for i in 0..k.many(n, n / 2) {
        let id = i + seed * 31;
        let life = 1.3 + 0.8 * dice(id, 31);
        let u = (age - 0.5 * dice(id, 32)) / life;
        if !(0. ..1.).contains(&u) {
            continue;
        }
        let out = r * dice(id, 33).sqrt() * (0.8 + 0.35 * u);
        let q = k.around(p, dice(id, 34) * TAU, out, 0.3 + 1.5 * u * (0.5 + dice(id, 35)));
        gas(k, q, r * (0.22 + 0.26 * u), i as f32 + seed as f32, 0.12 + 0.88 * u, 1.)
    }
}
/// Both fists go up and drink the rot out of the ground before they fall.
pub fn windup(b: &Body, k: &mut Kit) {
    let Some(e) = b.act.events.first() else { return };
    let age = b.s - e.time;
    let hands = [b.anchor("HandR"), b.anchor("HandL")];
    if age < 0. {
        let u = sat(b.s / e.time);
        drink(k, &hands, b.root, u, 3.4);
        let to = b.floor(b.local(e.x, 0., 0.));
        tremble(k, to, u, e.r)
    }
    swept(b, k, e.time)
}
/// Air and spilled bile torn along by the fists in the last moments of the blow.
fn swept(b: &Body, k: &mut Kit, hit: f32) {
    let gone = ease((b.s - hit) / 0.22);
    if b.s < hit - 0.3 || gone >= 1. {
        return;
    }
    let key = |s: f32| b.kin.pose(b.act, s);
    let head = b.s.min(hit);
    for (i, name) in ["HandR", "HandL"].into_iter().enumerate() {
        let at = |f: f32| b.fig.posed(name, key((head - 0.24 * f).max(0.))).unwrap_or(b.root);
        for j in 0..k.many(12, 6) {
            // Reek and drops hang where the fist has just been.
            let n = (j + i as i32 * 40) as f32;
            let f = (j as f32 + 0.6 * noise(n)) / 12.;
            let q = add(at(f), [0.3 * (noise(n + 2.) - 0.5), 0.3 * (noise(n + 5.) - 0.5), 0.]);
            gas(k, q, 0.5 + 0.5 * noise(n + 1.) + 0.5 * f, n, 0.15 + 0.4 * f + 0.4 * gone, 1.2);
            if j % 2 == 0 {
                let way = unit(less(at((f - 0.05).max(0.)), at(f + 0.05)));
                k.fling(q, way, 0.09 * (1. - f) * (1. - gone), 3.2, [0.3, 0.46, 0.03])
            }
        }
    }
}
/// Strands of rot wind up out of the ground into `ends`.
fn drink(k: &mut Kit, ends: &[P3], root: P3, u: f32, r: f32) {
    let show = sat(u * 4.) * sat((1. - u) * 9.);
    for (j, end) in ends.iter().enumerate() {
        k.halo(*end, 0.5 + 0.35 * u, ROT, (0.3 + 0.9 * u * u) * show);
        k.light(*end, LAMP, 7. * u * show, 4.);
        for i in 0..k.many(9, 4) {
            let n = i + j as i32 * 29;
            let w = (u * (1.4 + dice(n, 12)) + dice(n, 13)).fract();
            let foot = k.around(root, n as f32 * 2.4, r * (0.5 + 0.6 * dice(n, 14)), 0.1);
            let path = |f: f32| {
                let f = sat(w * 1.25 - f * 0.4);
                let bend = (f * PI).sin() * (0.5 + 0.7 * dice(n, 15));
                let a = n as f32 * 2.4;
                add(mix(foot, *end, f * f), [a.cos() * bend, 0.35 * bend, -a.sin() * bend])
            };
            let c = ink(ROT, 1.3 * show * (w * PI).sin());
            k.trail(&path, 9, 0.055 + 0.05 * dice(n, 16), c, 0.94);
            if i % 3 == 0 {
                k.fling(path(0.), unit(less(path(0.), path(0.3))), 0.07 * show, 2.2, [0.3, 0.44, 0.03])
            }
        }
    }
}
/// The ground where a blow will fall already gives: grit jumps and thin light stands in the first cracks.
fn tremble(k: &mut Kit, p: P3, u: f32, r: f32) {
    for i in 0..k.many(30, 12) {
        let n = i as f32;
        let hop = (u * (5. + 4. * noise(n)) + noise(n + 2.)).fract();
        let q =
            k.around(p, n * 2.399, r * (0.2 + 0.75 * noise(n + 9.).sqrt()), 0.02 + 0.5 * u * u * hop * (1. - hop) * 4.);
        let s = (0.05 + 0.13 * rare(i, 71)) * sat(u * 5.);
        k.put(Stone::Clod, q, [s, s * 0.8, s], [n + hop * 4., n, 0.4], 0.)
    }
}
/// Plague pours out of his throat, breaks on the ground before him and rolls on.
pub fn bellow(b: &Body, k: &mut Kit, call: bool) {
    let (from, until) = (0.35, b.act.seconds - 0.45);
    let mouth = add(b.anchor("Head"), add(mul(b.forward, 0.55), [0., 0.12, 0.]));
    let live = bell(b.s, from, from + 0.18, until - 0.35, until);
    k.light(mouth, LAMP, 9. * live, 6.);
    if live > 0.01 {
        k.jolt([b.root[0], b.root[2], 0.16 * live]);
        k.halo(mouth, 0.5, ROT, 0.7 * live)
    }
    for i in 0..k.many(110, 44) {
        // Every breath leaves the mouth at its own moment and rolls on after he has stopped.
        let n = i as f32;
        let born = from + (until - from) * (n + noise(n)) / k.many(110, 44) as f32;
        let u = (b.s - born) / (0.9 + 0.4 * noise(n + 5.));
        if !(0. ..1.).contains(&u) {
            continue;
        }
        let off = (noise(n + 11.) - 0.5) * (0.3 + 5.6 * u) + 0.3 * u * (born * 9.).sin();
        let far = 7.6 * (1. - (1. - u).powi(2));
        let q = add(mouth, add(mul(b.forward, far), mul(b.side, off)));
        let low = k.floor(q[0], q[2]) + 0.45 + 0.5 * noise(n);
        let q = [q[0], (q[1] - 5.6 * u * u).max(low), q[2]];
        gas(k, q, 0.55 + 2.5 * u, n, 0.07 + 0.93 * u, 1.35 - 0.5 * u);
        if i % 3 == 0 {
            let down = unit(add(b.forward, [0., 0.2 - 1.6 * u, 0.]));
            k.fling(add(q, [0., 0.2, 0.]), down, 0.1 * (1. - u), 2.8, [0.3, 0.44, 0.03])
        }
    }
    if !call {
        let p = b.floor(b.root);
        k.billow(p, b.s - from - 0.1, 6.5, SOIL)
    } else if let Some(e) = b.act.events.first() {
        for i in 0..if b.s < e.time { 4 } else { 0 } {
            let turn = b.forward[0].atan2(b.forward[2]) + i as f32 * TAU / 4.;
            let q = k.around(b.root, turn, e.r, 0.05);
            tremble(k, q, sat(b.s / e.time), 1.2)
        }
    }
}
/// He ploughs the earth: each stride leaves torn ground, thrown stone and a wall of dust behind him.
pub fn rush(b: &Body, k: &mut Kit) {
    let (Some((from, to)), Some(e)) = (b.act.rush, b.act.events.first()) else { return };
    let share = |s: f32| sat((s - from) / (to - from));
    let long = b.leap.0.hypot(b.leap.1);
    let start = add(b.root, [-b.leap.0 * share(b.s), 0., -b.leap.1 * share(b.s)]);
    let left = ease((b.act.seconds - b.s) / 0.7);
    let n = (long / 0.42).ceil() as i32;
    for i in 0..n {
        let f = (i as f32 + 0.5) / n as f32;
        let own = b.s - from - f * (to - from);
        if own < 0. {
            break;
        }
        let side = if i % 2 == 0 { 1. } else { -1. };
        let off = side * (0.55 + 0.4 * dice(i, 81));
        let q = b.floor(add(start, add(mul(b.forward, long * f), mul(b.side, off))));
        let turn = b.forward[0].atan2(b.forward[2]) - side * 1.2;
        let up = heave(own / 0.15) * left;
        slab(k, q, turn, [0.45 + 0.7 * rare(i, 82), 0.6 + 1.1 * rare(i, 83)], [up, 0.75], (-own * 2.).exp(), i + 300);
        let q2 = add(q, mul(b.side, -off * 0.7));
        slab(k, q2, turn + 1.9, [0.35 + 0.4 * dice(i, 84), 0.45], [up, 0.9], 0.4 * (-own * 2.).exp(), i + 500);
        k.strike(q[0], q[2], 0.75, DRY, left);
        k.debris(q, 1.05, own, i, 0., i % 2 == 0);
        if i % 3 == 0 {
            gush(k, q, own, 1.5, i + 40)
        }
        for j in 0..k.many(3, 2) {
            let u = own / (0.7 + 0.4 * dice(i + j * 7, 85));
            let d = add(q, mul(b.side, side * (0.4 + 1.2 * u) * j as f32 * 0.6));
            k.dust([d[0], d[1] + 0.4 + 1.5 * u, d[2]], 1.2 + 1.9 * u, (i * 3 + j) as f32, u, SOIL)
        }
    }
    swept(b, k, e.time)
}
/// He draws the life of the field into his eye until it bursts.
pub fn gather(b: &Body, k: &mut Kit) {
    let Some(e) = b.act.events.first() else { return };
    let u = b.s / e.time;
    let p = b.floor(b.root);
    let eye = add(p, [0., 4.9 + 1.6 * u, 0.]);
    if u >= 1. {
        return;
    }
    k.doom(eye, EYE.1 * u.max(0.).sqrt(), sat(u * 1.6));
    k.light(eye, DOOM_LAMP, 40. * u * u, 12.);
    k.fault(p, 0.3 * u, e.r * 0.95, mul(DOOM_VEIN, u), 3.);
    k.jolt([b.root[0], b.root[2], 0.2 * u * u]);
    for i in 0..k.many(40, 18) {
        // Loose stone lifts out of the ground and leans towards it.
        let a = i as f32 * 2.4 + u * 0.5;
        let far = e.r * (0.18 + 0.78 * dice(i, 86).sqrt());
        let lift = ease(u * 1.5 - 0.6 * dice(i, 87));
        if lift <= 0. {
            continue;
        }
        let q = k.around(p, a, far * (1. - 0.08 * lift), lift * (0.5 + 2.1 * dice(i, 88)));
        let s = (0.16 + 0.5 * rare(i, 89)) * sat(lift * 4.);
        k.seam = mul(DOOM_SEAM, 0.5 * lift);
        k.put(Stone::Basalt, q, [s, s * 1.2, s * 0.9], [a, u * 3. + i as f32, u * 2.], 0.5 * lift);
        k.seam = [0.; 3];
        if i % 7 == 0 && u > 0.35 {
            fork(k, eye, q, (u * 26.).floor() as i32 + i, 0.05, u * u)
        }
        if i % 4 == 0 {
            let foot = k.around(p, a, far, 0.05);
            let path = |f: f32| {
                let w = sat(u * 1.5 - 0.5 * dice(i, 90)) * (1. - f * 0.6);
                let bend = (w * PI).sin();
                add(mix(foot, eye, w * w), [0., 1.3 * bend, 0.])
            };
            k.trail(&path, 12, 0.1, ink(DOOM_PALE, 0.9 * u), 0.95)
        }
    }
}
