//! The three-headed dragon drinks souls and breathes black fire and frost.
mod abyss;
use super::{body::Body, kit::*, lords::*};
use crate::deeds::{
    horde::{Contact, Prey},
    show::storm::{P3, add, less, mul, unit},
};
pub(super) use abyss::abyss;
use std::f32::consts::PI;
const HOAR: Hue = [0.102, 0.68, 1.];
use super::aura::SOUL;
const COLD: Hue = [0.095, 0.303, 1.];

/// The bite of the middle head tears a soul out of the third wound.
pub fn soul(k: &mut Kit, p: P3, age: f32, r: f32, jaws: &[P3], c: Hue, lamp: Hue) {
    if !(0. ..=1.14).contains(&age) {
        return;
    }
    let mid = add(p, [0., 0.98, 0.]);
    if age <= 0.65 {
        pulse(k, mid, c, lamp, 1.5 * (-age * 8.).exp(), r * 1.08);
        k.spray(mid, age / 0.6, [0., 1., 0.], r * 1.32, c, Spray::Spark.scatter(28, 23))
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
        k.curve(&path, [(u - 0.38).max(0.), u], 14, 0.134, ink(SOUL, 1.37), [0., 0.87]);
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
    k.plume(Sheet::Breath, paint(head * 1.71, 0.055, ink(c, 0.98 * left)), 19, &line, &|f| foot + f * grow);
    let core = ink(if ice { [0.74, 0.94, 1.] } else { [0.78, 0.48, 1.] }, 0.88 * left);
    k.plume(Sheet::Breath, paint(head * 3.55, 0.177, core), 16, &line, &|f| 0.23 + f * 0.67);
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
            k.tongue(p, [1.71, 0.96], age / 0.79, e.order + 8., c, mul(b.forward, 0.78))
        }
        k.spray(p, age / 0.46, b.forward, 1.87, c, Spray::Hot.scatter(31 + e.order as i32, 13));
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
        k.put(Stone::Frost, add(q, [0., long * 0.42, 0.]), [wide, long, wide * 0.92], [i, 0.2, lean], size)
    }
    let v = add(p, mul(b.forward, 0.49 * (noise(seed + 4.) - 0.5)));
    k.vapour(add(v, [0., 0.19 + 0.47 * age, 0.]), 1.55 * g, seed, age / 1.46, [0.27, 0.49, 0.61]);
    k.spray(p, age / 0.36, b.forward, 1.29, HOAR, Spray::Spark.scatter(seed as i32, 9))
}
