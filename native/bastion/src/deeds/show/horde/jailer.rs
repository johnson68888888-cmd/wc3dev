//! The jailer of the broken shackle: a fist that bursts its iron, and the execution: chains that haul, a backhand, a
//! crushing blow and the leap that ends it. The web game's boss-weight, jail-ult and jail-detail.
use super::{body::Body, kit::*, lords::*};
use crate::deeds::{
    horde::Prey,
    show::storm::{P3, add, less, mul, unit},
};
use std::f32::consts::PI;
const IRON: Hue = [1., 0.27, 0.05];
const HEAT: Hue = [1., 0.176, 0.034];
const BILE_GLOW: Hue = [0.51, 1., 0.044];
const GOLD: Hue = [1., 0.62, 0.17];
const SLIME: Hue = [0.31, 0.44, 0.03];
const LAMP: Hue = [1., 0.061, 0.006];
/// Seconds of the backhand, of the crushing blow and of the last one.
const SWEEP: f32 = 1.94;
const HAMMER: f32 = 2.81;
const FINISH: f32 = 4.19;

fn turned(v: P3, a: f32) -> P3 {
    let (s, c) = a.sin_cos();
    unit([v[0] * c + v[2] * s, 0., v[2] * c - v[0] * s])
}
/// The shackle bursts on the fist: pressure and bile go on through, the ground tears in a fan, links fly.
pub fn shackle(b: &Body, k: &mut Kit) {
    super::blows::draw(b, k);
    let e = &b.act.events[0];
    let (p, age, c) = (b.spot(e), b.s - e.time, b.tone.hue);
    if !(0. ..=1.35).contains(&age) {
        return;
    }
    let mid = add(p, [0., 1.3, 0.]);
    k.halo(mid, 1.5, IRON, 2. * (-age * 9.).exp());
    let solo = k.solo;
    k.spray(mid, age / 0.5, b.forward, 4.6, IRON, 31, Spray::Spark, if solo { 80 } else { 34 });
    k.spray(mid, age / 0.7, b.forward, 4., c, 57, Spray::Venom, if solo { 60 } else { 26 });
    for a in [-0.5f32, 0., 0.5] {
        let way = turned(b.forward, a);
        let long = if a == 0. { 5.8 } else { 4. };
        k.split(p, way, turned(way, PI / 2.), long, age - a.abs() * 0.08, 0.85, solo)
    }
    k.debris(p, 2.1, age, 88, 0.2, solo);
    quarry(b, k, p, mid, age);
    let u = age / 0.34;
    for j in 0..if u < 1. { 2 } else { 0 } {
        // One torn front of pressure and its echo, open to the side it came from.
        let j = j as f32;
        let r = 1. + (3.9 - j) * (1. - (1. - u) * (1. - u));
        let land = b.land.clone();
        let at = |w: f32, f: f32, y: f32| {
            let q = add(p, mul(turned(b.forward, w), r * f));
            [q[0], land.floor(q[0], q[2]) + y, q[2]]
        };
        let n = k.many(22, 10);
        k.strip(Sheet::Wave, 4. + j * 3., ease(u) * 0.95, ink(c, 1.15 - 0.4 * j), n, &|f| {
            let w = 1.9 * (f - 0.5);
            [at(w, 0.72, 0.1), at(w, 1., 2.1 - 1.1 * u)]
        })
    }
    let gone = ease((age - 0.75) / 0.4);
    for i in 0..if gone < 1. { 6 } else { 0 } {
        let i = i as f32;
        let way = turned(b.forward, (noise(i + 3.) - 0.5) * 2.3);
        let run = (2.4 + 3. * noise(i)) * (1. - (1. - sat(age / 0.6)).powi(2));
        let o = add(mid, mul(way, run));
        let high = mid[1] + (2.6 + 2. * noise(i + 7.)) * age - 7.5 * age * age;
        let o = [o[0], high.max(k.floor(o[0], o[2]) + 0.1), o[2]];
        let spin = i * 2. + age.min(0.65) * 13.;
        let half = mul(add(mul(way, spin.cos()), mul(b.side, spin.sin())), 0.42);
        k.chain(&|f| add(o, mul(half, 2. * f - 1.)), 4, i, 0.5 * (1. - gone))
    }
}
/// What the blow leaves where it landed: burnt soil, bile, grit in the air and dust rolling on ahead.
fn quarry(b: &Body, k: &mut Kit, p: P3, mid: P3, age: f32) {
    k.mark(SCORCH, p, 5., 3., age / 0.9, [2.2, 0.75, 0.2], Some(0.7));
    k.spill(p, 1.5, 41., age, 1. - ease((age - 0.95) / 0.35), BILE, 9);
    k.mark(DIRT, mid, 2. + 3.4 * ease(age / 0.35), 5., age / 0.5, [0.2, 0.145, 0.1], None);
    for i in 0..6 {
        let i = i as f32;
        let v = (age - 0.04 * i) / 1.25;
        let q = add(p, mul(turned(b.forward, (i - 2.5) * 0.3), 1.2 + 3. * ease(v * 1.6)));
        k.puff(add(q, [0., 0.6 + v, 0.]), 1.8 + 1.8 * v, i + 3., v, [0.19, 0.155, 0.12])
    }
}
/// Poison goes into a body.
pub fn dose(k: &mut Kit, p: P3, age: f32, c: Hue) {
    let p = add(p, [0., 0.76, 0.]);
    k.halo(p, 0.92, c, (-age * 6.).exp());
    k.spray(p, age / 0.45, [0., 1., 0.], 0.88, c, 21, Spray::Venom, 9)
}
pub fn jail(b: &Body, k: &mut Kit, prey: &[Prey]) {
    let t = b.s;
    let hand = b.anchor("Focus");
    let aim = less(b.tip_at("Focus", 0.475), b.root);
    let (x, z) = (aim[0] * b.forward[0] + aim[2] * b.forward[2], aim[0] * b.side[0] + aim[2] * b.side[2]);
    let pit = b.ground(x, z);
    let age = t - FINISH;
    snare(b, k, prey, hand);
    for (i, mark) in [SWEEP, HAMMER, FINISH].into_iter().enumerate() {
        let d = t - mark;
        if (-0.69..=1.17).contains(&d) {
            swing(b, k, i, mark, hand, pit)
        }
    }
    if t > 3.41 && age < 0.42 {
        let ready = bell(age, -0.78, -0.23, 0.015, 0.33);
        for j in 0..6 {
            let p = b.anchor(&format!("Boil{j}"));
            let j = j as f32;
            k.halo(p, 0.78, BILE_GLOW, ready);
            let size = [0.44 * ready, 0.64 * ready, 0.43 * ready];
            k.put(Stone::Gob, add(p, [0., -0.23, 0.]), size, j, t, j, 0.94)
        }
    }
    if !(0. ..=3.06).contains(&age) {
        return;
    }
    kick(b, k, pit, age);
    if age < 1.33 {
        k.fault(pit, age, 3.41, HEAT, 63.)
    }
    strings(b, k, pit, age);
    jets(b, k, x, z, age);
    if age < 0.8 {
        k.spray(pit, age / 0.8, b.forward, 4.55, BILE_GLOW, 15, Spray::Venom, 55)
    }
    lake(b, k, pit, x, z, age - 0.42)
}
/// Hooks out of the ground under everybody before him; he hauls on the bundle until it breaks.
fn snare(b: &Body, k: &mut Kit, prey: &[Prey], hand: P3) {
    let t = b.s;
    let phase = bell(t, 0.04, 0.48, 0.62, 0.89);
    for j in 0..if phase > 0. { 3 } else { 0 } {
        let (from, to) = (b.anchor(&format!("Crate{j}")), b.anchor(&format!("Boil{}", j + 2)));
        k.curve(&|f| mix(from, to, f), 0., 1., 4, 0.044, ink(HEAT, phase), 0., 0.87);
        k.halo(from, 0.74, HEAT, phase);
        if t > 0.56 {
            k.spray(from, (t - 0.56) / 0.32, b.forward, 1.65, GOLD, 13 + j, Spray::Hot, 14)
        }
    }
    if !(0.48..=2.43).contains(&t) {
        return;
    }
    let pin = b.ground(3.33, 1.29);
    if t >= 0.87 {
        k.debris(pin, 1.86, t - 0.87, 86, 0., true);
        pulse(k, pin, HEAT, LAMP, 1.47 * (-8. * (t - 0.87)).exp(), 1.9)
    }
    let unwind = 1. - ease((t - 1.71) / 0.455);
    let pull = ease((t - 1.03) / 0.69);
    for (n, p) in prey.iter().enumerate().take(k.many(8, 4) as usize) {
        let i = n as f32;
        let q = b.low([p.p.0, 0., p.p.1], 0.044);
        if t < 1.03 {
            seethe(k, q, ease((t - 0.48) / 0.49), 0.96, i + 22., HEAT)
        }
        if t < 0.78 {
            continue;
        }
        let since = t - 1.715 - 0.011 * i;
        if since >= 0. {
            let snap = add(q, [0., 1.11, 0.]);
            torn(b, k, snap, n, since);
            if since < 0.23 {
                k.spray(snap, since / 0.23, b.forward, 1.33, GOLD, 67 + n as i32, Spray::Spark, 15)
            }
        }
        if unwind >= 0.01 {
            line(b, k, q, pin, hand, i, since, unwind);
            if t > 1.02 && t < 1.75 {
                let dust = add(q, mul(b.forward, 0.13 + 0.65 * noise(i)));
                k.dust(dust, 0.97, i + 31., 0.12 + 0.61 * pull, [0.32, 0.219, 0.141]);
                k.strike(q[0], q[2], 0.54, 0.56, 0.75)
            }
        }
    }
}
#[allow(clippy::too_many_arguments)]
fn line(b: &Body, k: &mut Kit, q: P3, pin: P3, hand: P3, i: f32, since: f32, unwind: f32) {
    let t = b.s;
    let rise = ease((t - 0.78 - 0.026 * i) / 0.19);
    let height = 1.17 * rise * (1. - ease(since / 0.286));
    let top = add(q, [0.43 * (i + 6.94).cos(), height, 0.43 * (i + 6.94).sin()]);
    let start = mix(pin, hand, ease((t - 0.92) / 0.42));
    let taut = ease((t - 0.92 - 0.012 * i) / 0.182);
    let back = ease(since / 0.227);
    let land = b.land.clone();
    let path = |f: f32| {
        let w = (PI * f).sin();
        let beat = (-(t - 1.093).max(0.) * 6.5).exp() * taut;
        let tremor = beat * (47. * (t - 1.093) - 6. * f + i * 0.61).sin();
        let sag = 0.069 + 0.79 * (1. - taut) + 0.33 * back;
        let p = add(mix(start, top, f), mul(b.side, w * (0.114 * tremor + 0.43 * (i * 2.38).sin() * back)));
        let y = p[1] + w * (0.167 * tremor - sag + 0.49 * (back * PI).sin());
        [p[0], y.max(land.floor(p[0], p[2]) + 0.092), p[2]]
    };
    let reach = ease((t - 0.785 - 0.023 * i) / 0.143) * (1. - back);
    if reach > 0.035 {
        links(k, &path, reach, i + 0.12, unwind);
        let heat = 0.19 + 0.91 * bell(t, 0.96, 1.074, 1.15, 1.56) + 0.61 * bell(since, -0.09, 0., 0.04, 0.195);
        k.curve(&path, 0., reach, 10, 0.029, ink(HEAT, heat * unwind), 0., 0.32);
        let flash = (t - 0.98 - 0.011 * i) / 0.225;
        if flash > 0. && flash < 1. {
            k.halo(path(flash), 0.29, GOLD, (flash * PI).sin())
        }
    }
    if height > 0.08 {
        let coil = |f: f32| {
            let a = f * 8.42 + i;
            add(q, [0.47 * a.cos(), height * (0.31 + f * 0.83), 0.47 * a.sin()])
        };
        k.chain(&coil, 14, i, unwind);
        k.spark(top, 0.35, unwind * 0.98, HEAT, 1.)
    }
}
/// The chain is fed through the fist: links that are out already keep their pitch when another appears.
fn links(k: &mut Kit, path: &dyn Fn(f32) -> P3, reach: f32, seed: f32, size: f32) {
    const PITCH: f32 = 0.305;
    let at: Vec<P3> = (0..=18).map(|i| path(reach * (1. - i as f32 / 18.))).collect();
    let mut run = vec![0f32];
    for w in at.windows(2) {
        run.push(run[run.len() - 1] + far(w[0], w[1]))
    }
    let total = run[18];
    if total < 0.08 {
        return;
    }
    let n = ((total / PITCH).ceil() as i32).min(48);
    let fed = |f: f32| {
        let d = (f * n as f32 * PITCH).min(total);
        let j = run.iter().position(|l| *l >= d).unwrap_or(18).max(1);
        mix(at[j - 1], at[j], (d - run[j - 1]) / (run[j] - run[j - 1]).max(1e-5))
    };
    k.chain(&fed, n, seed, size)
}
/// Two pieces of a broken chain fly, fall and spark.
fn torn(b: &Body, k: &mut Kit, p: P3, i: usize, t: f32) {
    if !(0. ..=0.68).contains(&t) {
        return;
    }
    for n in 0..2 {
        let seed = (i * 11 + n + 63) as f32;
        let h = 0.57 + noise(seed);
        let long = 0.39 + 0.14 * noise(seed + 8.);
        let (u, v) = ((t / long).min(1.), (t - long) / 0.151);
        let q = add(p, mul(b.forward, (-0.94 - 0.63 * noise(seed + 1.)) * u));
        let q = add(q, mul(b.side, if n > 0 { h * u } else { -h * u }));
        let hop = if v > 0. && v < 1. { 0.52 * v * (1. - v) } else { 0. };
        let low = k.floor(q[0], q[2]) + 0.09;
        let q = [q[0], (1. - u) * p[1] + u * low + 4. * h * u * (1. - u) + hop, q[2]];
        let size = 1. - ease((t - 0.49) / 0.19);
        if size > 0.02 {
            let half = |f: f32| {
                let s = (f - 0.5) * 0.54 * size;
                let r = add(q, mul(b.forward, s * (u * 8.).cos()));
                add(add(r, mul(b.side, s * (u * 8.).sin())), [0., s * 0.72 * (12. * u).sin(), 0.])
            };
            k.chain(&half, 2, seed + t * 8., size)
        }
        if (0. ..1.).contains(&v) {
            k.spray(q, v, b.forward, 0.61, GOLD, seed as i32, Spray::Hot, 5)
        }
    }
}
/// One of his three blows: the charge in the fist, the smear and what it breaks.
fn swing(b: &Body, k: &mut Kit, i: usize, mark: f32, hand: P3, pit: P3) {
    let (t, d) = (b.s, b.s - mark);
    let last = i == 2;
    let r = [1.75, 2.41, 3.54][i];
    let charge = bell(d, -0.61, -0.19, -0.058, 0.036);
    if charge > 0. {
        k.halo(hand, if last { 2.16 } else { 1.15 }, HEAT, charge);
        if last {
            seethe(k, pit, charge, r, 37., HEAT);
            pulse(k, hand, HEAT, LAMP, charge, 1.78);
            for j in 0..17 {
                let j = j as f32;
                let q = k.around(pit, j * 2.399, r * (0.46 + 0.51 * noise(j + 1.)), charge * noise(j + 51.) * 1.47);
                k.put(Stone::Basalt, q, [0.27 * charge, 0.46 * charge, 0.24 * charge], j, t * 4., j, 0.36)
            }
        }
    }
    if d > -0.115 && d < 0.111 {
        let (from, to) = ((mark - 0.136).max(t - 0.154), t.min(mark));
        // The fist outruns its keys; the glow follows the round of them and still ends at the hand.
        let path = |f: f32| {
            let near = 0.3 * f.min(1. - f).max(0.) * 2.;
            let at = |j: i32| b.when("Focus", from + (to - from) * (f + near * j as f32 / 3.));
            mul((-3..=3).map(at).fold([0.; 3], add), 1. / 7.)
        };
        let wide = if last { 1.64 } else { 0.98 };
        k.plume(Sheet::Slash, 4. + i as f32, ease(d / 0.111), ink(HEAT, 1.14), 15, &path, &|f| (0.3 + f) * wide)
    }
    if d < 0. {
        return;
    }
    let q = if i > 0 { pit } else { b.when("Focus", SWEEP) };
    if last {
        k.jolt([pit[0], pit[2], 0.62 * (-d * 6.).exp()]);
        if d < 0.19 {
            k.halo(add(pit, [0., 0.42, 0.]), 2.21, [1., 0.83, 0.51], (1. - d / 0.19).powi(3) * 1.91)
        }
    }
    let power = if last { 3.18 } else { 1.6 } * (-d * 10.).exp();
    pulse(k, q, if last { GOLD } else { HEAT }, [1., 0.065, 0.005], power, r * 0.88);
    let way = if i > 0 { b.forward } else { mul(b.side, -1.) };
    k.spray(q, d / 0.48, way, r * 1.56, HEAT, 77 + i as i32, Spray::Hot, if last { 52 } else { 24 });
    if i > 0 {
        k.debris(q, r, d, 42 + i as i32, 0.2, true);
        k.strike(q[0], q[2], r, 0.81, 1. - ease((d - 0.48) / 0.66));
        if !last {
            k.fault(q, d, r * 0.81, HEAT, 34.)
        }
    }
}
/// Slabs lever up round the last blow and settle again; a second small fall of clods when the hand tears free.
fn kick(b: &Body, k: &mut Kit, pit: P3, age: f32) {
    if age > 1.41 {
        return;
    }
    for n in 0..k.many(17, 9) {
        let j = n as f32;
        let a = 2.399 * j + 0.57 * noise(j + 81.);
        let force = noise(j + 41.);
        let r = 1.31 + 1.85 * force;
        let out = age - 0.024 - 0.043 * r - 0.023 * noise(j + 7.);
        if out < 0. {
            continue;
        }
        let up = ease(out / 0.098);
        let settle = ease((out - 0.14) / 0.39);
        let sink = ease((out - 0.68) / 0.58);
        let q = k.around(pit, a, r * (0.84 + 0.16 * up), 0.);
        let h = (0.55 + 1.81 * force * force) * up * (1. - 0.66 * settle) * (1. - sink);
        let w = (0.53 + 0.41 * noise(j + 43.)) * (1. - sink);
        let (pitch, hot) = (0.32 + 0.53 * up + 0.21 * settle, 0.91 * up * (1. - settle));
        let at = add(q, [0., -0.24 - 0.26 * sink, 0.]);
        k.put(Stone::Basalt, at, [w, 0.22 + h, w * 0.78], a, pitch, 0.24 * j.sin(), hot);
        let way = [a.sin(), 0., a.cos()];
        if out < 0.53 {
            let p = add(add(q, mul(way, out * (2.2 + 1.51 * force))), [0., 0.19 + out * 0.82, 0.]);
            k.dust(p, 0.89 + out * 2.64, j + 12., out / 0.53, [0.25, 0.139, 0.084])
        }
        if out < 0.22 && n % 2 == 0 {
            k.streak(add(q, [0., 0.16, 0.]), way, 0.96, 0.075, out / 0.22, GOLD, j + 16.)
        }
    }
    for n in 0..k.many(13, 6) {
        let j = n as f32;
        let u = age - 0.52 - 0.19 * noise(j + 9.);
        if !(0. ..=0.62).contains(&u) {
            continue;
        }
        let a = 2.399 * j;
        let p = add(add(pit, mul(b.forward, -0.52)), [a.sin() * 0.54, 0., a.cos() * 0.54]);
        let size = 0.18 * (1. - ease((u - 0.37) / 0.21));
        k.toss(Stone::Clod, p, n, 58, u, 0.72 + noise(j + 46.), 0.58 + 0.44 * noise(j + 5.), size, 0.68);
        if u < 0.25 {
            k.dust(p, 0.51 + u, j + 46., u / 0.25, [0.122, 0.085, 0.047])
        }
    }
}
/// Strings of bile between the pit and the rising fist, until they part.
fn strings(b: &Body, k: &mut Kit, pit: P3, age: f32) {
    if !(0.49..=1.24).contains(&age) {
        return;
    }
    for i in 0..5 {
        let i = i as f32;
        let span = 0.3 + noise(i + 63.) * 0.25;
        let u = (age - 0.49) / span;
        if u >= 1.46 {
            continue;
        }
        let (s, c) = (i * 2.4).sin_cos();
        let base = add(pit, [0.41 * s, 0.05, 0.46 * c]);
        let end = add(b.when("Focus", FINISH + 0.49 + u.min(1.) * span), [0.26 * s, 0., 0.26 * c]);
        let path = |f: f32| add(mix(base, end, f), [0., -0.22 * (f * PI).sin() * u.min(1.), 0.]);
        if u < 1. {
            let size = (0.067 - 0.048 * u) * ease(u / 0.2);
            k.curve(&path, 0., 1., 7, size, ink(BILE_GLOW, 0.48), 0., 0.14);
            k.drop(path(0.57), size * 1.61, 0.39, SLIME)
        } else {
            let f = (u - 1.) / 0.46;
            let q = path(0.57 * (1. - f * f));
            k.drop([q[0], q[1].max(base[1]), q[2]], 0.079 * (1. - f), 0.39, SLIME)
        }
    }
}
/// Bile under pressure leaves the boils on his back and tears across the crater in dense strands.
fn jets(b: &Body, k: &mut Kit, x: f32, z: f32, age: f32) {
    if age >= 0.97 {
        return;
    }
    for n in 0..6 {
        let j = n as f32;
        let turn = 2.399 * j + 0.36 * noise(j + 29.);
        let r = 1.28 + 1.32 * noise(9. + j);
        let to = b.ground(x + turn.sin() * r, z + turn.cos() * r);
        let flight = 0.42 + 0.089 * noise(j + 61.);
        let end = 0.27 + 0.135 * noise(j + 74.);
        let boil = format!("Boil{n}");
        let line = |f: f32| {
            let from = b.when(&boil, FINISH + (age - f * flight).clamp(0., end));
            add(mix(from, to, f), [0., 4. * f * (1. - f) * (1.21 + 0.98 * noise(34. + j)), 0.])
        };
        let (lo, hi) = (sat((age - end) / flight), sat(age / flight));
        if hi > lo {
            k.curve(&line, lo, hi, 13, 0.119, ink(BILE_GLOW, 0.68), 0., 0.37);
            for i in 0..5 {
                let i = i as f32;
                let q = line(lo + (hi - lo) * noise(i * 9. + j));
                k.drop(q, 0.126 * noise(i + 77.) + 0.037, 0.35, SLIME)
            }
            k.halo(line(hi), 0.65, BILE_GLOW, 0.75)
        }
        if age > flight {
            k.spray(to, (age - flight) / 0.433, b.forward, 1.58, BILE_GLOW, n + 45, Spray::Venom, 14)
        }
    }
}
fn lake(b: &Body, k: &mut Kit, pit: P3, x: f32, z: f32, age: f32) {
    if age < 0. {
        return;
    }
    let left = 1. - ease((age - 1.79) / 0.61);
    sump(b, k, 2., 3.02, pit, age);
    for n in 0..if left > 0. { 8 } else { 0 } {
        let j = n as f32;
        let u = (age - 0.035 * j) * 1.51;
        if u < 0. {
            continue;
        }
        let v = u.fract();
        let (a, r) = (j * 2.399, 0.49 + 1.86 * noise(j + 17.));
        let q = b.ground(x + a.sin() * r, z + a.cos() * r);
        let size = (0.17 + 0.25 * noise(j + 56.)) * left * bell(v, 0., 0.65, 0.74, 0.79);
        k.put(Stone::Gob, add(q, [0., -0.019, 0.]), [size, size * 0.79, size], j, 0., 0., 0.87);
        if v > 0.75 {
            k.spray(q, (v - 0.75) * 4., b.forward, 0.48, BILE_GLOW, n + 9, Spray::Venom, 4)
        }
    }
}
