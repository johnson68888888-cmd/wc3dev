//! The skills of the three elites: axe and chain, jaws, and a voice made visible.
use super::{body::Body, kit::*};
use crate::deeds::{
    horde::{Blades, Contact},
    show::storm::{P3, TAU, add, mul},
};
use std::f32::consts::PI;
const FIRE: Hue = [1., 0.2, 0.035];
const HEAT: Hue = [1., 0.115, 0.024];
const RED: Hue = [1., 0.07, 0.04];
const MIST: Hue = [0.13, 0.055, 0.21];
const PALE: Hue = [0.2, 0.17, 0.2];
const UP: P3 = [0., 1., 0.];

/// The path of the axe head, red as forge scale: it is there for the blow and gone with it.
pub fn sweep(b: &Body, k: &mut Kit, from: f32, to: f32, at: f32, wide: f32) {
    let u = (b.s - at) / 0.2;
    if !(-0.6..1.).contains(&u) {
        return;
    }
    let open = sat(1. + u * 1.6);
    let n = k.many(40, 14);
    k.strip(Sheet::Slash, 2.1, ease(u) * 0.95, ink(FIRE, 0.62), n, &|f| {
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
        k.tongue(p, h * 0.2 * hold, h * 0.09, (s * 2.1 + i * 0.37).fract(), i * 3.1, FIRE, [0.; 3])
    }
    sweep(b, k, 0.36, 0.474, 1.09, 0.42);
    b.blow(k, "Edge", 0.475, 1.09, h * 0.42, true, Spray::Hot);
    k.split(b.floor(b.local(3.4, 0., 0.)), b.forward, b.side, 6.4, s - 1.1, 1., k.solo)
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
        return k.curve(&path, 0., 1., 7, 0.06, ink(HEAT, 1.5), 0., 0.5);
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
    k.curve(&path, 0., 1., k.many(16, 7), 0.07, ink(HEAT, 1.7 * (1. - back)), 0., 0.42);
    b.shine(k, end, 5. * (1. - back), 1.);
    let toward = mul(b.forward, -1.);
    k.spray(hook, (s - bites) / 0.35, toward, 1.2, b.tone.hue, 21, Spray::Spark, 26);
    k.spray(hook, (s - pulls) / 0.45, toward, 1.3, b.tone.hue, 33, Spray::Blood, 26);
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
    b.blow(k, "Edge", 0.475, 0.8, h * 0.5, true, Spray::Hot);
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
        k.split(add(from, mul(way, 0.5)), way, [way[2], 0., -way[0]], long, age, 0.72, false)
    }
    // White-hot rivets, thrown wide.
    let size = 0.3 * (1. - ease((age - 0.6) / 0.4));
    for i in 0..k.many(26, 10) {
        k.toss(Stone::Basalt, from, i, 77, age, 5., 2.6, size, 1. - ease(age / 0.8))
    }
    k.debris(from, h * 0.62, age, 31, 0., k.solo)
}
pub fn maul(b: &Body, k: &mut Kit) {
    let (s, h, c) = (b.s, b.h, b.tone.hue);
    for (tag, phase, at) in [("Focus", 0.352, 0.65), ("Second", 0.694, 1.22)] {
        b.edge(k, tag, phase, 0.09, h * 0.05, c);
        b.blow(k, tag, phase, at, h * 0.36, false, Spray::Blood);
        let p = b.tip_at(tag, phase);
        for i in 0..3 {
            let i = i as f32;
            b.gash(k, p, s - at - i * 0.02, h * 0.42, 0.4 - 0.4 * i, (i - 1.) * 0.4, i * 3.7 + at)
        }
    }
    // The second head tears sideways and does not let go at once.
    let p = b.tip_at("Second", 0.694);
    k.spray(p, (s - 1.24) / 0.6, b.forward, h * 0.8, c, 91, Spray::Blood, 56);
    k.spray(p, (s - 1.4) / 0.5, UP, h * 0.45, c, 47, Spray::Blood, 30)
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
            k.curve(&|f| track(eye, f), 0., 1., k.many(14, 6), h * 0.022, c, 0., 0.92)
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
    b.blow(k, "Focus", 0.47, to + 0.02, h * 0.42, false, Spray::Blood);
    k.debris(b.floor(b.local(0.8, 0., 0.)), h * 0.34, s - to, 29, 0.3, k.solo);
    let p = b.tip_at("Focus", 0.47);
    for i in 0..4 {
        let i = i as f32;
        b.gash(k, add(p, mul(b.side, (i - 1.5) * 0.2)), s - to - i * 0.015, h * 0.5, 0.6, 0., i * 5.1)
    }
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
/// Threads of air and light run into the throat until it gives voice.
fn inhale(b: &Body, k: &mut Kit, from: f32, to: f32) {
    let (s, h, c) = (b.s, b.h, b.tone.hue);
    let gain = ease((s - from) / 0.3) * (1. - ease((s - to) / 0.08));
    if gain <= 0.01 {
        return;
    }
    let mouth = b.tip("Focus");
    k.halo(mouth, h * 0.13 * gain, c, 1.4 * gain);
    b.shine(k, mouth, 3. * gain, h * 0.3);
    for i in 0..k.many(14, 6) {
        let i = i as f32;
        let u = (s * 1.9 + noise(i)).fract();
        let a = i * 2.399;
        let far = h * (0.35 + 0.55 * noise(i + 9.));
        let out = add(add(mouth, mul(b.forward, far)), mul(b.side, a.cos() * far * 0.8));
        let out = add(out, [0., a.sin() * far * 0.6, 0.]);
        let path = |f: f32| add(mix(out, mouth, f), mul(b.side, 0.18 * (f * 5. + a).sin() * (1. - f)));
        k.curve(&path, (u - 0.35).max(0.), u, 5, h * 0.011, ink(c, 1.5 * gain * (PI * u).sin()), 0., 0.9);
        k.vapour(path(u), h * 0.13 * (1. - u) * gain, i, 0.3 + 0.5 * u, MIST)
    }
}
/// One pulse of the wail: a standing front of sound that sweeps the fan, dust torn up under it.
fn fan(b: &Body, k: &mut Kit, e: &Contact, age: f32) {
    let u = age / 0.42;
    if u <= 0. || u >= 1.25 {
        return;
    }
    let (h, c) = (b.h, b.tone.hue);
    let half = e.arc.acos();
    let r = 0.9 + (e.r - 0.9) * (1. - (1. - sat(u)).powf(1.6));
    let dim = 1. - ease((u - 0.65) / 0.6);
    let at = |w: f32, rho: f32, y: f32| b.low(b.local(w.cos() * rho, 0., w.sin() * rho), y);
    let mouth = b.tip("Focus");
    for j in -1..=1 {
        let j = j as f32;
        let end = at(j * half * 0.62, r * 0.92, h * 0.42);
        let n = k.many(10, 5);
        k.plume(
            Sheet::Breath,
            e.time * 3. + j,
            0.35 + 0.6 * sat(u),
            ink(c, 0.6 * dim),
            n,
            &|f| mix(mouth, end, f),
            &|f| 0.12 + r * 0.42 * f,
        )
    }
    for j in 0..2 {
        let j = j as f32;
        let back = r * (1. - 0.13 * j);
        let tall = h * (0.6 + 0.3 * sat(u)) * (1. - 0.3 * j);
        let (gone, n) = (1. - dim * (1. - 0.4 * j), k.many(30, 12));
        k.strip(Sheet::Wave, e.time * 7. + j * 5.1, gone, ink(c, 1.35 - 0.4 * j), n, &|f| {
            let w = half * (2. * f - 1.) * (1. - 0.1 * j);
            let ruff = 1. + 0.03 * (w * 9. + e.time * 20.).sin();
            [at(w, back * 0.8, 0.12), at(w, back * ruff, tall)]
        })
    }
    for i in 0..k.many(14, 6) {
        let i = i as f32;
        let w = half * (2. * noise(i + e.time * 31.) - 1.);
        k.dust(at(w, r * 0.95, 0.15), 0.4 + 0.7 * u, i, 0.15 + 0.7 * sat(u), PALE);
        k.spark(at(w, r, 0.3 + noise(i) * h * 0.5), 0.09, 1.6 * dim, c, 1.6)
    }
}
/// A blade of sound in flight: a bright bow across its path, each one turned another way.
fn blade(b: &Body, k: &mut Kit, i: usize, age: f32, d: &Blades) {
    let x = 0.7 + age * d.speed;
    let spent = ease((x - d.reach + 0.6) / 1.4);
    if age < 0. || spent >= 1. {
        return;
    }
    let c = b.tone.hue;
    let mid = b.local(x, b.h * 0.4, 0.);
    let tilt = [0.75f32, -0.75, 1.5][i % 3];
    let across = add(mul(b.side, tilt.sin()), [0., tilt.cos(), 0.]);
    let wide = 0.95 + 0.35 * ease(age / 0.2);
    for j in 0..2 {
        let j = j as f32;
        let n = k.many(16, 8);
        k.strip(Sheet::Slash, i as f32 * 3.3 + j, 0.1 + 0.8 * spent, ink(c, 1.7 - 0.8 * j), n, &|f| {
            let v = 2. * f - 1.;
            let p = add(mid, mul(across, v * wide * (1. - 0.2 * j)));
            let bow = -0.75 * v * v - 0.5 * j;
            [add(p, mul(b.forward, bow - 0.55 * (1. - v * v))), add(p, mul(b.forward, bow + 0.12))]
        })
    }
    for v in [-1., 0., 1.] {
        let p = add(mid, mul(across, v * wide * 0.8));
        let tail = add(p, mul(b.forward, -x.min(2.6)));
        k.curve(&|f| mix(p, tail, f), 0., 1., 4, 0.05, ink(c, 1.1 * (1. - spent)), 0., 0.9)
    }
    k.dust(b.low(b.local(x, 0., 0.), 0.1), 0.7, i as f32 + 5., 0.3, PALE);
    b.shine(k, mid, 3. * (1. - spent), 1.)
}
/// A ring of sound running out along the ground, broken along its length, with a low curtain on it.
pub fn front(k: &mut Kit, p: P3, u: f32, reach: f32, c: Hue, gain: f32) {
    if u <= 0. || u >= 1. {
        return;
    }
    let r = reach * (1. - (1. - u).powf(2.2));
    let dim = (1. - ease((u - 0.55) / 0.45)) * gain;
    let land = k.heights.clone();
    let spot = |w: f32, rho: f32, y: f32| {
        let (x, z) = (p[0] + w.cos() * rho, p[2] + w.sin() * rho);
        [x, land.floor(x, z) + y, z]
    };
    let parts = k.many(7, 4);
    for i in 0..parts {
        let e = i as f32;
        let a = e / parts as f32 * TAU + 0.3 * noise(e + reach);
        let span = TAU / parts as f32 * (1.02 + 0.1 * noise(e + 4.));
        k.strip(Sheet::Wave, e * 2.7 + reach, 1. - dim, ink(c, 1.25), k.many(14, 8), &|f| {
            let tall = 0.95 * (1. - 0.6 * u) * (1. + 0.16 * (f * 9. + e).sin());
            [spot(a + span * f, (r - 0.5 - 0.3 * u).max(0.), 0.07), spot(a + span * f, r, tall)]
        })
    }
    for i in 0..k.many(18, 7) {
        let e = i as f32;
        let w = e * 2.399 + reach;
        k.dust(spot(w, r, 0.12), 0.35 + 0.6 * u, e, 0.15 + 0.75 * u, [0.19, 0.16, 0.18]);
        if i % 2 == 1 {
            k.spark(spot(w, r, 0.25 + 0.5 * noise(e)), 0.09, 1.7 * dim, c, 1.7)
        }
    }
}
pub fn wail(b: &Body, k: &mut Kit) {
    inhale(b, k, 0.15, 1.02);
    for e in &b.act.events {
        fan(b, k, e, b.s - e.time + 0.06)
    }
}
pub fn sever(b: &Body, k: &mut Kit, d: &Blades) {
    for (i, at) in d.leave.iter().enumerate() {
        let near = 1. - sat((b.s - at + 0.05).abs() / 0.14);
        b.prime(k, if i % 2 == 1 { "RWrist" } else { "LWrist" }, near, b.h * 0.14);
        blade(b, k, i, b.s - at, d)
    }
}
pub fn dirge(b: &Body, k: &mut Kit) {
    inhale(b, k, 0.1, 0.98);
    let p = b.floor(b.root);
    for e in &b.act.events {
        front(k, p, (b.s - e.time + 0.1) / 0.5, e.r, b.tone.hue, 1.)
    }
}
/// The siren's last cry, out of the falling body.
pub fn cry(k: &mut Kit, at: P3, s: f32, reach: f32, c: Hue) {
    let heart = add(at, [0., 1.7, 0.]);
    if s < 0.7 {
        k.halo(heart, 0.9, c, 2.4 * (-s * 5.).exp())
    }
    k.spray(heart, s / 0.6, UP, 2.6, c, 5, Spray::Spark, 60);
    front(k, at, s / 0.42, reach, c, 1.);
    front(k, at, (s - 0.14) / 0.42, reach * 0.84, c, 0.7)
}
