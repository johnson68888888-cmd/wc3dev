//! The plain blows: claws, jaws and heavy arms after melee.mjs, and shots after ranged, missiles and burst.
use super::{body::Body, kit::*};
use crate::deeds::show::storm::{P3, TAU, add, less, mul, unit};
use std::f32::consts::PI;

pub fn draw(b: &Body, k: &mut Kit) {
    match b.kin.id.as_str() {
        "U02" | "U05" | "U06" | "E06" | "F04" => shot(b, k),
        "U01" | "E02" | "F02" | "F08" => heavy(b, k),
        _ => claws(b, k),
    }
}
fn claws(b: &Body, k: &mut Kit) {
    let (worm, claw, bat) = (b.is("U04"), b.is("S02"), b.is("U03"));
    let dragon = b.is("F06");
    let bite = b.is("E04") || b.is("S04") || dragon;
    let hit = if worm {
        0.45
    } else if dragon {
        0.448
    } else {
        0.46
    };
    let r =
        b.h * if bite {
            0.354
        } else if worm {
            0.435
        } else {
            0.322
        } * b.force();
    let age = (b.t - hit) * b.duration;
    let long = if claw {
        0.075
    } else if bite {
        0.04
    } else {
        0.062
    };
    let wide = b.h * if bite { 0.03 } else { 0.07 };
    b.edge(k, "Focus", hit, long, wide, b.tone.hue);
    if worm {
        b.edge(k, "Second", hit, long, wide, b.tone.hue)
    }
    let kind = if worm {
        Spray::Hot
    } else if bat {
        Spray::Feather
    } else {
        Spray::Blood
    };
    b.impact(k, "Focus", hit, r, worm, kind);
    let p = b.tip_at("Focus", hit);
    if age >= 0. && (bite || claw || bat) {
        for i in 0..if bite { 2 } else { 3 } {
            let n = i as f32;
            let (lean, off) =
                if bite { (if i > 0 { -0.35 } else { 0.35 }, (n - 0.5) * 0.72) } else { (0.55, (n - 1.) * 0.36) };
            b.gash(k, p, age - n * 0.018, r * 1.15, lean, off, n * 3.7 + hit * 9.)
        }
    }
    if bite {
        k.debris(b.floor(add(p, mul(b.forward, -r * 0.67))), r * 0.883, age, 48, 0.43, false)
    }
}
fn heavy(b: &Body, k: &mut Kit) {
    let (axe, mace) = (b.is("E02"), b.is("F02"));
    let (tag, hit) = if axe {
        ("Edge", 0.455)
    } else if mace {
        ("Edge", 0.471)
    } else {
        ("Focus", 0.468)
    };
    let r = b.h * 0.203;
    if !b.is("U01") {
        let p = b.tip(tag);
        let prime = bell(b.t, 0.061, hit - 0.158, hit - 0.111, hit + 0.025);
        b.prime(k, tag, prime * b.force(), r * 0.58);
        b.shine(k, p, prime * 1.961, r * 0.66)
    }
    let (long, hold, after) =
        if axe { (0.085, Some("Grip"), 0.04) } else { (0.062, mace.then_some("MaceGrip"), 0.012) };
    b.edge_of(k, tag, hit, long, b.h * 0.066, b.tone.hue, hold, after);
    let rot = b.is("F08");
    let kind = if rot {
        Spray::Venom
    } else if axe || mace {
        Spray::Hot
    } else {
        Spray::Blood
    };
    b.impact(k, tag, hit, if mace { r * 1.35 } else { r }, mace, kind);
    let struck = (b.t - hit) * b.duration;
    if struck < 0. {
        return;
    }
    if !axe {
        let wet = if rot { 0.3 } else { 0.05 };
        k.debris(b.floor(b.local(b.h * 0.24, 0., b.h * 0.07)), b.h * 0.17, struck, 71, wet, k.solo);
        if rot {
            burst(b, k, b.tip_at(tag, hit), struck)
        }
        return;
    }
    // The level cut never meets the ground: blood is flung on along the path of the blade.
    let p = b.tip_at(tag, hit);
    let path = unit(less(b.tip_at(tag, hit + 0.008), b.tip_at(tag, hit - 0.008)));
    let on = unit(add(path, mul(b.forward, 0.5)));
    k.spray(p, struck / 0.4, on, b.h * 0.4, b.tone.hue, 29, Spray::Blood, 40);
    k.spray(p, struck / 0.3, path, b.h * 0.3, b.tone.hue, 53, Spray::Blood, 22)
}

/// Rot bursts through on the far side of the fist.
fn burst(b: &Body, k: &mut Kit, p: P3, struck: f32) {
    let (u, h) = (struck / 0.3, b.h);
    if u >= 1. {
        return;
    }
    let long = h * (0.16 + 0.26 * ease(u * 1.6));
    let line = |f: f32| add(add(p, mul(b.forward, long * f)), [0., -long * 0.16 * f * f, 0.]);
    let n = k.many(12, 5);
    k.plume(Sheet::Breath, 5.7, 0.1 + 0.85 * u, ink(b.tone.hue, 0.95), n, &line, &|f| h * (0.035 + 0.17 * f));
    for i in 0..k.many(9, 3) {
        let i = i as f32;
        let f = noise(i + 3.);
        let q = add(line(f * (0.6 + 0.5 * u)), mul(b.side, (noise(i + 9.) - 0.5) * h * 0.13 * f));
        k.vapour(q, h * (0.035 + 0.07 * u) * (1. - u * 0.5), i + 5., 0.15 + 0.8 * u, [0.15, 0.235, 0.03])
    }
}

#[derive(Clone, Copy, PartialEq)]
enum Shot {
    Gas,
    Wail,
    Ghost,
    Thread,
}
const RELEASE: f32 = 0.383;
const HIT: f32 = 0.703;
struct Flight {
    of: Shot,
    from: P3,
    to: P3,
    side: P3,
    cast: bool,
}
impl Flight {
    fn at(&self, f: f32, lane: f32) -> P3 {
        let lift = (PI * f).sin();
        let high = match self.of {
            Shot::Gas => {
                if self.cast {
                    2.77
                } else {
                    1.56
                }
            }
            Shot::Ghost => 0.83 * (f * 5.).sin(),
            _ => 0.071,
        };
        let off = match self.of {
            Shot::Ghost => 0.5 * (f * 6. + lane).sin(),
            Shot::Thread => 0.074 * lane,
            _ => 0.,
        };
        let p = add(mix(self.from, self.to, f), mul(self.side, lift * off));
        [p[0], p[1] + lift * high, p[2]]
    }
}
/// A shot from the charge in its hands to what its hit leaves.
pub fn shot(b: &Body, k: &mut Kit) {
    let of = match b.kin.id.as_str() {
        "U02" => Shot::Gas,
        "E06" => Shot::Wail,
        "U06" => Shot::Ghost,
        _ => Shot::Thread,
    };
    let cast = b.act.clip > 0;
    let r = b.force()
        * match of {
            Shot::Gas => 1.48,
            Shot::Wail => 1.76,
            _ => 1.37,
        };
    let mut to = b.floor(b.local(b.reach, 0.07, 0.));
    to[1] += match of {
        Shot::Gas => 0.,
        Shot::Wail => 1.07,
        _ => 0.88,
    };
    let hand = b.tip("Focus");
    let charge = bell(b.t, 0.044, RELEASE - 0.03, RELEASE, RELEASE + 0.064);
    b.prime(k, "Focus", charge * 1.11, r * 0.86);
    b.shine(k, hand, charge * 3.2, r * 0.8);
    if of == Shot::Thread && cast && b.t < RELEASE + 0.06 {
        knots(b, k, hand, charge)
    }
    if of == Shot::Ghost && cast {
        summon(b, k, charge)
    }
    let way = Flight { of, from: b.tip_at("Focus", RELEASE), to, side: b.side, cast };
    let dt = (b.t - RELEASE) / (HIT - RELEASE);
    if (0. ..1.11).contains(&dt) {
        fly(b, k, &way, dt, r)
    }
    let age = (b.t - HIT) * b.duration;
    if age >= 0. {
        land(b, k, &way, age, r, hand)
    }
}
/// Threads from every hand run together in the needle.
fn knots(b: &Body, k: &mut Kit, hand: P3, charge: f32) {
    let c = b.tone.hue;
    for (j, name) in ["L0Wrist", "L1Wrist", "L2Wrist", "R2Wrist", "R0Wrist"].iter().enumerate() {
        let p = b.tip(name);
        let turn = j as f32 * 4. + b.t * 2.5;
        let path = |u: f32| {
            let s = (PI * u).sin();
            let a = add(mix(p, hand, u), mul(b.side, 0.23 * s * turn.cos()));
            [a[0], a[1] + s * (0.41 * turn.sin() - 0.12), a[2]]
        };
        k.curve(&path, 0., 1., k.many(8, 2), 0.031, ink(c, 0.749 * charge), 0., 0.4);
        k.spark(p, 0.16, charge * 1.23, c, 1.)
    }
}
fn summon(b: &Body, k: &mut Kit, charge: f32) {
    for (j, name) in ["RWrist", "LWrist"].iter().enumerate() {
        let p = b.tip(name);
        for i in 0..14 {
            let i = i as f32;
            let u = (noise(i + j as f32 * 37.) + b.t * 3.1).fract();
            let a = i + b.t * 8.;
            let q = add(p, [0.23 * a.sin(), u * 0.47, 0.28 * a.cos()]);
            k.vapour(q, 0.45 * charge, i, u, [0.12, 0.414, 0.387]);
            k.spark(q, 0.096, charge, b.tone.hue, 1.)
        }
    }
}
fn fly(b: &Body, k: &mut Kit, way: &Flight, dt: f32, r: f32) {
    let c = b.tone.hue;
    let end = sat(dt);
    let q = way.at(end, 0.);
    let tail = (dt - if way.of == Shot::Gas { 0.27 } else { 0.36 }).max(0.);
    let u = 1. - ease((dt - 0.98) / 0.12);
    let power = if way.cast { 1.04 } else { 0.67 };
    if way.of != Shot::Wail {
        let wide = match way.of {
            Shot::Gas => 0.144,
            Shot::Thread => 0.052,
            _ => 0.274,
        };
        k.curve(&|f| way.at(f, 0.), tail, end, k.many(17, 5), wide * power, ink(c, 1.25 * u), 0., 0.87)
    }
    match way.of {
        Shot::Gas => gob(b, k, way, dt, u, power),
        Shot::Wail => waves(b, k, way, dt, u, power, tail),
        Shot::Thread => needle(b, k, way, dt, u, q),
        Shot::Ghost => {
            for i in 0..21 {
                let i = i as f32;
                let f = (i * 0.618 + b.t * 7.).fract();
                let p = add(way.at(sat(dt - f * 0.383), i % 3.), [0., f * 0.256, 0.]);
                k.vapour(p, 0.42 + 0.47 * f, i, f, [0.077, 0.329, 0.24]);
            }
            // What the soul leaves behind are three strands that wind round its way, not a string of beads.
            for j in 0..3 {
                let j = j as f32;
                let strand = |f: f32| {
                    let p = way.at(sat(dt - (1. - f) * 0.4), j);
                    let a = f * 5. - b.t * 26. + j * 2.1;
                    let r = 0.04 + 0.13 * (1. - f);
                    add(add(p, mul(b.side, a.sin() * r)), [0., a.cos() * r, 0.])
                };
                k.curve(&strand, 0., 1., k.many(26, 10), 0.055, ink(c, 0.95 * u), 0., 0.95)
            }
        }
    }
    if matches!(way.of, Shot::Ghost | Shot::Thread) {
        k.halo(q, if way.of == Shot::Ghost { 0.74 } else { 0.38 } * power, c, 1.84 * u)
    }
    b.shine(k, q, u * 4.67, r * 0.569)
}
fn gob(b: &Body, k: &mut Kit, way: &Flight, dt: f32, u: f32, power: f32) {
    let q = way.at(sat(dt), 0.);
    let s = 0.476 * power * u;
    k.put(Stone::Gob, [q[0], q[1] - 0.144, q[2]], [s, s * 0.92, s], 12. * dt, 6. * dt, 0.304, 0.89);
    for i in 0..11 {
        let i = i as f32;
        let f = (i * 0.618 + b.t * 9.).fract();
        let p = add(way.at(sat(dt - f * 0.209), 0.), mul(b.side, (i * 7.).sin() * f * 0.282));
        let p = [p[0], p[1] - f * f * 0.461, p[2]];
        k.drop(p, (1. - f) * 0.073 * u, f, [0.26, 0.356, 0.024]);
        k.vapour(p, 0.314 + 0.276 * f, i + 62., f, [0.174, 0.216, 0.041])
    }
}
fn needle(b: &Body, k: &mut Kit, way: &Flight, dt: f32, u: f32, q: P3) {
    let dir = unit(less(way.to, way.from));
    k.ribbon(add(q, mul(dir, -0.87)), q, 0.047, ink([1., 0.739, 0.73], u * 2.24), 0.44, 0.);
    for i in 0..6 {
        let i = i as f32;
        let l = add(way.at(sat(dt - i * 0.04), 0.), mul(b.side, 0.23 * (2. * i).sin()));
        k.spark(l, 0.081, u * 1.16, b.tone.hue, 1.7)
    }
}
/// Fronts of sound, one behind the other.
fn waves(b: &Body, k: &mut Kit, way: &Flight, dt: f32, u: f32, power: f32, tail: f32) {
    let c = b.tone.hue;
    let end = sat(dt);
    if dt < 1. {
        let run = |f: f32| tail + (end - tail) * f;
        let n = k.many(14, 5);
        k.plume(Sheet::Breath, 3.3, 0.38 + 0.4 * end, ink(c, 0.55 * u), n, &|f| way.at(run(f), 0.), &|f| {
            (0.1 + 0.62 * run(f)) * power
        })
    }
    for i in 0..if way.cast { 4 } else { 2 } {
        let n = i as f32;
        let f = dt - 0.115 * n;
        if !(0. ..=1.086).contains(&f) {
            continue;
        }
        let p = way.at(sat(f), 0.);
        let size = (0.3 + sat(f) * 1.45) * power * (1. - 0.07 * n);
        let dim = (1. - 0.17 * n) * u;
        let start = PI * 0.5 + 0.3 * (noise(n * 3. + 1.) - 0.5);
        let arc = 2.05 - 0.16 * n;
        let bow = |w: f32, rho: f32, back: f32| {
            let q = add(add(p, mul(b.side, rho * w.cos())), mul(b.forward, back));
            [q[0], q[1] + rho * w.sin() * 0.92, q[2]]
        };
        for j in 0..2 {
            let j = j as f32;
            let wide = size * (1. - 0.26 * j);
            let (gone, m) = (1. - dim * (1. - 0.45 * j), k.many(26, 8));
            k.strip(Sheet::Wave, n * 2.3 + j * 5.1, gone, ink(c, 1.35 - 0.4 * j), m, &|d| {
                let w = start + arc * (1. - 0.3 * j) * (2. * d - 1.);
                let wob = 1. + 0.022 * (w * 4. + n * 2. + b.t * 30.).sin();
                [bow(w, wide * 0.58 * wob, -size * (0.95 + 0.2 * j)), bow(w, wide * wob, -size * 0.12 * j)]
            })
        }
        for m in 0..if k.solo { 9 } else { 0 } {
            let e = m as f32;
            let w = noise(e + n * 11.) * TAU;
            let q = add(add(p, mul(b.side, size * 0.9 * w.cos())), [0., size * 0.82 * w.sin(), 0.]);
            let mist = size * (0.34 + 0.34 * noise(e));
            k.vapour(q, mist, e + 0.33, 0.18 + 0.5 * noise(e + 9.), [0.13, 0.055, 0.21]);
            if m % 3 == 0 {
                k.spark(q, 0.045 * size, dim * 1.6, c, 1.)
            }
        }
    }
}
fn land(b: &Body, k: &mut Kit, way: &Flight, age: f32, r: f32, hand: P3) {
    let c = b.tone.hue;
    let left = ease((1. - b.t) / 0.122);
    let flash = (-age * 7.5).exp();
    let at = way.to;
    k.halo(at, r, c, 2.223 * flash);
    b.shine(k, at, flash * 13., r);
    match way.of {
        Shot::Gas => {
            b.venom(k, at, age, r, left);
            k.spray(at, age / 0.482, b.forward, r * 1.51, c, 3, Spray::Venom, 51);
            k.debris(at, r * 0.8, age, 37, 0.87, false)
        }
        // The soul is drawn off to its caller.
        Shot::Ghost => {
            for i in 0..k.many(25, 8) {
                let i = i as f32;
                let f = (noise(i) + age * 1.652).fract();
                let a = i * 2.4 + b.t * 14.;
                let p = add(mix(at, hand, f), mul(b.side, (1. - f) * 0.623 * a.sin()));
                let p = [p[0], p[1] + 0.56 * (f * PI).sin() + 0.33 * a.cos(), p[2]];
                k.vapour(p, 0.66 * left, i, 0.36 + 0.54 * f, [0.131, 0.421, 0.357])
            }
            // It goes in long torn threads that wind about each other, each a little behind the last.
            for j in 0..k.many(5, 3) {
                let j = j as f32;
                let head = sat(age * 1.9 - j * 0.09);
                let tail = sat(head - 0.45);
                let thread = |f: f32| {
                    let a = f * 6. + j * 1.26 + b.t * 9.;
                    let w = 0.4 * (f * PI).sin() * (0.5 + 0.5 * noise(j + 3.));
                    let p = add(mix(at, hand, f), mul(b.side, w * a.sin()));
                    [p[0], p[1] + 0.56 * (f * PI).sin() + w * a.cos(), p[2]]
                };
                k.curve(&thread, tail, head, k.many(26, 10), 0.05, ink(c, 0.9 * left), 0., 0.95)
            }
        }
        Shot::Thread | Shot::Wail => {
            let thread = way.of == Shot::Thread;
            let kind = if thread { Spray::Blood } else { Spray::Hot };
            k.spray(at, age / 0.402, b.forward, r * 1.58, c, 64, kind, 38);
            for i in 0..if thread && way.cast { 4 } else { 0 } {
                let turn = if i % 2 == 1 { 1. } else { -1. };
                let dir = add(mul(b.side, turn), [0., if i < 2 { 0.68 } else { -0.48 }, 0.]);
                let (p, q) = (add(at, mul(dir, 0.736 * left)), add(at, mul(dir, -0.544 * left)));
                k.ribbon(p, q, 0.03, ink(c, 1.652 * left), 0., 0.)
            }
            if !thread {
                k.debris(b.floor(at), r, age, 27, 0., false)
            }
        }
    }
}
