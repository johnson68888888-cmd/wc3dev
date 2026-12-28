//! The corpse king: rotten ground breaks under his fists and bile stands in the cracks, plague pours out of his throat,
//! and when he is dying the earth dies round him. The web game's scar/king-scars and king-nova.
use super::{super::storm::Figure, aura::Mood, body::Body, kit::*};
use crate::deeds::{
    horde::{Verse, Wound},
    show::{
        dice,
        storm::{P3, TAU, add, cross, less, mul, unit},
    },
};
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
fn rare(i: i32, k: i32) -> f32 {
    dice(i, k).powf(2.5)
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
#[allow(clippy::too_many_arguments)]
fn slab(k: &mut Kit, p: P3, turn: f32, wide: f32, high: f32, up: f32, lean: f32, heat: f32, seed: i32) {
    plate(k, p, turn, [wide, high], up, lean, mul(SEAM, heat), seed)
}
#[allow(clippy::too_many_arguments)]
fn plate(k: &mut Kit, p: P3, turn: f32, [wide, high]: [f32; 2], up: f32, lean: f32, seam: Hue, seed: i32) {
    if up <= 0.01 {
        return;
    }
    let y = k.floor(p[0], p[2]) - high * 0.6 + high * 0.86 * up;
    let size = [wide * (1. + 0.7 * dice(seed, 91)), high * 0.9, wide * (0.6 + 0.4 * dice(seed, 92))];
    let roll = (dice(seed, 93) - 0.5) * 0.7;
    // Cold rock still tells the shader that it is lit from within, or it would change its shade as it cools.
    k.seam = seam.map(|v| v.max(0.006));
    let glow = seam.into_iter().fold(0., f32::max).min(1.);
    k.put(Stone::Basalt, [p[0], y, p[2]], size, turn, lean * up, roll, glow);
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
    k.plume(Sheet::Wave, seed as f32, 0.2 + 0.8 * u, ink(BILE, 1.6), 7, &path, &|f| high * (0.13 + 0.2 * f));
    k.plume(Sheet::Tongue, seed as f32 + 5., u, ink(ROT, 0.42 * (1. - u)), 6, &path, &|f| high * (0.2 - 0.1 * f));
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
pub fn scar(k: &mut Kit, v: &Verse, age: f32) {
    let p = [v.p.0, k.floor(v.p.0, v.p.1) + 0.05, v.p.1];
    let seed = ((v.p.0 * 7. + v.p.1 * 13.).round().abs() as i32 + v.at as i32) % 89;
    match Wound::of(v.n) {
        Wound::Slam => slam(k, p, v.reach, age, seed),
        Wound::Echo => echo(k, p, v.reach, age, seed),
        Wound::Nova => nova(k, p, v.reach, age, seed),
        Wound::Call => graves(k, p, v.yaw, v.reach, age, seed),
    }
}
fn slam(k: &mut Kit, p: P3, r: f32, age: f32, seed: i32) {
    let (down, cool) = (sunk(age), (-age * 1.7).exp());
    k.strike(p[0], p[2], r * 0.95, DRY, 1. - down);
    k.jolt([p[0], p[2], 0.75 * (-age * 7.).exp()]);
    k.light(add(p, [0., 1.1, 0.]), LAMP, 46. * (-age * 3.2).exp() + 3. * (1. - down), r * 2.6);
    k.spill(p, r * 0.62, seed as f32, age, 1. - down, mul(BILE, 0.5), 9);
    k.fault(p, age * 0.62, r * 1.02, VEIN, seed as f32);
    // Broken plates, small ones everywhere, great ones at the rim, high on some sides and open on others.
    for i in 0..k.many(46, 20) {
        let id = i + seed * 73;
        let turn = i as f32 * 2.4 + dice(id, 1) * 0.9;
        let far = r * (0.24 + 0.68 * dice(id, 2).sqrt());
        let size = rare(id, 3);
        let up = heave((age - far * 0.022) / 0.17) * (1. - down);
        let q = k.around(p, turn, far, 0.);
        slab(k, q, turn, 0.24 + 0.85 * size, 0.4 + 1.1 * size, up, 0.4 + 0.7 * dice(id, 4), cool, id)
    }
    for i in 0..k.many(17, 9) {
        let id = i + seed * 17;
        let turn = (i as f32 + 0.9 * dice(id, 5)) / 17. * TAU;
        let surge = 0.5 + 0.5 * (turn * 2. + seed as f32).sin() * (turn * 3. + 2.1).sin();
        if surge < 0.28 {
            continue;
        }
        let q = k.around(p, turn, r * (0.68 + 0.24 * dice(id, 6)), 0.);
        let up = heave((age - 0.03 - 0.06 * dice(id, 7)) / 0.2) * (1. - down);
        let high = 0.8 + 2.4 * surge * rare(id, 8);
        slab(k, q, turn, 0.4 + 0.3 * high, high, up, 0.5, 1.2 * cool, id);
        if i % 3 == 0 {
            gush(k, q, age - 0.05, 1.3 + 2.2 * surge, id)
        }
    }
    gush(k, p, age, 3.6, seed);
    gush(k, add(p, [0.6, 0., 0.4]), age - 0.06, 2.7, seed + 3);
    k.debris(p, r * 1.05, age, seed, 0., true);
    k.spray(p, age / 0.8, [0., 0.4, 0.], r * 1.5, ROT, seed, Spray::Venom, 60);
    k.spray(p, age / 0.55, [0., 0.6, 0.], r * 1.2, PALE, seed + 7, Spray::Spark, 22);
    k.billow(p, age, r * 1.25, SOIL);
    reek(k, p, r, age - 0.2, 12, seed)
}
/// The ground gives a second time outside the first break. It bursts at uneven places on its way out.
fn echo(k: &mut Kit, p: P3, r: f32, age: f32, seed: i32) {
    let inner = r * 0.6;
    let (run, down) = (r - inner, sunk(age + 0.35));
    k.jolt([p[0], p[2], 0.42 * (-age * 6.).exp()]);
    for i in 0..k.many(64, 30) {
        let id = i + seed * 59;
        let turn = (i as f32 + (dice(id, 21) - 0.5) * 1.4) * 2.399;
        let far = inner + 0.2 + (run - 0.5) * dice(id, 22);
        let own = age - (far - inner) / run * 0.26 - 0.05 * dice(id, 23);
        if own <= 0. {
            continue;
        }
        let surge = 0.5 + 0.5 * (turn * 2. + seed as f32).sin() * (turn * 3. + 1.3).sin();
        let size = rare(id, 24) * (0.35 + surge);
        let q = k.around(p, turn, far, 0.);
        let up = heave(own / 0.16) * (1. - down);
        let heat = 1.1 * (-own * 1.8).exp();
        slab(k, q, turn, 0.24 + 0.85 * size, 0.4 + 1.6 * size, up, 0.4 + 0.6 * dice(id, 25), heat, id);
        if i % 5 == 0 && surge > 0.3 {
            gush(k, q, own, 1.1 + 2.2 * surge, id);
            k.debris(q, 0.9, own, id % 97, 0., i % 10 == 0)
        }
    }
    for i in 0..5 {
        let q = k.around(p, i as f32 * 1.26 + seed as f32, inner + run * 0.5, 0.);
        k.strike(q[0], q[2], run * 0.75, DRY, 1. - down)
    }
    k.billow(p, age - 0.05, r * 1.1, SOIL);
    k.light(add(p, [0., 0.8, 0.]), LAMP, 26. * (-age * 3.5).exp(), r * 1.7);
    reek(k, p, r, age, 8, seed + 5)
}
/// Everything to the rim cracks, in clumps, and lets go of what lived in it: torn strands of soul shoot up.
fn nova(k: &mut Kit, p: P3, r: f32, age: f32, seed: i32) {
    const RUN: f32 = 0.42;
    let down = sunk(age);
    k.jolt([p[0], p[2], 1. * (-age * 4.5).exp()]);
    k.light(add(p, [0., 2.4, 0.]), DOOM_LAMP, 120. * (-age * 3.).exp() + 5. * (1. - down), r * 1.7);
    for i in 0..9 {
        let q = k.around(p, i as f32 * 2.399, r * 0.34 * (i as f32).sqrt(), 0.);
        let own = age - i as f32 * 0.045;
        if own > 0. {
            k.strike(q[0], q[2], r * 0.34, DRY, 1. - down)
        }
    }
    // One great break runs from under him to the rim; lesser ones branch off where it bends.
    k.fault(p, age * 0.5, r * 0.98, DOOM_VEIN, seed as f32);
    k.fault(p, age * 0.62, r * 0.6, DOOM_VEIN, seed as f32 + 1.1);
    for i in 0..3 {
        let id = i + seed * 5;
        let own = age - 0.16 - 0.05 * i as f32;
        if own > 0. {
            let q = k.around(p, i as f32 * 2.1 + dice(id, 66), r * (0.45 + 0.2 * dice(id, 67)), 0.);
            k.fault(q, own * 0.6, r * (0.2 + 0.16 * dice(id, 68)), DOOM_VEIN, id as f32)
        }
    }
    for i in 0..k.many(120, 56) {
        let id = i + seed * 173;
        let turn = i as f32 * 2.39996 + dice(id, 61) * 0.6;
        let far = r * (0.12 + 0.86 * ((i as f32 + dice(id, 62)) / k.many(120, 56) as f32).sqrt()).min(0.97);
        let own = age - far / r * RUN - 0.06 * dice(id, 63);
        if own <= 0. {
            continue;
        }
        let surge = 0.5 + 0.5 * (turn * 3. + far * 0.6).sin() * (turn * 2. + seed as f32).sin();
        let size = rare(id, 64) * (0.3 + surge);
        let q = k.around(p, turn, far, 0.);
        let up = heave(own / 0.18) * (1. - down);
        let heat = 1.2 * (-own * 1.5).exp();
        let shape = [0.3 + 1.25 * size, 0.45 + 2.3 * size];
        plate(k, q, turn, shape, up, 0.35 + 0.6 * dice(id, 65), mul(DOOM_SEAM, heat), id);
        if i % 6 == 1 {
            wrung(k, q, own - 0.05, 3.4 + 4.6 * surge, id, [DOOM, DOOM_PALE])
        }
        if i % 11 == 3 {
            k.debris(q, 1.3, own, id % 97, 0., true)
        }
    }
    let front = r * sat(age / RUN);
    for i in 0..if age < RUN + 0.3 { k.many(46, 22) } else { 0 } {
        let n = i as f32;
        let q = k.around(p, n * 2.399, front * (0.9 + 0.12 * noise(n)), 0.3 + 0.7 * noise(n + 3.));
        k.dust(q, 1.6 + 1.4 * noise(n + 8.), n, sat(age / (RUN + 0.3)), ASH)
    }
    k.billow(p, age, r * 1.08, ASH);
    verdict(k, p, r, age, seed)
}
/// The eye sinks into him while bolts leap from it all over the broken field.
fn verdict(k: &mut Kit, p: P3, r: f32, age: f32, seed: i32) {
    let t = age / 1.64;
    let left = 1. - (1.32 * t).powi(3);
    if left <= 0. {
        return;
    }
    let eye = add(p, [0., EYE.0 - (t * 1.35).min(1.).powi(4) * 5.4, 0.]);
    k.doom(eye, EYE.1 * left, 1.);
    let beat = (age * 16.).floor() as i32;
    for i in 0..k.many(6, 3) {
        let n = beat + i * 13 + seed;
        let turn = i as f32 * TAU / 6. + 0.7 * dice(n, 71) + i as f32;
        let q = k.around(p, turn, r * (0.35 + 0.58 * dice(n, 72)), 0.05);
        let glow = (0.6 + 0.4 * dice(n, 74)) * left;
        fork(k, eye, q, n, 0.15, glow);
        k.halo(add(q, [0., 0.3, 0.]), 0.8, DOOM, 0.9 * glow);
        for j in 0..k.many(4, 1) {
            let a = turn + j as f32 * 1.7 + dice(n, 75) * 2.;
            let run = k.around(q, a, 0.9 + 1.7 * dice(n + j, 76), 0.06);
            fork(k, q, run, n * 5 + j, 0.05, glow * 0.8)
        }
    }
}
/// A bolt from `a` to `b` that is another one the next moment: a thin white heart in a violet breath, with limbs.
fn fork(k: &mut Kit, a: P3, b: P3, seed: i32, wide: f32, power: f32) {
    let long = far(a, b);
    let way = unit(less(b, a));
    let (x, y) = (beside(way), cross(way, beside(way)));
    let bend = |f: f32| {
        let mut p = mix(a, b, f);
        for (step, share) in [(3., 0.1), (7., 0.055), (17., 0.026), (41., 0.011)] {
            let at = f * step;
            let (n, u) = (at.floor() as i32 + step as i32 * 31, at.fract());
            let side = |c: i32| (dice(seed + n, c) * (1. - u) + dice(seed + n + 1, c) * u - 0.5) * 2.;
            let gain = long * share * (f * PI).sin().max(0.).sqrt();
            p = add(p, add(mul(x, side(81) * gain), mul(y, side(82) * gain)))
        }
        p
    };
    let n = k.many(26, 12);
    k.curve(&bend, 0., 1., n, wide * 3.6, ink(DOOM, 0.28 * power), 0., 0.35);
    k.curve(&bend, 0., 1., n, wide, ink(DOOM, 1.5 * power), 0., 0.3);
    k.curve(&bend, 0., 1., n, wide * 0.36, ink([1.5, 1.3, 2.1], power), 0., 0.3);
    if wide < 0.1 {
        return;
    }
    for i in 0..k.many(3, 1) {
        let root = bend(0.25 + 0.5 * dice(seed + i, 83));
        let out = add(mul(x, dice(seed + i, 84) - 0.5), add(mul(y, dice(seed + i, 85) - 0.5), mul(way, 0.7)));
        fork(
            k,
            root,
            add(root, mul(unit(out), long * (0.16 + 0.2 * dice(seed + i, 86)))),
            seed + i * 7 + 3,
            0.055,
            power * 0.6,
        )
    }
}
/// One strand of life wrung out of the ground.
fn soul(k: &mut Kit, p: P3, age: f32, high: f32, seed: i32) {
    wrung(k, p, age, high, seed, [ROT, PALE])
}
fn wrung(k: &mut Kit, p: P3, age: f32, high: f32, seed: i32, [deep, pale]: [Hue; 2]) {
    let u = age / (0.75 + 0.5 * dice(seed, 41));
    if !(0. ..1.).contains(&u) {
        return;
    }
    let (turn, spin) = (dice(seed, 42) * TAU, 2.5 + 2. * dice(seed, 43));
    let head = high * (1. - (1. - u).powi(3));
    let path = |f: f32| {
        let y = head * (1. - 0.75 * f);
        let a = turn + spin * (y / high) + u * 2.;
        let w = 0.35 * (y / high) + 0.05;
        add(p, [a.sin() * w, y, a.cos() * w])
    };
    let c = ink(pale, 1.2 * (1. - u) * sat(u * 8.));
    k.plume(Sheet::Breath, seed as f32, 0.2 + 0.6 * u, ink(deep, 0.8 * (1. - u)), 9, &path, &|f| 0.42 * (1. - 0.6 * f));
    k.curve(&path, 0., 1., 10, 0.07, c, 0., 0.95);
    k.spark(path(0.), 0.2, 1.4 * (1. - u), pale, 1.4)
}
/// Four graves burst round him, and his guard climbs out.
fn graves(k: &mut Kit, p: P3, yaw: f32, r: f32, age: f32, seed: i32) {
    for i in 0..4 {
        let turn = yaw + i as f32 * TAU / 4.;
        let q = k.around(p, turn, r, 0.05);
        let own = age - 0.05 * i as f32;
        if own < 0. {
            continue;
        }
        let id = seed + i * 23;
        k.strike(q[0], q[2], 1.25, DRY, 1. - sunk(own));
        for j in 0..k.many(13, 7) {
            let n = j + id * 7;
            let a = j as f32 * TAU / 13. + dice(n, 51);
            let s = k.around(q, a, 0.95 + 0.35 * dice(n, 52), 0.);
            let high = 0.6 + 1.1 * rare(n, 53);
            slab(
                k,
                s,
                a,
                0.3 + 0.35 * dice(n, 54),
                high,
                heave(own / 0.2) * (1. - sunk(own)),
                0.75,
                (-own * 1.4).exp(),
                n,
            )
        }
        k.debris(q, 1.5, own, id, 0., true);
        gush(k, q, own, 2.6, id);
        reek(k, q, 1.5, own, 6, id);
        soul(k, add(q, [0.3, 0., 0.2]), own, 3.2, id);
        soul(k, add(q, [-0.3, 0., -0.1]), own - 0.12, 2.6, id + 1);
        k.light(add(q, [0., 0.7, 0.]), LAMP, 14. * (-own * 2.).exp(), 4.5)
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
            k.curve(&path, 0., 1., 9, 0.055 + 0.05 * dice(n, 16), c, 0., 0.94);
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
        k.put(Stone::Clod, q, [s, s * 0.8, s], n + hop * 4., n, 0.4, 0.)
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
        slab(k, q, turn, 0.45 + 0.7 * rare(i, 82), 0.6 + 1.1 * rare(i, 83), up, 0.75, (-own * 2.).exp(), i + 300);
        let q2 = add(q, mul(b.side, -off * 0.7));
        slab(k, q2, turn + 1.9, 0.35 + 0.4 * dice(i, 84), 0.45, up, 0.9, 0.4 * (-own * 2.).exp(), i + 500);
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
        k.put(Stone::Basalt, q, [s, s * 1.2, s * 0.9], a, u * 3. + i as f32, u * 2., 0.5 * lift);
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
            k.curve(&path, 0., 1., 12, 0.1, ink(DOOM_PALE, 0.9 * u), 0., 0.95)
        }
    }
}
/// What rots on him by itself: the heart of bile in his belly and the light in his throat, slime that drips from his
/// hands, a little breath of the dead, a few flies, and ground that sours round his feet. All of it grows with his rage.
pub fn idle(k: &mut Kit, fig: &Figure, h: f32, m: &Mood, stage: u32) {
    let alive = if m.clip == 4 { 1. - ease((m.t - 0.12) / 0.5) } else { 1. };
    if alive <= 0.01 || !fig.has("Belly") {
        return;
    }
    let on = |name: &str| fig.on(name).unwrap_or(fig.p);
    let rage = 1. + 0.38 * (stage.max(1) - 1) as f32;
    let t = k.time;
    let (belly, crown, head) = (on("Belly"), on("Crown"), on("Head"));
    let beat = 0.72 + 0.28 * (t * 2.6 * rage).sin().max(0.).powi(2);
    k.light(add(belly, [0., 0.2, 0.]), LAMP, 5.5 * beat * rage * alive, 5.5);
    k.halo(belly, h * 0.1, ROT, 0.3 * beat * rage * alive);
    k.halo(head, h * 0.035, ROT, 0.3 * beat * alive);
    for i in 0..k.many(3, 2) {
        let n = i as f32;
        let u = (t * (0.9 + 0.3 * noise(n)) + noise(n + 4.)).fract();
        let q = add(crown, [(n * 2.4).sin() * h * 0.045, -h * 0.015, (n * 2.4).cos() * h * 0.045]);
        k.tongue(
            q,
            h * (0.035 + 0.03 * noise(n + 7.)) * rage,
            h * 0.02,
            u,
            n + (t * 0.9).floor(),
            ink(ROT, 0.45 * alive),
            [0.; 3],
        )
    }
    for (j, name) in ["HandR", "HandL", "Belly", "ArmR", "ArmL"].into_iter().enumerate() {
        let life = 1.15 + 0.23 * j as f32;
        let run = t / life + 0.37 * j as f32;
        drip(k, on(name), run.fract(), life, h * 0.013 * alive, j as f32 + run.floor())
    }
    for i in 0..k.many(4, 2) {
        // Breath and the steam of the carcass.
        let n = i as f32;
        let u = (t * (0.32 + 0.16 * noise(n)) + noise(n + 2.)).fract();
        let p = if i % 3 == 0 { head } else { mix(on("Hip"), on("Chest"), noise(n + 5.)) };
        let a = n * 2.4 + t * 0.3;
        let q = add(p, [a.sin() * h * (0.09 + 0.1 * u), h * 0.24 * u, a.cos() * h * (0.09 + 0.1 * u)]);
        gas(k, q, h * (0.05 + 0.1 * u) * alive, n, 0.35 + 0.65 * u, 0.6)
    }
    for i in 0..k.many(9, 4) {
        let n = i as f32;
        let w = t * (2.1 + 1.9 * noise(n)) + n * 2.4;
        let r = h * (0.16 + 0.17 * noise(n + 3.) + 0.05 * (w * 1.7).sin());
        let y = h * (0.45 + 0.42 * noise(n + 6.)) + h * 0.05 * (w * 2.3 + n).sin();
        let q = [fig.p[0] + w.sin() * r, fig.p[1] + y, fig.p[2] + w.cos() * r];
        k.drop(q, h * 0.0052 * alive, 0.1, [0.012, 0.014, 0.008])
    }
    let foot = [fig.p[0], k.floor(fig.p[0], fig.p[2]) + 0.05, fig.p[2]];
    for i in 0..k.many(7, 4) {
        // Low reek creeps out from under him, thicker on one side than on the other.
        let n = i as f32;
        let u = (t * (0.2 + 0.1 * noise(n)) + noise(n + 8.)).fract();
        let a = n * 2.399 + 0.5 * u;
        let q = k.around(foot, a, h * (0.1 + 0.42 * u * (0.7 + 0.6 * noise(n + 1.))), 0.22 + 0.25 * u);
        gas(k, q, h * (0.06 + 0.08 * u) * alive, n + 30., 0.35 + 0.65 * u, 0.6)
    }
    for i in 0..k.many(3, 2) {
        // Blisters of bile swell in the soil and break.
        let n = i as f32;
        let run = t * (0.42 + 0.2 * noise(n)) * rage + noise(n + 3.);
        let (u, own) = (run.fract(), n * 7. + run.floor());
        let q = k.around(foot, own * 2.4, h * (0.12 + 0.24 * noise(own)), 0.02);
        if u < 0.6 {
            k.drop(q, h * 0.03 * ease(u / 0.6) * alive, 0.05, [0.3, 0.46, 0.03])
        } else {
            gush(k, q, (u - 0.6) * 1.1, h * 0.13 * alive, own as i32 % 89)
        }
        k.spark(q, h * 0.03, 0.3 * alive * ease(u / 0.6) * ease((1. - u) / 0.3), ROT, 1.)
    }
}
fn drip(k: &mut Kit, p: P3, u: f32, life: f32, size: f32, seed: f32) {
    const HANG: f32 = 0.42;
    let c = [0.3, 0.46, 0.03];
    if u < HANG {
        let s = ease(u / HANG);
        return k.fling([p[0], p[1] - size * 2. * s, p[2]], [0., -1., 0.], size * (0.4 + 0.6 * s), 1. + 1.6 * s, c);
    }
    let secs = (u - HANG) * life;
    let floor = k.floor(p[0], p[2]);
    let y = p[1] - 4.9 * secs * secs;
    if y > floor + 0.05 {
        return k.fling([p[0], y, p[2]], [0., -1., 0.], size * 0.85, 3., c);
    }
    let since = secs - ((p[1] - floor).max(0.) / 4.9).sqrt();
    k.spill([p[0], floor, p[2]], size * 9., seed, since, 1. - ease(since / 0.4), BILE, 3)
}
