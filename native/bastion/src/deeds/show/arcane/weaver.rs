//! The weaver's rifts and masks, and what two elements do where they meet.
use super::kit::*;
use super::{Hue, *};
use crate::deeds::show::forms::{Glow, Life, Spray};
use std::f32::consts::PI;
const PALE_THREAD: Hue = [1.5, 1.45, 1.3];
const DARK_THREAD: Hue = [0.42, 0.2, 1.];

/// Threads of both colours from one point to another, gathering or letting go.
fn threads(s: &mut Storm, a: P3, b: P3, n: i32, on: f32, seed: i32, t: f32) {
    for k in 0..n {
        let pale = k % 2 == 0;
        let bow = (dice(k + seed, 561) - 0.5) * 2.4;
        let (dz, dx) = (dice(k + seed, 562) * TAU).sin_cos();
        let at = |u: f32| {
            let w = (PI * u).sin() * bow * (1. + 0.15 * (t * 5. + k as f32).sin());
            add(part(a, b, u), [dx * w, w.abs() * 0.5, dz * w])
        };
        let (wide, ink) = if pale { (0.045, PALE_THREAD) } else { (0.075, DARK_THREAD) };
        streamer(s, at, 12, wide, ink, on, true)
    }
}
/// Her masks go out to both sides and a rift opens where each comes to stand.
pub fn masks(s: &mut Storm, n: &Mark, a: f32) {
    if a > 0.9 {
        return;
    }
    for (k, side) in [-1., 1.].into_iter().enumerate() {
        let at = n.ahead(s, 0.4, side * 2.6, 0.);
        let (seed, white) = (n.seed + k as i32, k == 1);
        s.gate(at, 2.6, 4.2, eased(a, 0., 0.2) * (1. - eased(a, 0.5, 0.85)), white, seed);
        let from = add(n.p, [0., 2.6, 0.]);
        threads(s, from, add(at, [0., 2.2, 0.]), 5, 1. - way(a, 0.3, 0.8), n.seed + k as i32 * 9, a);
        let tint = if white { WHITE } else { ARCANE };
        starburst(s, add(at, [0., 2., 0.]), Spray(16, 6., 0.45, seed), tint, Life(a - 0.1, 0.7), 2.)
    }
}
pub fn gate(s: &mut Storm, n: &Mark, a: f32) {
    if a > 1.35 {
        return;
    }
    let open = eased(a, 0., 0.45) * (1. - eased(a, 0.95, 1.35));
    s.gate(n.p, 3.6, 5.2, open, n.seed % 2 == 0, n.seed);
    for k in 0..12 {
        let (up, side) = (dice(k + n.seed, 571) * TAU).sin_cos();
        let u = (a * 1.4 + dice(k + n.seed, 572)).fract();
        let p = add(n.p, [side * 2.4 * (1. - u), 2.5 + up * 2.8 * (1. - u), 0.]);
        s.glint(p, 0.5, ARCANE, open * 1.2 * (PI * u).sin())
    }
}
pub fn phantom(s: &mut Storm, n: &Mark, a: f32) {
    if a > 1.2 {
        return;
    }
    let on = eased(a, 0., 0.2) * (1. - eased(a, 0.85, 1.2));
    for side in [-1, 1] {
        let p = n.ahead(s, -0.3, side as f32 * 1.6, 0.4);
        s.gate(p, 1.5, 3.2, on, side > 0, n.seed + side)
    }
    leafstorm(s, add(n.p, [0., 0.4, 0.]), 8, [1.7, 3.], a, [0.4 * on, 2.], n.seed)
}
pub fn fade(s: &mut Storm, n: &Mark, a: f32) {
    if a > 0.8 {
        return;
    }
    for (k, [d1, d2]) in particles(26, n.seed, [581, 582]) {
        let p = round(n.p, d1 * TAU + a, 0.3 + a * 1.4 * d2, n.size * d2 + a * 1.6);
        s.glint(p, 0.42, if k % 2 > 0 { ARCANE } else { WHITE }, 1.3 * (1. - a / 0.8))
    }
}
pub fn snip(s: &mut Storm, n: &Mark, a: f32) {
    let (sn, cs) = n.yaw.sin_cos();
    for k in [-1., 1.] {
        let at = |u: f32| add(n.p, [(u - 0.5) * 1.8 * cs, (u - 0.5) * 1.6 * k, (u - 0.5) * 1.8 * sn]);
        streamer(s, at, 6, 0.09, WHITE, 1. - a / 0.25, true)
    }
}
/// A rift under every friend far off, and the great pair beside her that they will come out of.
pub fn rifts(s: &mut Storm, n: &Mark, a: f32) {
    if a > 1.6 {
        return;
    }
    let open = eased(a, 0.1, 0.7) * (1. - eased(a, 1.25, 1.6));
    for side in [-1, 1] {
        let p = n.ahead(s, -1.2, side as f32 * 3.4, 0.);
        s.gate(p, 4.6, 7.4, open, side > 0, n.seed + side);
        threads(s, add(n.p, [0., 3.2, 0.]), add(p, [0., 3.6, 0.]), 6, open, n.seed + side * 7, a)
    }
    for k in 0..n.path.len() / 3 {
        let on = eased(a, 0.3 + k as f32 * 0.03, 0.8) * (1. - eased(a, 1.12, 1.35));
        s.gate(n.at(k * 3), 1.9, 3.3, on, k % 2 == 0, n.seed + k as i32)
    }
}
pub fn muster(s: &mut Storm, n: &Mark, a: f32) {
    if a > 1.2 {
        return;
    }
    jar(s, n.p, a, 0.05);
    s.ring(n.p, n.size, ARCANE, n.seed, a / 0.6);
    s.ring(n.p, n.size * 0.8, DAWN, n.seed + 1, (a - 0.12) / 0.6);
    s.glow(add(n.p, [0., 2.5, 0.]), 7., ARCANE, flash(a, 0.4));
    starburst(s, add(n.p, [0., 2., 0.]), Spray(36, 11., 0.5, n.seed), WHITE, Life(a, 1.), 2.)
}
pub fn homecome(s: &mut Storm, n: &Mark, a: f32) {
    if a > 1.4 {
        return;
    }
    s.gate(n.p, n.size, n.size * 1.35, 1. - eased(a, 0.1, 0.5), n.seed % 2 == 0, n.seed);
    for k in 0..12 {
        let u = (a * 0.8 + k as f32 / 12.).fract();
        s.glint(round(n.p, k as f32 * 2.4 + a * 2.5, 0.7, u * 2.4), 0.4, DAWN, (1. - a / 1.4) * 1.3)
    }
}
/// Frost meets thunder: the ice on them carries it, and is blown off.
pub fn conduct(s: &mut Storm, n: &Mark, a: f32) {
    if a > 1.1 {
        return;
    }
    let y = s.floor(n.p[0], n.p[2]);
    if a < 0.3 {
        for k in 0..(4. + n.size / 2.).ceil() as i32 {
            let far = n.size * (0.5 + 0.4 * dice(k + n.seed, 612));
            let mut to = round(n.p, dice(k + n.seed, 611) * TAU, far, 0.);
            to[1] = y + 0.2;
            s.arc(n.p, to, n.seed + k * 5, 0.5 + n.size * 0.08, Glow(VIOLET_BOLT, 1. - a / 0.32), 1.)
        }
    }
    s.glow(n.p, n.size * 1.2, THUNDER, 1.1 * flash(a, 0.22));
    let many = (5. + n.size * 2.).ceil() as i32;
    iceburst(s, n.p, Spray(many, 7. + n.size * 0.6, 0.3 + n.size * 0.05, n.seed), Life(a, 1.1))
}
/// Frost meets fire: a hard white cloud that throws them back.
pub fn steam(s: &mut Storm, n: &Mark, a: f32) {
    if a > 1.6 {
        return;
    }
    let many = 5 + (n.size * 1.6).round() as i32;
    for k in 0..many {
        let turn = k as f32 / many as f32 * TAU + n.seed as f32;
        let p = round(n.p, turn, n.size * 0.8 * (1. - (-4. * a).exp()), 0.2 + a * 1.5);
        s.puff(p, n.size * 0.75 + a, n.seed + k, a / 1.5, [0.62, 0.66, 0.7])
    }
    let foot = [n.p[0], s.floor(n.p[0], n.p[2]), n.p[2]];
    s.ring(foot, n.size, WHITE, n.seed, a / 0.35);
    s.glow(n.p, n.size, FIRE, 0.8 * flash(a, 0.2))
}
/// Six lights are full: they leave her and meet overhead.
pub fn six(s: &mut Storm, n: &Mark, a: f32) {
    if a > 0.75 {
        return;
    }
    let u = eased(a, 0., 0.6);
    for k in 0..6 {
        let turn = k as f32 / 6. * TAU + a * (3. + 8. * u);
        s.glint(round(n.p, turn, 1.6 * (1. - u) + 0.1, 1.5 + u * 2.4), 1.4, STAR, 1.8)
    }
    s.glow(add(n.p, [0., 3.9, 0.]), 1. + 3. * u, STAR, 1.2 * u)
}
pub fn replay(s: &mut Storm, n: &Mark, a: f32) {
    if a > 0.7 {
        return;
    }
    jar(s, n.p, a, 0.07);
    let u = way(a, 0., 0.12);
    let (from, to) = (n.at(0), add(n.p, [0., 1., 0.]));
    streamer(s, |k| part(from, to, u * k), 10, 0.5, STAR, 1. - a / 0.5, false);
    s.ring(n.p, n.size, STAR, n.seed, a / 0.5);
    starburst(s, to, Spray(40, 14., 0.6, n.seed), STAR, Life(a - 0.08, 0.8), 8.)
}
