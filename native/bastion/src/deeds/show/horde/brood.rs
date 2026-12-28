//! The brood mother: scythe limbs that stab by turns, silk that catches and hauls, a leap that ends in a web.
use super::{body::Body, kit::*};
use crate::deeds::show::storm::{P3, TAU, add, mul};
use std::f32::consts::PI;
pub const SILK: Hue = [0.95, 0.86, 0.66];
pub const AMBER: Hue = [1., 0.47, 0.07];
const EDGE: Hue = [0.98, 0.62, 0.26];
const DUST: Hue = [0.2, 0.165, 0.13];
/// The right and the left blade: tip, joint, and the phase of the stabbing clip at which each is out farthest.
const RIGHT: (&str, &str, f32) = ("Focus", "Elbow0", 0.47);
const LEFT: (&str, &str, f32) = ("Second", "Elbow1", 0.56);

/// One thrust: the blade's own path from its joint to its tip, a cut left hanging, blood behind the victim.
fn thrust(b: &Body, k: &mut Kit, (tag, joint, phase): (&str, &str, f32), at: f32, size: f32) {
    let h = b.h;
    let u = (b.s - at) / 0.17;
    b.blow(k, tag, phase, at, h * 0.2 * size, false, Spray::Blood);
    if !(-0.35..1.).contains(&u) {
        return;
    }
    let from = phase - 0.026;
    let open = sat(1. + u * 2.6);
    let n = k.many(18, 8);
    k.strip(Sheet::Slash, at * 9., ease(u) * 0.95, ink(EDGE, 0.95), n, &|f| {
        let when = from + (phase - from) * open * (1. - f);
        let (g, p) = (b.tip_at(joint, when), b.tip_at(tag, when));
        [mix(g, p, 0.35), mix(g, p, 1.05)]
    });
    if u < 0. {
        return;
    }
    // The point goes on through: a needle of torn air.
    let p = b.tip_at(tag, phase);
    let lean = if tag == "Focus" { -0.25 } else { 0.25 };
    for i in [0., 1.] {
        let path = |f: f32| {
            let q = add(p, mul(b.forward, h * size * (0.42 - 0.85 * f)));
            let q = add(q, mul(b.side, lean * h * 0.3 * f * f + 0.05 * (i - 0.5)));
            add(q, [0., h * 0.24 * f * f, 0.])
        };
        let c = ink(if i > 0. { AMBER } else { SILK }, 1.35 * (1. - u));
        k.curve(&path, 0., 1., k.many(10, 5), h * 0.045 * (1. - 0.4 * i) * (1. - ease(u)), c, 0., 0.9)
    }
}
/// Amber venom beads on the blades while they are drawn back.
fn prime(b: &Body, k: &mut Kit, from: f32, to: f32) {
    let gain = ease((b.s - from) / 0.2) * (1. - ease((b.s - to) / 0.08));
    if gain <= 0.01 {
        return;
    }
    for tag in ["Focus", "Second"] {
        let p = b.tip(tag);
        k.spark(p, b.h * 0.1 * gain, 0.55 * gain, AMBER, 1.);
        k.spark(p, b.h * 0.03 * gain, 1.5 * gain, [1., 0.8, 0.5], 1.);
        let low = -0.06 - 0.5 * (b.s * 2.3).fract().powi(2);
        k.drop(add(p, [0., low, 0.]), 0.07 * gain, 0.1, [0.5, 0.24, 0.02])
    }
}
pub fn pierce(b: &Body, k: &mut Kit) {
    let (first, second) = (b.act.events[0].time, b.act.events[1].time);
    prime(b, k, 0.15, first - 0.08);
    thrust(b, k, RIGHT, first, 1.);
    thrust(b, k, LEFT, second, 1.)
}
pub fn flurry(b: &Body, k: &mut Kit) {
    let all = &b.act.events;
    prime(b, k, 0.15, all[0].time - 0.08);
    for (i, e) in all.iter().enumerate() {
        let limb = if i % 2 == 1 { LEFT } else { RIGHT };
        thrust(b, k, limb, e.time, 1.2);
        // Every stab leaves the air torn across the last one, the sixth widest.
        let n = i as f32;
        let p = add(b.tip_at(limb.0, limb.2), [0., 0.25 * noise(n), 0.]);
        let (size, lean) = (if i == 5 { 0.62 } else { 0.4 }, if i % 2 == 1 { -0.75 } else { 0.75 });
        b.gash(k, p, b.s - e.time, b.h * size, lean, 0., n * 4.3)
    }
    let age = b.s - all[0].time;
    if age < 0. {
        return;
    }
    let at = b.low(b.local(all[all.len() - 1].x, 0., 0.), 0.);
    for i in 0..k.many(9, 4) {
        let i = i as f32;
        let u = (age - i * 0.07) / 0.7;
        let q = add(at, mul(b.side, (noise(i) - 0.5) * 2.4));
        k.puff(add(q, [0., 0.35 + 0.5 * sat(u), 0.]), 0.8 + 0.9 * sat(u), i, u, DUST)
    }
    k.spill(at, 0.9, 3., age - 0.2, 1. - ease((b.s - b.act.seconds + 0.3) / 0.3), BILE, 5)
}
/// Silk drawn out between the hands before it flies.
fn spin(b: &Body, k: &mut Kit, palms: [P3; 2], gain: f32) {
    if gain <= 0. {
        return;
    }
    for n in 0..k.many(9, 4) {
        let i = n as f32;
        let turn = if n % 2 == 1 { 1. } else { -1. };
        let sag = b.h * (0.05 + 0.13 * noise(i)) * (0.4 + 0.6 * (b.s * 5. + i).sin()) * turn;
        let path = |f: f32| add(mix(palms[0], palms[1], f), [0., (PI * f).sin() * sag, 0.]);
        k.curve(&path, 0., 1., 9, 0.02, ink(SILK, 0.8 * gain), 0., 0.05)
    }
}
/// The threads from both palms to `body`, their far end knit into a net. `out`, `pull`, `loose`: 0..1.
fn net(b: &Body, k: &mut Kit, palms: [P3; 2], body: P3, out: f32, pull: f32, loose: f32) {
    let count = k.many(16, 7);
    let thread = |n: i32, f: f32| {
        let i = n as f32;
        let a = i * 2.399;
        let spread = b.h * 0.2 * noise(i + 3.) * (1. - 0.6 * pull);
        let end = add(body, [a.sin() * spread, 0.35 + 1.4 * noise(i), a.cos() * spread]);
        let slack = (1. - out) * 0.9 + 0.25 * loose;
        let bend = (PI * f).sin();
        let p = mix(palms[(n % 2) as usize], end, f * out);
        let p = [p[0], p[1] - bend * slack * (0.4 + noise(i)), p[2]];
        add(p, mul(b.side, (f * 9. + i - b.s * 30.).sin() * 0.07 * bend * (1. - pull * 0.7)))
    };
    for i in 0..count {
        let wide = if i % 3 > 0 { 0.018 } else { 0.036 };
        k.curve(&|f| thread(i, f), 0., 1., k.many(16, 8), wide, ink(SILK, 0.95 * (1. - loose)), 0., 0.1)
    }
    for j in 0..k.many(6, 2) {
        let along = 0.45 + 0.1 * j as f32;
        let rung = |f: f32| {
            let at = (count as f32 - 1.001).min(f * (count - 1) as f32);
            let n = at as i32;
            mix(thread(n, along), thread(n + 1, along), at.fract())
        };
        k.curve(&rung, 0., 1., count * 2, 0.026, ink(SILK, 0.75 * (1. - loose)), 0., 0.)
    }
}
pub fn snarl(b: &Body, k: &mut Kit) {
    let s = b.s;
    let time = b.act.events[0].time;
    let (cast, bite, home) = (time - 0.4, time - 0.24, time + 0.3);
    let palms = [b.tip("RWrist"), b.tip("LWrist")];
    if s < bite {
        spin(b, k, palms, ease((s - 0.2) / 0.3))
    }
    if s < cast {
        return;
    }
    let pull = sat((s - time) / (home - time));
    let far = b.reach + (b.reach.min(2.2) - b.reach) * pull;
    let loose = ease((s - b.act.seconds + 0.3) / 0.3);
    let body = b.low(b.local(far, 0., 0.), 0.);
    net(b, k, palms, body, sat((s - cast) / (bite - cast)), pull, loose);
    if s >= bite {
        caught(b, k, body, s - bite, 1. - loose)
    }
    for i in 0..if pull > 0. { 8 } else { 0 } {
        // The dust he is dragged through.
        let i = i as f32;
        let q = b.low(b.local(far + i * 0.4 * pull, 0., (noise(i) - 0.5) * 0.8), 0.15);
        k.dust(q, 0.5 + 0.35 * i * pull, i + 3., sat((s - time) / 0.8) * 0.9 + 0.05, DUST)
    }
}
/// Whoever is in the net: wound round with threads pulled tight, sprayed with venom.
fn caught(b: &Body, k: &mut Kit, body: P3, age: f32, gain: f32) {
    let tight = ease(age / 0.2);
    for j in 0..k.many(7, 4) {
        let j = j as f32;
        let path = |f: f32| {
            let w = f * 7.5 + j * 1.7;
            // Each thread goes its own slanting way round, no two turns alike: a cocoon and not a spring.
            let slant = 0.34 * (w * (0.8 + 0.13 * j) + j * 2.3).sin() + 0.2 * (w * 0.37 + j).cos();
            let r = 0.78 - 0.36 * tight + 0.09 * (w * 1.7 + j * 4.).sin();
            add(body, [w.sin() * r, 0.45 + j * 0.2 + slant, w.cos() * r])
        };
        k.curve(&path, 0., 1., k.many(34, 12), 0.024, ink(SILK, 0.72 * gain), 0., 0.1)
    }
    let chest = add(body, [0., 1., 0.]);
    b.shine(k, chest, 1.6 * gain, 1.);
    k.spray(chest, age / 0.4, [0., 1., 0.], 1.6, AMBER, 9, Spray::Spark, 22)
}
/// A web flung over the ground: spokes first, then the rounds.
fn web(k: &mut Kit, p: P3, age: f32, r: f32, left: f32) {
    if age <= 0. || left <= 0. {
        return;
    }
    let open = 1. - (1. - sat(age / 0.2)).powi(3);
    let (n, rings) = (k.many(11, 7), k.many(5, 3));
    let land = k.heights.clone();
    let at = |a: f32, rho: f32| {
        let (x, z) = (p[0] + a.sin() * rho, p[2] + a.cos() * rho);
        [x, land.floor(x, z) + 0.09, z]
    };
    let spoke = |i: i32| i as f32 / n as f32 * TAU + 0.22 * noise((i % n) as f32);
    let c = ink(SILK, 0.62 * left);
    for i in 0..n {
        let rim = r * (0.85 + 0.3 * noise(i as f32));
        let (a, b) = (spoke(i), spoke(i + 1));
        k.curve(&|f| at(a, rim * open * f), 0., 1., 4, 0.03, c, 0., 0.15);
        for j in 1..=(rings as f32 * (open / 0.9).min(1.)) as i32 {
            let rho = r * j as f32 * 0.9 / rings as f32;
            let path = |f: f32| at(a + (b - a) * f, rho * (1. - 0.13 * (PI * f).sin()));
            k.curve(&path, 0., 1., 3, 0.019, c, 0., 0.)
        }
    }
}
pub fn descend(b: &Body, k: &mut Kit) {
    let (s, h) = (b.s, b.h);
    let (from, to) = b.act.rush.unwrap_or((0., 1.));
    let (time, r) = (b.act.events[0].time, b.act.events[0].r);
    let gone = sat((s - from) / (to - from));
    prime(b, k, 0.15, time - 0.08);
    let off = b.low(b.local(-b.leap.0.hypot(b.leap.1) * gone, 0., 0.), 0.);
    k.debris(off, h * 0.32, s - from, 11, 0., false);
    if gone > 0. && s < to + 0.2 {
        // Two threads stay tied to where she left the ground.
        let (start, left) = (add(off, [0., 0.1, 0.]), 1. - ease((s - to) / 0.2));
        for hand in [b.tip("RWrist"), b.tip("LWrist")] {
            let path = |f: f32| add(mix(start, hand, f), [0., -0.5 * (PI * f).sin() * (1. - gone * 0.6), 0.]);
            k.curve(&path, 0., 1., 12, 0.04, ink(SILK, 0.9 * left), 0., 0.2)
        }
    }
    thrust(b, k, RIGHT, time, 1.4);
    thrust(b, k, LEFT, time + 0.07, 1.4);
    let age = s - time;
    if age < 0. {
        return;
    }
    let at = b.low(b.local(b.reach.max(0.6), 0., 0.), 0.);
    k.debris(at, h * 0.45, age, 37, 0.2, k.solo);
    web(k, at, age, r * 1.25, 1. - ease((s - b.act.seconds + 0.28) / 0.28));
    let u = age / 0.8;
    for i in 0..8 {
        let i = i as f32;
        let q = k.around(at, i * 0.785, r * (0.4 + 0.9 * (1. - (1. - sat(u)).powi(3))), 0.4);
        k.puff(q, 1.1 + sat(u), i, u, DUST)
    }
}
