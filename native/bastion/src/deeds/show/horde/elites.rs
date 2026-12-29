//! Elite melee attacks with the axe, chain and jaws.
mod siren;
use super::{
    body::{Body, Claws},
    kit::*,
};
use crate::deeds::{
    horde::{Blades, Contact},
    show::storm::{P3, TAU, add, mul},
};
pub(super) use siren::{cry, dirge, sever, wail};
use std::f32::consts::PI;

const HEAT: Hue = [1., 0.115, 0.024];
const RED: Hue = [1., 0.07, 0.04];
const UP: P3 = [0., 1., 0.];

/// The path of the axe head, red as forge scale: it is there for the blow and gone with it.
pub fn sweep(b: &Body, k: &mut Kit, from: f32, to: f32, at: f32, wide: f32) {
    let u = (b.s - at) / 0.2;
    if !(-0.6..1.).contains(&u) {
        return;
    }
    let open = sat(1. + u * 1.6);
    let n = k.many(40, 14);
    k.strip(Sheet::Slash, paint(2.1, ease(u) * 0.95, ink(FISSURE, 0.62)), n, &|f| {
        let v = to - (to - from) * f * (1. - 0.5 * sat(u));
        let when = from + (v - from) * open;
        let (g, p) = (b.tip_at("Grip", when), b.tip_at("Edge", when));
        [mix(g, p, 1.04 - wide * (1. - 0.6 * f)), mix(g, p, 1.04)]
    })
}
pub fn behead(b: &Body, k: &mut Kit) {
    let (s, h) = (b.s, b.h);
    let hold = ease((s - 0.3) / 0.5) * (1. - ease((s - 1.09) / 0.1));
    b.prime(k, "Edge", hold, h * 0.24);
    for i in 0..if hold > 0.05 { 5 } else { 0 } {
        // Fire climbs the raised blade while it hangs.
        let i = i as f32;
        let p = mix(b.tip("Grip"), b.tip("Edge"), 0.72 + i * 0.08);
        k.tongue(p, [h * 0.2 * hold, h * 0.09], (s * 2.1 + i * 0.37).fract(), i * 3.1, FISSURE, [0.; 3])
    }
    sweep(b, k, 0.36, 0.474, 1.09, 0.42);
    b.blow(k, "Edge", [0.475, 1.09], h * 0.42, true, Spray::Hot);
    k.split(b.floor(b.local(3.4, 0., 0.)), [b.forward, b.side], 6.4, s - 1.1, 1., k.solo)
}
/// Seconds the hook leaves, bites, starts to pull, is home and gone, and the metres it keeps its catch away.
const HOOK: [f32; 6] = [0.92, 1.1, 1.3, 1.6, 1.95, 2.3];
pub fn drag(b: &Body, k: &mut Kit) {
    let [leaves, bites, pulls, back_home, gone, keep] = HOOK;
    let (s, h) = (b.s, b.h);
    let hand = b.tip("Edge");
    sweep(b, k, 0.4, 0.49, 0.95, 0.3);
    b.prime(k, "Edge", 0.8 * ease((s - 0.35) / 0.4) * (1. - ease((s - gone) / 0.1)), h * 0.17);
    if !(0.3..=gone).contains(&s) {
        return;
    }
    if s < leaves {
        // The slack chain swings round the axe head before it goes.
        let out = h * 0.42 * ease((s - 0.3) / 0.3);
        let path = |f: f32| {
            let a = s * 15. - f * 2.2;
            add(add(hand, mul(b.side, a.sin() * out * f)), [0., (a.cos() - 0.25) * out * f, 0.])
        };
        k.chain(&path, k.many(9, 5), 3., 0.2);
        return k.trail(&path, 7, 0.06, ink(HEAT, 1.5), 0.5);
    }
    let out = 1. - (1. - sat((s - leaves) / (bites - leaves))).powi(2);
    let home = sat((s - pulls) / (back_home - pulls));
    let back = ease((s - back_home) / (gone - back_home));
    let held = b.reach + (b.reach.min(keep) - b.reach) * home;
    let hook = b.local(held, 1.15, 0.);
    let end = mix(hand, hook, out * (1. - back));
    let slack = (1. - out) * 0.9 + 0.05 + 0.5 * back;
    let path = |f: f32| {
        let bend = (PI * f).sin() * slack;
        let p = add(mix(hand, end, f), mul(b.side, (f * 11. - s * 34.).sin() * bend * 0.32));
        [p[0], p[1] - bend * 0.5, p[2]]
    };
    k.chain(&path, ((held * 3.6).ceil() as i32).min(k.many(34, 16)), 1., 0.24);
    k.trail(&path, k.many(16, 7), 0.07, ink(HEAT, 1.7 * (1. - back)), 0.42);
    b.shine(k, end, 5. * (1. - back), 1.);
    let toward = mul(b.forward, -1.);
    k.spray(hook, (s - bites) / 0.35, toward, 1.2, b.tone.hue, Spray::Spark.scatter(21, 26));
    k.spray(hook, (s - pulls) / 0.45, toward, 1.3, b.tone.hue, Spray::Blood.scatter(33, 26));
    for i in 0..if home > 0. { 7 } else { 0 } {
        // Heels plough the ground on the way in.
        let i = i as f32;
        let p = b.low(b.local(held + i * 0.35 * home, 0., (noise(i) - 0.5) * 0.7), 0.1);
        k.dust(p, 0.45 + 0.3 * i * home, i + 3., sat((s - pulls) / 0.8) * 0.9 + 0.05, [0.21, 0.16, 0.12])
    }
}
pub fn quake(b: &Body, k: &mut Kit) {
    let (s, h) = (b.s, b.h);
    b.prime(k, "Edge", ease((s - 0.2) / 0.4) * (1. - ease((s - 0.8) / 0.1)), h * 0.2);
    sweep(b, k, 0.36, 0.474, 0.8, 0.42);
    b.blow(k, "Edge", [0.475, 0.8], h * 0.5, true, Spray::Hot);
    let age = s - 0.8;
    if !(0. ..=1.).contains(&age) {
        return;
    }
    let from = b.floor(b.local(0.9, 0., 0.));
    for i in 0..7 {
        let i = i as f32;
        let a = i * 0.9 + 0.5 * noise(i + 2.);
        let way = [a.sin(), 0., a.cos()];
        let long = 2. + 1.9 * noise(i + 11.);
        k.split(add(from, mul(way, 0.5)), [way, [way[2], 0., -way[0]]], long, age, 0.72, false)
    }
    // White-hot rivets, thrown wide.
    let size = 0.3 * (1. - ease((age - 0.6) / 0.4));
    for i in 0..k.many(26, 10) {
        k.toss(Stone::Basalt, from, i, 77, age, Toss { reach: 5., up: 2.6, size, wet: 1. - ease(age / 0.8) })
    }
    k.debris(from, h * 0.62, age, 31, 0., k.solo)
}
pub fn maul(b: &Body, k: &mut Kit) {
    let (s, h, c) = (b.s, b.h, b.tone.hue);
    for (tag, phase, at) in [("Focus", 0.352, 0.65), ("Second", 0.694, 1.22)] {
        b.edge(k, tag, phase, 0.09, h * 0.05, c);
        b.blow(k, tag, [phase, at], h * 0.36, false, Spray::Blood);
        let p = b.tip_at(tag, phase);
        b.claws(k, p, s - at, h, Claws::Maul(at))
    }
    // The second head tears sideways and does not let go at once.
    let p = b.tip_at("Second", 0.694);
    k.spray(p, (s - 1.24) / 0.6, b.forward, h * 0.8, c, Spray::Blood.scatter(91, 56));
    k.spray(p, (s - 1.4) / 0.5, UP, h * 0.45, c, Spray::Blood.scatter(47, 30))
}
pub fn pounce(b: &Body, k: &mut Kit) {
    let (s, h) = (b.s, b.h);
    let (from, to) = b.act.rush.unwrap_or((0., 1.));
    let gone = sat((s - from) / (to - from));
    let left = 1. - ease((s - to + 0.04) / 0.2);
    let track = |p: P3, f: f32| [p[0] - b.leap.0 * gone * f, p[1] + (PI * f).sin() * 0.35, p[2] - b.leap.1 * gone * f];
    if gone > 0. && left > 0. {
        // Its eyes write the leap into the air. The body follows as torn shadow.
        for eye in ["Eye0", "Eye1", "Eye2", "Eye3"] {
            let eye = b.anchor(eye);
            let c = ink([1., 0.03, 0.02], 1.7 * left);
            k.trail(&|f| track(eye, f), k.many(14, 6), h * 0.022, c, 0.92)
        }
        for i in 0..k.many(16, 7) {
            let i = i as f32;
            let f = (i + 0.5) / 16.;
            let q = track(b.local(-0.2, h * (0.25 + 0.4 * noise(i)), (noise(i + 5.) - 0.5) * 0.8), f);
            k.vapour(q, h * (0.2 + 0.2 * noise(i)) * left, i, 0.2 + 0.5 * f, [0.2, 0.014, 0.018])
        }
    }
    let off = b.floor(b.local(-b.leap.0.hypot(b.leap.1) * gone, 0., 0.));
    k.debris(off, h * 0.3, s - from, 13, 0., false);
    b.blow(k, "Focus", [0.47, to + 0.02], h * 0.42, false, Spray::Blood);
    k.debris(b.floor(b.local(0.8, 0., 0.)), h * 0.34, s - to, 29, 0.3, k.solo);
    let p = b.tip_at("Focus", 0.47);
    b.claws(k, p, s - to, h, Claws::Pounce)
}
pub fn howl(b: &Body, k: &mut Kit) {
    let (s, h) = (b.s, b.h);
    let gain = ease((s - 0.34) / 0.1) * (1. - ease((s - 1.02) / 0.3));
    for (i, name) in ["Maw0", "Maw1"].into_iter().enumerate().filter(|_| gain > 0.01) {
        let maw = b.anchor(name);
        k.halo(maw, h * 0.1, RED, 1.3 * gain);
        // The cry leaves the throats as red breath, thinning as it climbs.
        let lane = if i == 1 { 0.16 } else { -0.16 };
        for n in 0..k.many(16, 6) {
            let e = n as f32;
            let u = (s * 1.7 + noise(e + i as f32 * 9.)).fract();
            let off = h * (lane * u + 0.3 * u * (noise(e + 4.) - 0.5));
            let q = add(add(maw, mul(b.forward, h * 0.75 * u)), add(mul(b.side, off), [0., h * 0.8 * u, 0.]));
            k.vapour(q, h * (0.09 + 0.36 * u) * gain, e, 0.15 + 0.75 * u, [0.34 - 0.2 * u, 0.035, 0.035]);
            if n % 4 == 0 {
                k.spark(q, h * 0.025 * (1. - u), 1.5 * gain, RED, 1.5)
            }
        }
    }
    let feet = b.floor(b.local(0.3, 0., 0.));
    let u = sat((s - 0.4) / 0.9);
    for i in 0..14 {
        // The ground dust runs from under it.
        let i = i as f32;
        let q = k.around(feet, i * 2.399, h * (0.3 + 1.3 * (1. - (1. - u).powi(2))), 0.2);
        k.dust(q, h * (0.16 + 0.22 * u), i, u, [0.2, 0.13, 0.11])
    }
}
