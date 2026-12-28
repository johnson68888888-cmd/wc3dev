//! The camp's workshops and boss temples (works-factory.mjs). Points are in the units of the model as it was made, sizes
//! in metres.
use super::*;

const COAL: Hue = [1.62, 0.33, 0.029];
const BLOOD: Hue = [1.17, 0.014, 0.028];
const RUST: Hue = [0.53, 0.105, 0.067];
const VENOM: Hue = [0.52, 0.98, 0.05];
const CYAN: Hue = [0.058, 0.93, 1.49];
const GOLD: Hue = [1.51, 0.8, 0.17];
const VIOLET: Hue = [0.81, 0.13, 1.42];
const SMOKE: Hue = [0.27, 0.205, 0.157];
pub const LINES: [(&str, Line); 16] = [
    ("S01", patchwork),
    ("S03", kennel),
    ("S05", cradle),
    ("B01", furnace),
    ("B02", brewery),
    ("B03", belfry),
    ("B04", gullet),
    ("B05", tailor),
    ("B06", beacon),
    ("E01", foundry),
    ("E03", cage),
    ("E05", organ),
    ("F01", court),
    ("F03", cocoon),
    ("F05", barrow),
    ("F07", dungeon),
];
const SIDES: [f32; 2] = [-1., 1.];

fn vapour(s: &mut Spot, [x, y, z]: P3, t: f32, c: Hue, spread: f32) {
    for i in 0..s.few(8, 4) {
        let u = wrap(t * 0.53 + dice(i, 7));
        let p = [
            x + 0.13 * u + spread * (dice(i, 8) - 0.5),
            y + u * 0.33,
            z + spread * (dice(i, 6) - 0.5) + 0.044 * (t + i as f32).sin(),
        ];
        s.puff(p, c, (0.22 + 0.62 * u) * s.h.a, i, u, 1.)
    }
}
fn sparks(s: &mut Spot, p: P3, t: f32, a: f32) {
    let age = wrap(t * 0.72);
    s.halo(p, COAL, 1.63, (-age * 9.).exp() * a);
    if age > 0.56 {
        return;
    }
    for i in 0..s.few(16, 7) {
        let u = age * 1.76;
        let rise = u * (0.18 + dice(i, 5) * 0.31) - u * u * 0.42;
        let q = add(p, [u * 0.23, rise, (dice(i, 3) - 0.5) * 0.54 * u]);
        s.glow(q, GOLD, 0.038 + 0.038 * dice(i, 19), a * (1. - u) * 1.8, 1.69)
    }
}
/// Threads of soul drawn in from `r` about.
fn draw(s: &mut Spot, [x, y, z]: P3, c: Hue, r: f32) {
    let (t, a) = (s.h.t, s.h.a);
    for i in 0..s.few(6, 3) {
        let u = wrap(t * 0.51 + dice(i, 13));
        let (sn, cs) = (i as f32 * 2.4 + u * 2.11).sin_cos();
        let (dx, dz) = (r * (1. - u) * cs, r * (1. - u) * sn);
        let k = a * (PI * u).sin();
        let p = [x + dx, y + (1. - u) * r * 0.84, z + dz];
        s.thread(p, [-dx - dz, -0.15, dx - dz], 0.21, c, k * 0.64, i);
        s.glow(p, c, 0.086, k, 1.)
    }
    s.halo([x, y, z], c, 1.7, a * 0.54)
}
fn heat(s: &mut Spot, [x, y, z]: P3, t: f32) {
    let a = s.h.a;
    s.stand(Of::Hearth, [x, y, z], [0.42, 0.41 * a], 0.26, 1.39, a);
    s.halo([x, y, z], COAL, 0.82, a * 0.45);
    for i in 0..5 {
        let u = wrap(t * 1.2 + dice(i, 24));
        let p = [x + 0.028 * u, y + u * 0.17, z + 0.027 * (t * 2.3 + i as f32).sin()];
        s.glow(p, GOLD, 0.048, a * (1. - u), 1.53)
    }
}
fn pulse(t: f32) -> f32 {
    0.29 + 0.71 * (0.5 + 0.5 * (t * 4.7).sin()).powi(4)
}
fn patchwork(s: &mut Spot) {
    vapour(s, [0.34, -0.35, -0.14], s.h.t, RUST, 0.11);
    s.halo([0.365, -0.27, -0.11], BLOOD, 0.93, pulse(s.h.t) * s.h.a * 0.57)
}
fn kennel(s: &mut Spot) {
    let k = s.h.a * pulse(s.h.t * 0.65);
    for d in SIDES {
        s.puff([0.49 + 0.07 * k, -0.14, d * 0.054], SMOKE, 0.47 * k, d as i32, 0.4, 1.)
    }
}
fn cradle(s: &mut Spot) {
    for d in SIDES {
        let k = s.h.a * pulse(s.h.t + d * 0.34);
        s.halo([0.08, 0.054, d * 0.173], BLOOD, 1.53, k * 0.74);
        s.light([0.095, 0.041, d * 0.17], BLOOD, k * 0.69, 1.29)
    }
}
fn furnace(s: &mut Spot) {
    for d in SIDES {
        vapour(s, [-0.27, 0.335, d * 0.097], s.h.t + d, SMOKE, 0.05)
    }
    sparks(s, [0.311, -0.159, 0.], s.h.t, s.h.a)
}
fn brewery(s: &mut Spot) {
    for d in SIDES {
        let p = [0.28, -0.17, d * 0.157 - 0.034];
        vapour(s, p, s.h.t + d, VENOM, 0.15);
        s.halo(p, VENOM, 1.03, s.h.a * 0.32)
    }
}
fn belfry(s: &mut Spot) {
    let u = wrap(s.h.t * 0.54);
    s.halo([0.087, 0.064, 0.], COAL, 1.5, s.h.a * (1. - u).powi(3));
    for d in SIDES {
        let p = [0.13 + u * 0.15, 0.04 + u * 0.14, d * u * 0.24];
        s.thread(p, [0., 0.73, 0.], 0.31, GOLD, s.h.a * (PI * u).sin() * 0.61, d as i32)
    }
}
fn gullet(s: &mut Spot) {
    vapour(s, [0.044, -0.125, 0.], s.h.t, RUST, 0.31);
    draw(s, [0.079, -0.09, 0.], BLOOD, 0.24)
}
fn tailor(s: &mut Spot) {
    let k = (wrap(s.h.t * 0.82) * PI).sin();
    s.thread([0.371, -0.33, -0.04], [0.09, 0.9, 0.], 0.17, BLOOD, s.h.a * k, 2);
    s.halo([0.36, -0.38, -0.04], BLOOD, 1.28, s.h.a * 0.49);
    vapour(s, [0.37, -0.41, -0.04], s.h.t, RUST, 0.11)
}
fn beacon(s: &mut Spot) {
    draw(s, [0.03, 0.09, 0.016], CYAN, 0.36)
}
fn foundry(s: &mut Spot) {
    sparks(s, [0.289, -0.16, -0.11], s.h.t, s.h.a);
    vapour(s, [-0.099, 0.24, -0.132], s.h.t, SMOKE, 0.11)
}
fn cage(s: &mut Spot) {
    for d in SIDES {
        let k = pulse(s.h.t * 0.49 + d * 0.56) * s.h.a;
        for eye in [-0.033, 0.033] {
            s.glow([0.315, -0.14, d * 0.194 + eye], BLOOD, 0.103, k * 1.52, 1.)
        }
        s.halo([0.313, -0.14, d * 0.194], BLOOD, 1.02, k * 0.49)
    }
}
fn organ(s: &mut Spot) {
    for i in -2..=2 {
        let u = wrap(s.h.t * 0.8 - i as f32 * 0.16);
        let p = [0.056, 0.104 + u * 0.26, i as f32 * 0.064];
        s.thread(p, [0., 1.17, 0.], 0.23, VIOLET, s.h.a * (PI * u).sin() * 0.68, i)
    }
    s.halo([0.063, 0.319, 0.], VIOLET, 1.52, s.h.a * 0.89)
}
fn court(s: &mut Spot) {
    for d in SIDES {
        heat(s, [0.357, -0.23, d * 0.115], s.h.t + d)
    }
    let u = wrap(s.h.t * 0.46);
    s.halo([-0.15, 0.259, 0.], GOLD, 2.15, s.h.a * (1. - u).powi(2))
}
fn cocoon(s: &mut Spot) {
    let k = s.h.a * pulse(s.h.t);
    s.halo([0.14, 0.094, 0.], BLOOD, 2.58, k * 0.92);
    s.light([0.193, 0.1, 0.], BLOOD, 1.72 * k, 2.46);
    for d in SIDES {
        s.thread([0.159, 0.083, d * 0.104], [-0.14, 1.2, d * 0.93], 0.22, BLOOD, k * 0.63, d as i32)
    }
}
fn barrow(s: &mut Spot) {
    draw(s, [0.204, 0.014, 0.], VIOLET, 0.33);
    // The two side skulls answer one another. The right one stands farther back.
    s.halo([0.11, 0.16, -0.29], VIOLET, 0.98, pulse(s.h.t - 0.27) * s.h.a);
    s.halo([-0.07, 0.17, 0.377], VIOLET, 0.98, pulse(s.h.t + 0.27) * s.h.a)
}
fn dungeon(s: &mut Spot) {
    let (t, a) = (s.h.t, s.h.a);
    vapour(s, [0.26, -0.292, 0.], t, VENOM, 0.29);
    s.light([0.23, -0.17, 0.], VENOM, a * (0.49 + pulse(t)), 2.3);
    for d in SIDES {
        sparks(s, [0.207, -0.194, d * 0.22], t + d * 0.18, a * 0.68)
    }
}
