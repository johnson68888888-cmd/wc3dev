//! Needles, tethers and the blood cocoon.
mod prison;
use super::{body::Body, kit::*, lords::*};
use crate::deeds::{
    horde::{Contact, Prey},
    show::storm::{P3, TAU, add, less, mul, unit},
};
pub(super) use prison::prison;
use std::f32::consts::PI;
const SILK: Hue = [1., 0.272, 0.29];
const ICHOR: Hue = [0.88, 0.008, 0.045];
const SPUN: Hue = [0.55, 0.146, 0.094];
const VEIN: Hue = [0.28, 0.009, 0.02];

/// Threads and tethers stay fixed to the hand that threw them.
pub fn threads(b: &Body, k: &mut Kit, prey: &[Prey]) {
    for e in &b.act.events {
        throw(b, k, e, prey)
    }
}
fn throw(b: &Body, k: &mut Kit, e: &Contact, prey: &[Prey]) {
    let reel = e.kind == "tether";
    let p = b.spot(e);
    let age = b.s - e.time;
    let u = (b.s - e.release) / (e.time - e.release);
    if u < -0.93 || age > if reel { 1.1 } else { 0.95 } {
        return;
    }
    let seed = if e.z > 0. { 7. } else { 2. };
    let left = if reel { e.z > 0. } else { e.origin[2] > 0. };
    let hand = if left { "FocusL" } else { "FocusR" };
    if u < 0. {
        if reel || e.z.abs() > 1. {
            let q = b.tip(hand);
            k.halo(q, if reel { 1.27 } else { 0.89 }, SILK, ease(1. + u) * 1.13);
            k.light(q, b.tone.lamp, 5.8 * ease(1. + u), 2.46)
        }
        return;
    }
    let src = if reel { b.tip(hand) } else { b.origin(e) };
    let aim = target(b, p, prey, reel, age);
    let g = 1. - ease(if reel { (age - 0.76) / 0.3 } else { age / 0.12 });
    let head = sat(u);
    let side = b.side;
    let (time, z) = (b.s, e.z);
    let line = |f: f32, j: f32| {
        let w = (f * PI).sin();
        let a = 18. * f - 13. * time + seed + j * 2.094;
        let (up, off) =
            if reel { (-0.22 * (1. - ease(u)) + 0.121 * a.sin(), 0.151 * a.cos()) } else { (0.32, 0.06 * z) };
        let q = add(mix(src, aim, f), mul(side, w * off));
        [q[0], q[1] + w * up, q[2]]
    };
    if g > 0.001 {
        if reel {
            rope(b, k, &line, head, g, seed)
        } else {
            needle(b, k, &line, head, u, g, seed)
        }
        k.halo(line(head, 0.), if reel { 0.51 } else { 0.42 }, SILK, g * 1.45)
    }
    if reel {
        runs(b, k, &line, g * ease((age + 0.02) / 0.1))
    } else {
        stands(b, k, e, src, p, age)
    }
    puncture(b, k, aim, reel, age, seed, g)
}
/// A single wet thread.
fn thread(k: &mut Kit, path: &dyn Fn(f32) -> P3, wide: f32, c: Hue, life: f32, seed: f32, n: i32) {
    if life >= 0.006 {
        k.plume(Sheet::Thread, paint(seed, 1. - sat(life), c), n, path, &|f| wide * (0.67 + 0.33 * (f * PI).sin()))
    }
}
fn target(b: &Body, p: P3, prey: &[Prey], reel: bool, age: f32) -> P3 {
    let mut aim = add(p, [0., 1.22, 0.]);
    if reel && age >= 0. {
        // The line stays in whoever it caught while he is drawn in.
        let near = |q: &&Prey| far(b.low([q.p.0, 0., q.p.1], 0.), p) < 4.5;
        let off = |q: &Prey| far(b.low([q.p.0, 0., q.p.1], 0.), p);
        if let Some(q) = prey.iter().filter(near).min_by(|x, y| off(x).total_cmp(&off(y))) {
            aim = b.low([q.p.0, 0., q.p.1], 1.15)
        }
    }
    aim
}
fn puncture(b: &Body, k: &mut Kit, aim: P3, reel: bool, age: f32, seed: f32, g: f32) {
    if age < 0. {
        return;
    }
    let long = if reel { 0.47 } else { 0.27 };
    k.spray(
        aim,
        age / long,
        b.forward,
        1.29,
        b.tone.hue,
        Spray::Blood.scatter(seed as i32, if reel { 23 } else { 10 }),
    );
    if reel {
        let coil = |f: f32| add(aim, [0.47 * (f * 14.).sin(), f * 0.91 - 0.45, 0.47 * (f * 14.).cos()]);
        thread(k, &coil, 0.085, ICHOR, ease(age / 0.092) * g, seed, 48)
    }
    k.halo(aim, 0.67, b.tone.hue, (-age * 13.).exp())
}
fn rope(b: &Body, k: &mut Kit, line: &dyn Fn(f32, f32) -> P3, head: f32, g: f32, seed: f32) {
    let c = b.tone.hue;
    for j in 0..3 {
        let (wide, tint) = if j == 0 { (0.17, ICHOR) } else { (0.1, VEIN) };
        thread(k, &|f| line(f * head, j as f32), wide, tint, g, seed + j as f32, 40)
    }
    for j in 0..12 {
        let j = j as f32;
        let f = (noise(j + 2.) + 7. - (b.s * 1.34).fract()).fract();
        if f < head {
            k.spark(line(f, j), 0.156, g, c, 1.2)
        }
    }
}
fn needle(b: &Body, k: &mut Kit, line: &dyn Fn(f32, f32) -> P3, head: f32, u: f32, g: f32, seed: f32) {
    let c = b.tone.hue;
    let lo = (u - 0.38).max(0.);
    if head > lo {
        let streak = |f: f32| line(lo + (head - lo) * f, 0.);
        k.plume(Sheet::Slash, paint(seed, 0.095, ink(c, 1.51 * g)), 9, &streak, &|f| 0.057 + 0.239 * f);
        let v = line(head, 0.);
        let way = unit(less(v, line(head - 0.034, 0.)));
        k.streak(v, way, [0.47, 0.049], 0.01, ink([1., 0.67, 0.53], 1.37 * g), seed)
    }
    k.curve(&|f| line(f, 0.), [lo, head], 9, 0.088, ink(c, 1.51 * g), [0., 0.87]);
    let hot = ink([1., 0.76, 0.52], g * 1.81);
    k.curve(&|f| line(f, 0.), [(u - 0.124).max(0.), head], 4, 0.041, hot, [0., 0.87])
}
/// A needle stands where it struck, its thread still humming, until it dissolves into blood.
fn stands(b: &Body, k: &mut Kit, e: &Contact, src: P3, p: P3, age: f32) {
    if !(0. ..=0.95).contains(&age) {
        return;
    }
    let live = 1. - ease((age - 0.55) / 0.4);
    let top = add(p, mul(unit(less(src, p)), 1.75));
    k.trail(&|f| mix(p, top, f), 3, 0.13 * live, ink([0.85, 0.07, 0.05], 1.6 * live), 0.5);
    let hum = |f: f32| {
        let q = mix(top, src, f * 0.55);
        let y = 0.08 * (age * 70. + f * 9.).sin() * live - 0.5 * (PI * f).sin() * (1. - live);
        [q[0], q[1] + y, q[2]]
    };
    thread(k, &hum, 0.06, ICHOR, live, e.order, 14);
    k.strike(p[0], p[2], e.r * 0.7, 0.5, live);
    k.spill(p, e.r * 0.75, e.order * 13. + e.z, [age, live], GORE, 3);
    let seed = 15 + e.order as i32 * 7;
    k.spray(p, age / 0.5, [0., 1., 0.], e.r * 1.4, b.tone.hue, Spray::Blood.scatter(seed, 26));
    for i in 0..4 {
        let i = i as f32;
        let q = add(p, [noise(i) - 0.5, 0.2 + 0.9 * age, noise(i + 5.) - 0.5]);
        k.vapour(q, 0.9, i + e.order, 0.12 + 0.85 * sat(age), [0.3, 0.02, 0.03])
    }
}
/// Blood drawn home along a line: swellings that run from the victim to the hand and shed drops.
fn runs(b: &Body, k: &mut Kit, line: &dyn Fn(f32, f32) -> P3, gain: f32) {
    if gain <= 0.01 {
        return;
    }
    for i in 0..4 {
        let f = 1. - (b.s * 1.9 + i as f32 * 0.25).fract();
        let run = |v: f32| line(sat(f + 0.11 * (0.5 - v)), 0.);
        let style = paint(i as f32 * 2.3, 1. - sat(gain), ICHOR);
        k.plume(Sheet::Thread, style, 9, &run, &|v| 0.05 + 0.23 * (PI * v).sin().powi(2));
        k.drop(add(line(f, 0.), [0., -0.15, 0.]), 0.16 * gain, 0.2, [0.4, 0.012, 0.015])
    }
}
/// The third thread closes: a cocoon spins itself round the victim, holds, and bursts.
pub fn cocoon(k: &mut Kit, p: P3, age: f32, c: Hue, lamp: Hue) {
    if !(0. ..=1.96).contains(&age) {
        return;
    }
    let g = 1. - ease((age - 1.5) / 0.21);
    let u = ease(age / 0.27);
    let core = add(p, [0., 1.03, 0.]);
    for n in 0..if g > 0.01 { 6 } else { 0 } {
        let j = n as f32;
        let thread = |f: f32| {
            let a = f * if n % 2 == 1 { -1. } else { 1. } * PI * 4.5 + j * 1.32;
            let d = 0.29 + 0.35 * (PI * f).sin() + 0.037 * (a * 1.8 + age * 7.).cos();
            add(core, [a.sin() * d, (f - 0.5) * 1.93, d * a.cos()])
        };
        let tint = if n % 2 == 1 { SILK } else { c };
        let light = ink(tint, (0.57 + 0.17 * (age * 11.).cos()) * g);
        k.curve(&thread, [0., u], 26, 0.053 + j * 0.007, light, [0., 0.15]);
        if n < 3 {
            let tint = ink(if n > 0 { SILK } else { c }, 0.47 * g);
            k.plume(Sheet::Wave, paint(j + 2., 0.07, tint), 25, &|f| thread(u * f), &|f| 0.36 * (PI * f).sin())
        }
    }
    k.halo(core, 0.81, c, 0.45 * g);
    if age < 0.5 {
        pulse(k, core, c, lamp, 1.5 * (-age * 8.).exp(), 1.2);
        k.spray(core, age / 0.6, [0., 1., 0.], 1.47, c, Spray::Blood.scatter(32, 23))
    }
    if age > 1.6 {
        k.spray(core, (age - 1.6) / 0.38, [0., 1., 0.], 1.28, c, Spray::Blood.scatter(59, 17))
    }
}
