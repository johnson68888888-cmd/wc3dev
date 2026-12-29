//! Fist strikes, broken stone and bursts from the venom pool.
use super::*;

/// One of his three blows: the charge in the fist, the smear and what it breaks.
pub(super) fn swing(b: &Body, k: &mut Kit, i: usize, mark: f32, hand: P3, pit: P3) {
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
                k.put(Stone::Basalt, q, [0.27 * charge, 0.46 * charge, 0.24 * charge], [j, t * 4., j], 0.36)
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
        k.plume(Sheet::Slash, paint(4. + i as f32, ease(d / 0.111), ink(HEAT, 1.14)), 15, &path, &|f| (0.3 + f) * wide)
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
    k.spray(q, d / 0.48, way, r * 1.56, HEAT, Spray::Hot.scatter(77 + i as i32, if last { 52 } else { 24 }));
    if i > 0 {
        k.debris(q, r, d, 42 + i as i32, 0.2, true);
        k.strike(q[0], q[2], r, 0.81, 1. - ease((d - 0.48) / 0.66));
        if !last {
            k.fault(q, d, r * 0.81, HEAT, 34.)
        }
    }
}
/// Slabs lever up round the last blow and settle again; a second small fall of clods when the hand tears free.
pub(super) fn kick(b: &Body, k: &mut Kit, pit: P3, age: f32) {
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
        k.put(Stone::Basalt, at, [w, 0.22 + h, w * 0.78], [a, pitch, 0.24 * j.sin()], hot);
        let way = [a.sin(), 0., a.cos()];
        if out < 0.53 {
            let p = add(add(q, mul(way, out * (2.2 + 1.51 * force))), [0., 0.19 + out * 0.82, 0.]);
            k.dust(p, 0.89 + out * 2.64, j + 12., out / 0.53, [0.25, 0.139, 0.084])
        }
        if out < 0.22 && n % 2 == 0 {
            k.streak(add(q, [0., 0.16, 0.]), way, [0.96, 0.075], out / 0.22, GOLD, j + 16.)
        }
    }
    clods(b, k, pit, age)
}
fn clods(b: &Body, k: &mut Kit, pit: P3, age: f32) {
    for n in 0..k.many(13, 6) {
        let j = n as f32;
        let u = age - 0.52 - 0.19 * noise(j + 9.);
        if !(0. ..=0.62).contains(&u) {
            continue;
        }
        let a = 2.399 * j;
        let p = add(add(pit, mul(b.forward, -0.52)), [a.sin() * 0.54, 0., a.cos() * 0.54]);
        let size = 0.18 * (1. - ease((u - 0.37) / 0.21));
        k.toss(
            Stone::Clod,
            p,
            n,
            58,
            u,
            Toss { reach: 0.72 + noise(j + 46.), up: 0.58 + 0.44 * noise(j + 5.), size, wet: 0.68 },
        );
        if u < 0.25 {
            k.dust(p, 0.51 + u, j + 46., u / 0.25, [0.122, 0.085, 0.047])
        }
    }
}
/// Strings of bile between the pit and the rising fist, until they part.
pub(super) fn strings(b: &Body, k: &mut Kit, pit: P3, age: f32) {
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
            k.trail(&path, 7, size, ink(BILE_GLOW, 0.48), 0.14);
            k.drop(path(0.57), size * 1.61, 0.39, SLIME)
        } else {
            let f = (u - 1.) / 0.46;
            let q = path(0.57 * (1. - f * f));
            k.drop([q[0], q[1].max(base[1]), q[2]], 0.079 * (1. - f), 0.39, SLIME)
        }
    }
}
/// Bile under pressure leaves the boils on his back and tears across the crater in dense strands.
pub(super) fn jets(b: &Body, k: &mut Kit, x: f32, z: f32, age: f32) {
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
            k.curve(&line, [lo, hi], 13, 0.119, ink(BILE_GLOW, 0.68), [0., 0.37]);
            for i in 0..5 {
                let i = i as f32;
                let q = line(lo + (hi - lo) * noise(i * 9. + j));
                k.drop(q, 0.126 * noise(i + 77.) + 0.037, 0.35, SLIME)
            }
            k.halo(line(hi), 0.65, BILE_GLOW, 0.75)
        }
        if age > flight {
            k.spray(to, (age - flight) / 0.433, b.forward, 1.58, BILE_GLOW, Spray::Venom.scatter(n + 45, 14))
        }
    }
}
pub(super) fn lake(b: &Body, k: &mut Kit, pit: P3, x: f32, z: f32, age: f32) {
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
        k.put(Stone::Gob, add(q, [0., -0.019, 0.]), [size, size * 0.79, size], [j, 0., 0.], 0.87);
        if v > 0.75 {
            k.spray(q, (v - 0.75) * 4., b.forward, 0.48, BILE_GLOW, Spray::Venom.scatter(n + 9, 4))
        }
    }
}
