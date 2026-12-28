//! The father's fifth lament: his clock lies open on the ground and runs backwards. Stones climb out of the soil and fly
//! back to where they were torn from, every man sees himself standing where he stood, and at the stroke he is there.
use super::{body::Body, father::SOUL, ground::Wave, kit::*, laments, lords::pulse};
use crate::{
    deeds::show::{
        dice,
        storm::{P3, TAU, add, less, mul},
    },
    model::P,
};
use std::f32::consts::PI;

const GOLD: Hue = [1., 0.5, 0.12];
const PALE: Hue = [1., 0.74, 0.36];
const AMBER: Hue = [0.9, 0.42, 0.09];
const DUST: Hue = [0.18, 0.155, 0.125];
/// The rim's own radius in its mesh.
const RIM: f32 = 0.79;
/// Seconds of upheaval that are played backwards while the clock runs.
const REEL: f32 = 2.3;

/// The clock on the ground, `turn` radians run back, `up` of the way out of the soil.
fn clock(k: &mut Kit, p: P3, yaw: f32, r: f32, turn: f32, up: f32) {
    if up <= 0.02 {
        return;
    }
    let y = 0.16 * up - 0.12;
    k.rim(add(p, [0., y, 0.]), r / RIM * (0.86 + 0.14 * up), [yaw, PI * 0.5, turn * 0.12], 0.4 * up);
    for (long, wide, pace) in [(0.52, 0.085, 1.), (0.8, 0.055, 12.)] {
        let a = yaw - turn * pace;
        let mid = add(p, [a.sin() * r * long * 0.42, y + 0.1 + 0.05 * wide, a.cos() * r * long * 0.42]);
        k.gem(mid, [wide * r * 0.5, r * long * 0.55, 0.05], [a, PI * 0.5, 0.], 0.75 * up, false)
    }
    k.gem(add(p, [0., y + 0.15, 0.]), [0.2, 0.16, 0.2], [turn, 0., 0.], up, true);
    for i in 0..60 {
        if !k.solo && i % 5 > 0 {
            continue;
        }
        // The stroke the great hand has just left still glows.
        let a = yaw + i as f32 * TAU / 60.;
        let since = ((a - yaw + turn * 12.).rem_euclid(TAU)) / TAU;
        let lit = 0.16 + 1.1 * (1. - since).powi(9);
        let deep = if i % 5 == 0 { 0.13 } else { 0.055 };
        let q = k.around(p, a, r * 0.89, 0.07);
        let s = k.around(p, a, r * (0.89 - deep), 0.07);
        k.ribbon(q, s, if i % 5 == 0 { 0.055 } else { 0.03 }, ink(GOLD, lit * up), 0.1, 0.4)
    }
}
/// Grains of light that fall upwards.
fn sand(k: &mut Kit, p: P3, r: f32, t: f32, show: f32) {
    for i in 0..k.many(54, 20) {
        let n = i as f32;
        let u = (noise(n) + t * (0.35 + 0.3 * noise(n + 4.))).fract();
        let q = k.around(p, n * 2.399 - t * 0.5, r * (0.95 - 0.35 * u) * noise(n + 9.).sqrt(), 0.1 + 3.4 * u * u);
        let long = 0.05 + 0.24 * u;
        let c = ink(if i % 3 == 0 { PALE } else { GOLD }, 1.3 * show * (PI * u).sin());
        k.ribbon(q, add(q, [0., -long, 0.]), 0.028, c, 0.05, 0.95)
    }
}
/// The upheaval that is taken back: `left` seconds of it are still to run.
fn undone(k: &mut Kit, p: P3, r: f32, left: f32, seed: i32) {
    let w = Wave { age: left, pace: 11., hold: 1.2, heat: 0., wet: 0., tip: 0.8 };
    k.heave(p, 0.4, r * 0.8, 30, 0.5, w, seed);
    k.hurl(p, r * 0.7, left, 46, 7.5, 0.36, seed, 0.);
    k.skirt(p, 0.5, r * 1.05, left, 14, 1.2, DUST, seed)
}
pub fn cast(b: &Body, k: &mut Kit, past: &[(P, P)]) {
    let [wind, .., hit] = b.act.events.as_slice() else { return };
    let ruby = b.anchor("Ruby");
    if b.s >= hit.time {
        return;
    }
    laments::brim(k, b, b.s / hit.time * 0.8, 0.35);
    pulse(k, ruby, GOLD, AMBER, 0.5 * ease(b.s / wind.time), 0.8);
    let u = (b.s - wind.time) / (hit.time - wind.time);
    let p = b.floor(b.local(b.reach, 0., 0.));
    let yaw = b.forward[0].atan2(b.forward[2]);
    // It opens a moment before time is taken down, and runs faster and faster.
    let up = ease((b.s - wind.time + 0.25) / 0.45);
    let turn = 0.4 * u.max(0.) + 1.6 * u.max(0.).powi(3);
    clock(k, p, yaw, wind.r, turn, up);
    if u <= 0. {
        return;
    }
    let spread = ease(u * 3.5);
    k.vision(Vision::Still, [p[0], p[1], p[2], wind.r * 1.04 * spread, 0.3, 1., 0., 0.]);
    undone(k, p, wind.r, REEL * (1. - u), 3);
    sand(k, p, wind.r, b.s, spread);
    k.light(add(p, [0., 1.5, 0.]), AMBER, 5. + 14. * u * u, wind.r * 1.8);
    for (i, &(now, then)) in past.iter().enumerate().take(k.many(24, 8) as usize) {
        let from = [now.0, k.floor(now.0, now.1), now.1];
        let to = [then.0, k.floor(then.0, then.1), then.1];
        let gone = far(from, to);
        if gone < 0.5 {
            continue;
        }
        // Who has walked away leaves himself behind, and a thread that winds him in.
        let n = i as f32;
        let show = ease(gone - 0.4) * ease(u * 4.);
        k.wail(to, 1.75 * show, 1., [n * 1.3, 0., 0.], 0.25 + 0.1 * (b.s * 3. + n).sin());
        let way = less(to, from);
        let path = |f: f32| {
            let a = f * 9. - b.s * 8. + n;
            let sway = 0.12 * (PI * f).sin();
            add(add(from, mul(way, f)), [a.sin() * sway, 1.05 + 0.35 * (PI * f).sin() + a.cos() * sway, a.cos() * sway])
        };
        k.curve(&path, 0., 1., 16, 0.05, ink(GOLD, 0.7 * show), 0., 0.25);
        for j in 0..4 {
            let f = (j as f32 * 0.25 + b.s * (0.8 + 1.2 * u)).fract();
            k.spark(path(f), 0.13, 1.1 * show * (PI * f).sin(), PALE, 1.)
        }
    }
}
/// The stroke: everything is where it was. The last dust runs back into the ground and the clock sinks after it.
pub fn returned(k: &mut Kit, p: P3, yaw: f32, r: f32, a: f32, seed: i32) {
    let left = 1. - ease(a / 0.9);
    pulse(k, add(p, [0., 1., 0.]), PALE, AMBER, 1.2 * (-a * 9.).exp(), 2.);
    k.jolt([p[0], p[2], 0.4 * (-a * 8.).exp()]);
    clock(k, p, yaw, r, 2. - 0.5 * ease(a / 0.35), left);
    if a < 0.3 {
        k.vision(Vision::Still, [p[0], p[1], p[2], r * 1.04 * (1. - ease(a / 0.28)), 0.3, 1., 0., 0.])
    }
    // Hair cracks of light close from their ends.
    for i in 0..k.many(11, 6) {
        let n = i as f32;
        let reach = r * (0.35 + 0.5 * dice(i + seed, 61)) * (1. - ease(a / (0.35 + 0.35 * dice(i, 62))));
        let turn = n * 2.399 + seed as f32;
        let mut was = p;
        for j in 1..=6 {
            let f = j as f32 / 6.;
            let q = k.around(p, turn + 0.35 * (dice(i * 7 + j, 63) - 0.5), reach * f, 0.05);
            k.ribbon(was, q, 0.05 * (1.1 - f), ink(PALE, 1.5 * (1. - 0.7 * f)), 0., 0.1);
            was = q
        }
    }
    k.skirt(p, 0.2, r * 1.25, 1.1 - a, 20, 1.5, DUST, seed + 1);
    for i in 0..k.many(12, 5) {
        // The hours that were taken back drift off.
        let n = i as f32;
        let t = (a - 0.3 * dice(i + seed, 71)) / 1.2;
        if (0. ..1.).contains(&t) {
            let q = k.around(p, n * 2.4 + seed as f32, r * 0.9 * dice(i, 72).sqrt(), 0.3 + 2.6 * t);
            if i % 3 == 0 {
                k.wail(q, 1.2 * (PI * t).sin(), 1. + 0.6 * t, [n * 1.7, 0.1, 0.], 0.3 + 0.6 * t)
            }
            k.vapour(q, 0.9, n + 40., 0.1 + 0.85 * t, mul(SOUL, 0.16))
        }
    }
    for i in 0..k.many(60, 22) {
        let id = i + seed * 13;
        let v = 1.5 + 4. * dice(id, 91);
        let lift = 1. + 5. * dice(id, 92);
        let y = 0.6 + lift * a - 6. * a * a;
        if y > 0. && a < 1.3 {
            let turn = i as f32 * 2.4;
            let q = add(p, [turn.sin() * (r * 0.3 + v * a), y, turn.cos() * (r * 0.3 + v * a)]);
            let w = 0.02 + 0.05 * dice(id, 93);
            k.gem(q, [w, w * 2.6, w], [turn, a * 9. + turn, turn], 0.8 * (1. - a / 1.3), false)
        }
    }
}
