//! The archmages of fire and of frost: walls that burn, wings of flame, ice that shuts.
use super::kit::*;
use super::*;
use crate::deeds::show::forms::{Axis, Life, Spray};
use std::f32::consts::PI;
const SOOT: Hue = [0.075, 0.06, 0.055];

/// A wall of feathers of fire along `long` metres: every tongue leans the way it was drawn.
pub fn firewall_at(s: &mut Storm, p: P3, yaw: f32, [long, high]: [f32; 2], seed: i32, on: f32, lean: f32) {
    if on <= 0.02 {
        return;
    }
    let n = (long / 0.72).ceil() as i32;
    for k in 0..n {
        let f = ((k as f32 + 0.5) / n as f32 - 0.5) * long;
        // It burns in heaps that swell and sink, one before the other. Even tongues in a row are a painted board.
        let heap = 0.5 + 0.5 * (f * 0.9 + seed as f32 + (s.time * 0.7 + f * 0.31).sin() * 1.3).sin();
        let deep = (dice(k + seed, 511) - 0.5) * 2.2;
        let q = ahead(s, p, yaw, f + (dice(k + seed, 516) - 0.5) * 0.6, deep, 0.);
        let edge = 1. - 0.45 * (2. * f / long).abs().powi(3);
        let h = high * edge * (0.28 + 0.62 * heap + 0.45 * dice(k + seed, 512).powi(3)) * on;
        let to = (lean != 0.).then(|| unit([-yaw.cos() * lean, 1., yaw.sin() * lean]));
        let heat = 0.95 - 0.25 * deep.abs();
        s.flame(q, [h, 0.9 + 1.1 * dice(k + seed, 517)], (seed + k) as f32, heat, to);
        if k % 2 == 1 {
            s.hearth(q, (h * 0.5).min(1.1), 1.9, (seed + k + 50) as f32, 0.8)
        }
        if k % 3 == 0 {
            // Its smoke leaves it over the tallest heaps.
            let u = (s.time * 0.55 + dice(k + seed, 518)).fract();
            s.puff(add(q, [0.3 * u, h * 0.8 + 2.2 * u, 0.]), 1.1 + 1.6 * u, seed + k, 0.25 + 0.7 * u, SOOT)
        }
    }
    for k in 0..long.ceil() as i32 {
        let u = (s.time * (0.5 + dice(k + seed, 513) * 0.5) + dice(k + seed, 514)).fract();
        let q = ahead(s, p, yaw, (dice(k + seed, 515) - 0.5) * long, 0., u * high * 1.5);
        s.spark(add(q, [(u * 7. + k as f32).sin() * 0.4, 0., 0.]), 0.12, on * (1. - u), 0.6, 1.)
    }
}
/// The sweep that draws it: the fire is where her staff has been.
pub fn firewall(s: &mut Storm, n: &Mark, a: f32) {
    if a > 0.5 {
        return;
    }
    let u = way(a, 0., 0.22);
    let land = s.heights.clone();
    let line = |k: f32| {
        let (sn, cs) = n.yaw.sin_cos();
        let f = (-0.5 + u * k) * n.size;
        let (x, z) = (n.p[0] + sn * f, n.p[2] + cs * f);
        [x, land.floor(x, z) + 0.9, z]
    };
    streamer(s, line, 16, 0.7, FIRE, 1. - way(a, 0.2, 0.5), true);
    if a < 0.06 {
        for k in -5..=5 {
            let q = n.ahead(s, k as f32 * 1.2, 0., 0.);
            s.scorch([q[0], q[2]], 1.1, [0., 1., 0.3], 1.)
        }
    }
    jar(s, n.p, a, 0.025)
}
pub fn firewind(s: &mut Storm, n: &Mark, a: f32) {
    if a > 0.95 {
        return;
    }
    jar(s, n.p, a, 0.04);
    for row in 0..3 {
        let u = way(a, row as f32 * 0.07, 0.5 + row as f32 * 0.07);
        if u <= 0. || u >= 1. {
            continue;
        }
        let far = 1.4 + (n.size - 1.4) * (1. - (1. - u) * (1. - u));
        let many = 5 + (far * 0.9).ceil() as i32;
        for k in 0..many {
            let (dx, dz) = (n.yaw + ((k as f32 + 0.5) / many as f32 - 0.5) * 1.1).sin_cos();
            let (x, z) = (n.p[0] + dx * far, n.p[2] + dz * far);
            let y = s.floor(x, z);
            let h = 3.2 * (PI * u.powf(0.6)).sin();
            let seed = (n.seed + k + row * 20) as f32;
            s.flame([x, y + 0.2, z], [h, 1.7], seed, 1., Some(unit([dx, 0.55, dz])));
            if row == 0 {
                s.puff([x, y + 0.6, z], 2.2, n.seed + k, u, [0.3, 0.2, 0.13])
            }
        }
    }
    let p = n.ahead(s, 3., 0., 1.);
    starburst(s, p, Spray(26, 12., 0.35, n.seed), FIRE, Life(a, 0.8), 4.)
}
/// Two wings of fire stand to each side, feather over feather, and wait.
fn wing(s: &mut Storm, n: &Mark, side: f32, off: f32, on: f32, a: f32) {
    let long = WINGS[1];
    let q = n.ahead(s, 0., off * side, 0.);
    firewall_at(s, q, n.yaw, [long, 3.6], n.seed + side as i32 * 40, on, -side * 0.5);
    for k in 0..9 {
        // Feathers of a wing, not posts of a fence: they bunch up, and every third one stays short.
        let j = n.seed + k;
        let f = ((k as f32 + 0.1 + 0.8 * dice(j, 531)) / 9. - 0.5) * long;
        let back = off + 1.3 * (dice(j, 532) - 0.5);
        let root = n.ahead(s, f * 0.75, back * side, 0.3);
        let high = (5.6 - f.abs() * 0.35) * (0.5 + 0.65 * dice(j, 533));
        let tip = n.ahead(s, f * 1.3, back * side * 1.25, high);
        let d = less(tip, root);
        let far = dot(d, d).sqrt() * (0.85 + 0.15 * (a * 9. + k as f32).sin());
        s.flame(root, [far * on, 1.2 + 1.3 * dice(j, 534)], (n.seed + k * 3) as f32 + side * 60., 1., Some(unit(d)));
        s.flame(root, [far * on * 0.62, 1.9], (n.seed + k * 3) as f32 + side * 60. + 1., 1., Some(unit(d)))
    }
}
pub fn wings(s: &mut Storm, n: &Mark, a: f32) {
    if a > 1.05 {
        return;
    }
    let cut = n.cut();
    let on = eased(a, 0., 0.25) * if cut < 0. { 1. } else { 1. - way(cut, 0., 0.3) };
    // They open a little wider before they shut.
    let wide = n.size * (1. + 0.12 * eased(a, 0.4, 0.85)) * (1. - 0.98 * eased(a, 0.86, 1.05));
    for side in [-1., 1.] {
        wing(s, n, side, wide, on, a)
    }
}
pub fn fold(s: &mut Storm, n: &Mark, a: f32) {
    if a > 1.6 {
        return;
    }
    jar(s, n.p, a, 0.12);
    for k in 0..9 {
        let f = ((k as f32 + 0.5) / 9. - 0.5) * WINGS[1];
        let p = n.ahead(s, f, 0., 0.);
        let wait = f.abs() * 0.025;
        let u = (a - wait) / 0.95;
        if u <= 0. || u >= 1. {
            continue;
        }
        let h = 8.5 * (PI * u.powf(0.42)).sin() * (1. - f.abs() * 0.06);
        let seed = (n.seed + k) as f32;
        s.flame(p, [h, 2.9], seed, 1., None);
        s.flame(p, [h * 0.7, 2.2], seed + 30., 1., None);
        let up = add(p, [0., 1., 0.]);
        s.plume(up, h * 1.1, 3., seed, (a / 1.6).min(0.99));
        starburst(s, up, Spray(8, 13., 0.4, n.seed + k), FIRE, Life(a - wait, 1.), 9.)
    }
    s.glow(add(n.p, [0., 2., 0.]), 10., FIRE, 1.2 * flash(a, 0.35));
    dust_wave(s, n.p, n.size * 1.2, 14, a, n.seed, 0.8);
    if a < 0.05 {
        s.scorch([n.p[0], n.p[2]], 3., [0., 1., 0.7], 1.)
    }
}
pub fn emberburst(s: &mut Storm, n: &Mark, a: f32) {
    if a > 0.9 {
        return;
    }
    let up = add(n.p, [0., 0.8, 0.]);
    s.flame(n.p, [3.4 * (PI * (a / 0.6).min(1.).sqrt()).sin(), 2.4], n.seed as f32, 1., None);
    s.glow(up, 4., FIRE, 1.1 * flash(a, 0.25));
    dust_wave(s, n.p, n.size, 8, a, n.seed, 0.6);
    starburst(s, up, Spray(20, 10., 0.4, n.seed), FIRE, Life(a, 0.8), 9.)
}
pub fn tundra(s: &mut Storm, n: &Mark, a: f32) {
    if a > 5. {
        return;
    }
    for k in 0..13 {
        let (row, i, many, far) = match k {
            0..3 => (0, k, 3., 2.),
            3..7 => (1, k - 3, 4., 4.8),
            _ => (2, k - 7, 6., 7.8),
        };
        let (dx, dz) = (n.yaw + ((i as f32 + 0.5) / many - 0.5) * 1.5).sin_cos();
        let (x, z) = (n.p[0] + dx * far, n.p[2] + dz * far);
        let wait = far * 0.035;
        s.rime(x, z, 1.7 + row as f32 * 0.35, eased(a, wait, wait + 0.2), eased(a, 3., 5.), n.seed + k);
        let up = eased(a, wait, wait + 0.1) * (1. - eased(a, 1.6, 2.));
        for j in 0..3 {
            let w = dice(k * 3 + j + n.seed, 521) * TAU;
            let (sn, cs) = w.sin_cos();
            let (px, pz) = (x + cs * 0.8, z + sn * 0.8);
            let p = [px, s.floor(px, pz) - 0.1, pz];
            let long = up * (0.9 + dice(k * 3 + j, 522));
            let heat = 0.4 + 1.5 * flash(a - wait, 0.4);
            s.ice(Ice::Spire, p, Axis([dx * 0.5 + cs * 0.3, 1., dz * 0.5 + sn * 0.3], w * 3., long, 0.5), heat, 0.)
        }
        let p = [x, s.floor(x, z) + 0.4, z];
        s.puff(p, 2.4, n.seed + k, a - wait, [0.42, 0.52, 0.62])
    }
}
pub fn lance(s: &mut Storm, n: &Mark, a: f32) {
    if a > 1.9 {
        return;
    }
    let up = eased(a, 0., 0.08) * (1. - eased(a, 1.1, 1.35));
    let h = 3.1 * n.size;
    let foot = add(n.p, [0., -0.2, 0.]);
    s.ice(Ice::Crag, foot, Axis([0.1, 1., 0.06], n.seed as f32, h * up, 0.95 * n.size), 0.6 + 2. * flash(a, 0.4), 0.);
    for k in 0..4 {
        let turn = k as f32 / 4. * TAU + n.seed as f32;
        let to = [turn.cos() * 0.6, 1., turn.sin() * 0.6];
        s.ice(
            Ice::Spire,
            round(n.p, turn, 0.45, -0.1),
            Axis(to, turn, h * 0.5 * up, 0.55),
            0.6 + 1.5 * flash(a, 0.4),
            0.,
        )
    }
    s.rime(n.p[0], n.p[2], 1.3 * n.size, eased(a, 0., 0.1), eased(a, 1.2, 1.9), n.seed);
    s.glint(add(n.p, [0., h, 0.]), 2.4, FROST, 1.4 * flash(a, 0.3));
    iceburst(s, add(n.p, [0., 1.2, 0.]), Spray(9, 5., 0.4, n.seed), Life(a - 1.1, 0.8));
    iceburst(s, add(n.p, [0., 0.4, 0.]), Spray(6, 6., 0.35, n.seed + 5), Life(a, 0.8))
}
/// Walls of ice come up ring inside ring, lean in and meet over them.
pub fn burial(s: &mut Storm, n: &Mark, a: f32) {
    let cut = n.cut();
    if a > 1.32 || cut > 0.4 {
        return;
    }
    let gone = if cut < 0. { 1. } else { 1. - way(cut, 0., 0.4) };
    s.rime(n.p[0], n.p[2], n.size * 1.1, eased(a, 0., 0.3), 1. - gone, n.seed);
    for row in 0..3 {
        let (many, wait) = (20 - row * 5, row as f32 * 0.2);
        let up = eased(a, wait, wait + 0.16) * gone;
        let shut = eased(a, wait + 0.18, wait + 0.6);
        for k in 0..many {
            let turn = (k as f32 + row as f32 * 0.5) / many as f32 * TAU;
            let lean = -(0.15 + 0.62 * shut);
            let d = dice(k + row * 30 + n.seed, 531);
            let p = round(n.p, turn, n.size * (0.98 - row as f32 * 0.24), -0.25);
            let kind = if k % 3 > 0 { Ice::Crag } else { Ice::Spire };
            let long = (4.4 + row as f32 * 0.9) * (0.8 + 0.4 * d) * up;
            let heat = 0.35 + 1.6 * flash(a - wait, 0.4) + eased(a, 1., 1.3) * 1.5;
            s.ice(kind, p, Axis([turn.cos() * lean, 1., turn.sin() * lean], d * 9., long, 1.25), heat, 0.)
        }
        jar(s, n.p, a - wait + if a < wait { 9. } else { 0. }, 0.03)
    }
    s.glow(add(n.p, [0., 2.4, 0.]), 6., FROST, 0.8 * eased(a, 0.7, 1.3) * gone)
}
pub fn shatter(s: &mut Storm, n: &Mark, a: f32) {
    if a > 3.4 {
        return;
    }
    jar(s, n.p, a, 0.12);
    let mid = add(n.p, [0., 2., 0.]);
    s.rime(n.p[0], n.p[2], n.size * 1.2, 1., eased(a, 1.4, 3.4), n.seed);
    s.glow(mid, 12., FROST, 1.4 * flash(a, 0.3));
    s.glow(mid, 6., WHITE, 1.5 * flash(a, 0.16));
    s.ring(n.p, n.size * 1.25, FROST, n.seed, a / 0.5);
    // From the middle outwards, one ring of the wall after the other.
    for row in 0..3 {
        for k in 0..8 {
            let p = round(mid, k as f32 / 8. * TAU + row as f32, 1.5 + row as f32 * 2., 0.);
            let seed = n.seed + k * 7 + row * 60;
            iceburst(s, p, Spray(7, 9. + row as f32 * 2., 0.85, seed), Life(a - row as f32 * 0.07, 2.))
        }
    }
    starburst(s, mid, Spray(60, 18., 0.6, n.seed), WHITE, Life(a, 1.1), 6.);
    for k in 0..14 {
        let p = round(n.p, k as f32 / 14. * TAU, n.size * (1. - (-3.5 * a).exp()), 0.8 + a);
        s.puff(p, 3.2 + a * 2., n.seed + k, a / 1.7, RIME_DUST)
    }
}
