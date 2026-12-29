//! The camp's resource and research sites (works-trails.mjs).
use super::*;

const AMBER: Hue = [1.48, 0.49, 0.074];
const GOLD: Hue = [1.52, 0.88, 0.29];
const RED: Hue = [1., 0.026, 0.015];
const TOXIC: Hue = [0.49, 1., 0.045];
const TEAL: Hue = [0.066, 1.21, 1.31];
const VIOLET: Hue = [0.52, 0.117, 1.29];
const PLUM: Hue = [1.1, 0.043, 0.47];
const OCHRE: Hue = [0.48, 0.37, 0.26];
pub const LINES: [(&str, Line); 11] = [
    ("R01", bath),
    ("R02", quarry),
    ("R03", souls),
    ("R04", cellar),
    ("R05", grinder),
    ("R06", roots),
    ("T01", laboratory),
    ("T02", forge),
    ("T03", ritual),
    ("T04", horns),
    ("T05", rift),
];
/// Seconds of one stroke of the press.
const PRESS: f32 = 2.45;

fn bath(s: &mut Spot) {
    let (t, a) = (s.h.t, s.h.a);
    for i in 0..s.few(15, 7) {
        let u = wrap(t * 0.42 + dice(i, 9));
        let z = ((i % 3) - 1) as f32 * 1.15 + (dice(i, 4) - 0.5) * 0.6;
        let y = 2.28 - (z - 0.84).abs() * 0.13;
        let p = [-0.43 + dice(i, 5) * 0.66 + 0.27 * u, y + u * 0.69, z + u * 0.32];
        s.puff(p, [0.29, 0.102, 0.065], (0.19 + 0.67 * u) * a, i, u, 1.)
    }
    for (i, h) in [1.83, 1.68, 1.55].into_iter().enumerate() {
        let i = i as f32;
        s.halo([0.36, h, 1.11 - i * 1.14], RED, 0.94, (0.15 + 0.12 * (3.1 * t - i * 1.62).sin()) * a)
    }
    s.light([0.77, 1.28, -0.14], RED, 0.43 * a, 2.1)
}
fn quarry(s: &mut Spot) {
    let (t, a) = (s.h.t, s.h.a);
    let strike = wrap(wrap(t / 4.9) - 0.804);
    for i in 0..11 {
        let u = strike * 4. - dice(i, 8) * 0.25;
        if (0. ..1.).contains(&u) {
            let p =
                [-1.33 + 0.67 * (dice(i, 7) - 0.5) + u * 0.23, 0.79 + u * 0.53, 0.17 + (dice(i, 9) - 0.5) * (0.45 + u)];
            s.puff(p, OCHRE, (0.19 + u * 0.65) * a, i, u, 1.)
        }
    }
    for i in 0..9 {
        let u = wrap(t * 0.99 + dice(i, 5));
        if u < 0.98 {
            let p = [1.39 + 0.48 * u, 0.06 + 0.32 * u, (dice(i, 2) - 0.5) * 0.9 + 0.33 * u];
            s.puff(p, OCHRE, (0.29 + 0.62 * u) * a, i, u, 1.)
        }
    }
    s.light([1.19, 0.81, 0.05], AMBER, 0.29 * a, 1.9)
}
fn souls(s: &mut Spot) {
    let (t, a) = (s.h.t, s.h.a);
    let swing = 0.085 * (s.h.now * 1.67).sin();
    let c = [0.31 + swing, 3.27, -0.69 + swing * 0.46];
    for i in 0..s.few(8, 4) {
        let u = wrap(t * (0.39 + dice(i, 7) * 0.28) + dice(i, 2));
        let r = (1. - u.powf(1.37)) * (1.19 + dice(i, 6) * 0.86);
        let (sn, cs) = (1.86 * i as f32 + u * 2.4).sin_cos();
        let y = 0.52 + u * 2.75 + 0.29 * (5.4 * u + i as f32).sin() * (1. - u);
        let p = [c[0] + r * cs, y, c[2] + r * sn];
        let k = (PI * u).sin().powf(0.65) * a;
        let d = [-r * sn * 0.47 - 0.49 * cs, 0.62, r * cs * 0.47 - 0.49 * sn];
        s.thread(p, d, 0.34, TEAL, 0.61 * k, i);
        s.glow([p[0] + d[0] * 0.19, y + 0.12, p[2] + d[2] * 0.19], TEAL, 0.128, 0.95 * k, 1.);
        s.halo(p, TEAL, 0.52, 0.24 * k)
    }
    s.halo(c, TEAL, 2.15, 0.105 + 0.23 * a);
    s.light(add(c, [0.32, -0.28, -0.08]), TEAL, 0.32 + 0.4 * a, 2.76)
}
fn cellar(s: &mut Spot) {
    let (t, a) = (s.h.now, s.h.a);
    for i in 0..s.few(16, 7) {
        let p = wrap(t * 0.45 + dice(i, 4));
        let side = if i % 2 == 1 { -1. } else { 1. };
        let q = [
            0.47 + 0.76 * p,
            0.28 * (1. - p).powi(3) + 0.066,
            side * (1.11 - 0.26 * p) + 0.25 * (p * 5. + i as f32).sin(),
        ];
        s.puff(q, [0.24, 0.33, 0.33], (0.28 + 0.69 * p) * (1. + 0.25 * a), i, p, 0.52)
    }
    let k = 0.5 + 0.45 * (t * 1.68 - 2.).sin();
    s.halo([0.685, 0.66, -0.012], AMBER, 0.54 + 0.16 * a, (0.24 + 0.32 * a) * k);
    s.light([0.79, 0.59, -0.012], RED, (0.23 + 0.18 * a) * k + 0.12, 1.61)
}
fn grinder(s: &mut Spot) {
    let (t, a) = (s.h.t, s.h.a);
    for i in 0..s.few(13, 7) {
        let u = wrap(t * 0.61 + dice(i, 12));
        let z = (dice(i, 31) - 0.5) * 1.57 + 0.2;
        s.puff([0.13 + 0.32 * u, 2.33 + u * 0.82, z + u * 0.27], OCHRE, (0.35 + u * 0.52) * a, i, u, 1.);
        let v = wrap(t * 1.65 + dice(i, 3));
        let p = [0.54 + 0.42 * v, 1.6 + 0.21 * v - 1.19 * v * v, z + v * 0.16];
        s.glow(p, GOLD, 0.029 + 0.037 * dice(i, 16), a * (v * PI).sin() * 0.75, 1.53)
    }
    s.light([0.8, 1.23, 0.18], AMBER, 0.37 * a, 1.77)
}
fn roots(s: &mut Spot) {
    let t = s.h.now;
    let heart = (0.55 + 0.45 * (t * 4.8).sin()).powi(5);
    s.halo([0.36, 1.18, 0.], RED, 1.7, 0.11 + 0.32 * heart);
    s.light([0.56, 1.15, 0.2], RED, 0.26 + 0.75 * heart, 2.05);
    for i in 0..s.few(12, 6) {
        let u = wrap(t * 0.32 + dice(i, 7));
        let r = 1.07 + u * 0.65;
        let (sn, cs) = (2.39 * i as f32).sin_cos();
        s.puff([sn * r, 0.09 + 0.27 * u, cs * r], [0.37, 0.037, 0.044], 0.64 + u * 0.49, i, u, 0.59);
        s.glow([sn * r, 0.08 + 0.84 * u * u, cs * r], RED, 0.063, (u * PI).sin() * (0.33 + heart * 0.42), 1.33)
    }
}
fn laboratory(s: &mut Spot) {
    let (t, a) = (s.h.t, s.h.a);
    let k = 0.84 + 0.15 * (t * 3.6).sin();
    s.light([-0.44, 2.43, -1.41], TOXIC, 0.32 * k * a + 0.068, 1.95);
    s.halo([-0.57, 2.26, -1.03], TOXIC, 1.26, 0.24 * k * a);
    s.light([0.63, 0.93, 0.97], AMBER, 0.24, 1.64);
    for i in 0..s.few(14, 6) {
        let u = wrap(t * 0.53 + dice(i, 7));
        let p = [-0.59 + 0.34 * u + 0.11 * (4. * u + i as f32).sin(), 3.12 + u * 0.94, -1.04 + 0.37 * u];
        s.puff(p, [0.31, 0.41, 0.075], (0.15 + 0.68 * u) * a, i, u, 1.28);
        let v = wrap(t * 0.8 + dice(i, 3));
        let (sn, cs) = (i as f32 * 2.399).sin_cos();
        let q = [-0.6 + sn * 0.362, 1.56 + v * 0.71, -1.04 + 0.35 * cs];
        s.glow(q, TOXIC, 0.04 + 0.032 * dice(i, 7), a * (PI * v).sin() * 0.77, 1.)
    }
}
fn forge(s: &mut Spot) {
    let (t, a) = (s.h.t, s.h.a);
    let hit = wrap(t / PRESS - 0.62) * PRESS;
    let flash = (-(wrap(t / PRESS) - 0.62).powi(2) / 0.00137).exp();
    let [x, y, z] = [0.31, 0.8, -0.51];
    let k = a * (1. + 0.12 * (t * 16.).sin());
    s.light([0.69, 0.98, z], AMBER, (0.82 + flash * 3.) * k, 2.52);
    s.halo([x + 0.16, y, z], AMBER, 1.31, k * (0.53 + flash));
    if a > 0.01 {
        s.stand(Of::Hearth, [x - 0.28, y - 0.11, z], [0.63, 0.39 * a], 0.25, 1.2, k * 0.82);
        for i in 0..5 {
            let p = [x - 0.34 + 0.12 * dice(i, 5), y - 0.07, z + (dice(i, 19) - 0.5) * 0.58];
            let size = [0.12 + 0.15 * dice(i, 9), (0.29 + 0.24 * dice(i, 6)) * a];
            s.stand(Of::Flame, p, size, 0.28, i as f32, k * 0.85)
        }
    }
    for i in 0..s.few(12, 6) {
        let u = wrap(t * 0.48 + dice(i, 3));
        let q = s.at([-0.17 + 0.71 * u + 0.08 * (u * 5. + i as f32).sin(), 3.21 + 1.89 * u, 1.54 + 0.3 * u]);
        s.air.face(
            Of::Smoke,
            q,
            [(0.45 + 0.78 * u) * a, (0.47 + 0.97 * u) * a],
            Light { seed: i as f32, u, tint: [1.; 3] },
        )
    }
    for i in 0..s.few(37, 17) {
        let age = hit - dice(i, 2) * 0.06;
        if !(0. ..=0.68).contains(&age) {
            continue;
        }
        let (sn, cs) = ((dice(i, 3) - 0.5) * 3.8).sin_cos();
        let speed = 1.45 + dice(i, 4) * 2.32;
        let high = y + age * (dice(i, 5) * 2.52 + 0.65) - 5.21 * age * age;
        if high > 0.04 {
            let p = [x + 0.19 + cs * age * speed, high, z + sn * age * speed];
            s.glow(p, GOLD, 0.039 + 0.037 * dice(i, 6), a * (1. - age / 0.68) * 1.47, 1.58)
        }
    }
}
fn ritual(s: &mut Spot) {
    let (t, a) = (s.h.t, s.h.a);
    let (sn, cs) = (wrap(t / 4.7) * TAU).sin_cos();
    let c = [0.27, 2.41 + sn * 0.13, -0.068];
    let power = 0.62 + 0.38 * cs;
    s.light([c[0], c[1] - 0.27, c[2]], VIOLET, a * (0.9 + power * 1.41), 2.18);
    s.halo(c, VIOLET, 1.43, a * (0.17 + 0.48 * power));
    s.glow(c, VIOLET, 0.18 + 0.18 * power, a * 1.53, 1.);
    for (i, p) in [[-0.74, 2.31, 1.4], [-0.83, 2.42, 0.11], [-0.61, 2.37, -1.45]].into_iter().enumerate() {
        let d = less(c, p);
        s.thread(add(p, mul(d, 0.5)), d, 0.28, VIOLET, a * 0.64, 3 * i as i32 + 1);
        let u = wrap(t * 0.79 + i as f32 * 0.36);
        s.glow(add(p, mul(d, u)), VIOLET, 0.115, (u * PI).sin() * a, 1.)
    }
    for i in 0..17 {
        let u = wrap(t * 0.53 + dice(i, 3));
        let (sn, cs) = (u * 4.3 + i as f32 * 2.4).sin_cos();
        let r = (1. - u) * 0.68;
        let p = add(c, [cs * r, u * 1.23 - 0.65, sn * r]);
        s.glow(p, VIOLET, 0.047 + 0.04 * dice(i, 6), a * (u * PI).sin(), 1.37)
    }
}
fn horns(s: &mut Spot) {
    for (p, late) in [([0.24, 2.37, 1.09], 0.), ([-0.12, 2.37, -1.27], 0.108)] {
        let beat = (-wrap(s.h.t / 6.7 - late) * 18.).exp() * s.h.a;
        s.halo(p, AMBER, 0.78, beat * 0.53);
        if beat > 0.04 {
            s.light(add(p, [0.11, 0.08, 0.]), AMBER, beat * 0.46, 1.21)
        }
    }
}
fn rift(s: &mut Spot) {
    let (t, a) = (s.h.t, s.h.a);
    s.light([0.23, 1.51, 0.], PLUM, 1.19 * a + 0.32, 2.69);
    s.halo([0.06, 1.77, 0.], PLUM, 1.84, 0.21 * a);
    for i in 0..s.few(26, 12) {
        let u = wrap(t * (0.62 + dice(i, 4) * 0.34) + dice(i, 7));
        let r = 1. - u * u;
        let (sn, cs) = (2.4 * i as f32 + u * 1.5).sin_cos();
        let x = r * if i % 3 == 0 { 1.16 } else { -1.16 };
        let p = [x, 1.92 + sn * (0.63 + r * 0.76), cs * (0.27 + r * 0.7)];
        let k = (u * PI).sin();
        s.glow(p, if i % 4 == 0 { VIOLET } else { PLUM }, 0.042 + 0.08 * dice(i, 6), a * 0.84 * k, 1.2);
        if i % 4 == 0 {
            s.thread(p, [-x * 0.81, 0.28, -p[2] * 0.6], 0.19, PLUM, a * 0.68 * k, i)
        }
    }
}
