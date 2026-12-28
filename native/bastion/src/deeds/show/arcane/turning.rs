//! How the master becomes the next of herself: the storm she goes in, the goddess's arrival out of her book, and the
//! crowning of the empress.
use super::kit::*;
use super::{Hue, *};
use std::f32::consts::PI;

/// The seam runs up her in this many seconds, the last of the change.
pub const SEAM: f32 = 0.75;
/// She turns: a storm of stars and leaves with the next of her inside it.
pub fn turned(s: &mut Storm, n: &Mark, a: f32, r: &Court) {
    let third = n.path[0] == 1.;
    let (old, next, tint) = if third { (Id::Goddess, Id::Empress, SUN) } else { (Id::Witch, Id::Goddess, ARCANE) };
    let change = r.of(old).clip(Verse::Change).seconds;
    let lasts = change + r.of(next).beat(Verse::Arise, third as usize);
    if a > lasts + 0.15 {
        return;
    }
    let u = eased(a, 0.05, change * 0.8) * (1. - eased(a, lasts - 0.05, lasts + 0.15));
    // Drawn in to her at the last, so that what breaks out comes from there.
    let shut = eased(a, lasts - 0.4, lasts);
    let left = change - a;
    if left <= SEAM && a < change + 0.2 {
        let up = 1. + (n.size + 3.8) * (1. - left / SEAM);
        hem(s, n, a, up, tint, 1. - eased(up, n.size + 1.6, n.size + 3.2))
    }
    for k in 0..if third { 90 } else { 80 } {
        let [d1, d2] = [431, 432].map(|j| dice(k + n.seed, j));
        let turn = d1 * TAU + a * (2.4 + 2. * u);
        let out = (1.7 + 1.6 * d2 + (1. - u) * 4.) * (1. - 0.5 * shut);
        let p = round(n.p, turn, out, 0.4 + 6.2 * (d2 + a * 0.3).fract());
        let size = 0.75 * (u * 1.6).min(1.) * (1. - 0.4 * shut);
        s.page(p, [-turn, 0.2, (d1 - 0.5) * 0.9], [size; 3], if third { 1. } else { 0.7 })
    }
    for k in 0..5 {
        let f = k as f32;
        let line = |v: f32| {
            let turn = f / 5. * TAU + a * (3. + 5. * u) - (1. - v) * 2.6;
            let high = 0.2 + 6.4 * (v + a * 0.4 + f * 0.2).fract();
            let out = (3.6 - 1.4 * u) * (1. - 0.6 * shut) * (0.7 + 0.3 * high.sin());
            round(n.p, turn, out, 0.3 + 6. * v * u)
        };
        streamer(s, line, 18, 0.24, if k % 2 > 0 { tint } else { STAR }, u * 0.9, false)
    }
    for k in 0..70 {
        let [d1, d2] = [421, 422].map(|j| dice(k + n.seed, j));
        let v = (a * (0.5 + d1) + d2).fract();
        let out = (1.2 + 4.2 * (1. - v) * (1. - 0.4 * u)) * (1. - 0.65 * shut);
        let p = round(n.p, d2 * TAU + a * 4., out, v * 7.);
        s.glint(p, 0.4 + 0.4 * d1, if k % 3 > 0 { tint } else { STAR }, u * 1.5 * (PI * v).sin())
    }
}
/// Light runs round her where the seam is, and sparks fall off it.
fn hem(s: &mut Storm, n: &Mark, a: f32, up: f32, tint: Hue, on: f32) {
    for k in 0..3 {
        let line = |v: f32| {
            let turn = k as f32 / 3. * TAU + a * 9. + v * 2.;
            round(n.p, turn, 1.35 + 0.1 * (turn * 3.).sin(), up + 0.14 * (turn * 2. + a * 6.).sin())
        };
        streamer(s, line, 14, 0.2, if k > 0 { tint } else { WHITE }, on, false)
    }
    for k in 0..26 {
        let [d1, d2] = [441, 442].map(|j| dice(k + n.seed, j));
        let v = (a * 2.4 + d2).fract();
        let p = round(n.p, d1 * TAU + a * 5., 1.2 + 0.7 * v, up - 1.6 * v * v);
        s.glint(p, 0.45, tint, 1.7 * on * (1. - v))
    }
}
/// The goddess has arrived: her book has burst open and the leaves stand back from her.
pub fn bloom(s: &mut Storm, n: &Mark, a: f32) {
    if a > 1.8 {
        return;
    }
    jar(s, n.p, a, 0.4);
    let heart = add(n.p, [0., 3., 0.]);
    s.glow(heart, 8., ARCANE, flash(a, 0.18));
    s.ring(n.p, n.size, ARCANE, n.seed, a / 0.6);
    s.ring(n.p, n.size * 0.75, FROST, n.seed + 1, (a - 0.1) / 0.6);
    for k in 0..60 {
        let [d1, d2] = [461, 462].map(|j| dice(k + n.seed, j));
        let out = 1.4 + 7.5 * (1. - (-3. * a).exp()) * (0.5 + 0.5 * d2);
        let turn = d1 * TAU + a * 0.7;
        let p = round(n.p, turn, out, 1. + 4.5 * d2 + a * (d1 - 0.3));
        let size = 0.95 * (1. - eased(a, 0.9, 1.8));
        s.page(p, [-turn, a * 3. * d1, a * 4. * d2], [size; 3], 2.6 - a)
    }
    starburst(s, heart, 60, 15., 0.7, STAR, a, n.seed, 1.1, 3.)
}
/// Ice, leaves and thunder draw together behind her into a disc; it shuts, and she is crowned.
pub fn gather(s: &mut Storm, n: &Mark, a: f32) {
    if a > 0.85 {
        return;
    }
    let g = n.ahead(s, -0.75, 1.35, 0.);
    let p = [g[0], n.p[1] + 4.75, g[2]];
    let u = eased(a, 0., 0.85);
    for k in 0..54 {
        let [d1, d2, d3] = [501, 502, 503].map(|j| dice(k + n.seed, j));
        let turn = d1 * TAU + a * 3. + u * 3.;
        let (sn, cs) = turn.sin_cos();
        let out = (2.4 + 6.5 * d2) * (1. - u) + 1.1;
        let high = sn * out * (0.6 + 0.4 * u) + (d3 - 0.5) * 3. * (1. - u);
        let at = add(p, [cs * out * n.yaw.cos(), high, -cs * out * n.yaw.sin()]);
        match k % 3 {
            0 => s.ice(Ice::Shard, at, [cs, sn, d3], d1 * 9., 0.9, 0.5, 1. + u, 0.),
            1 => s.page(at, [n.yaw, a * 4., turn], [0.7; 3], 2.4),
            _ => s.glint(at, 0.9, THUNDER, 1.4),
        }
    }
}
pub fn crowned(s: &mut Storm, n: &Mark, a: f32) {
    if a > 2.2 {
        return;
    }
    jar(s, n.p, a, 0.5);
    let crown = add(n.p, [0., 4.4, 0.]);
    s.glow(crown, 7., SUN, 0.9 * flash(a, 0.3));
    s.glow(crown, 3.5, WHITE, 0.9 * flash(a, 0.14));
    s.ring(n.p, n.size * 1.1, SUN, n.seed, a / 0.7);
    s.ring(n.p, n.size * 0.8, ARCANE, n.seed + 1, (a - 0.09) / 0.7);
    let near = 1.5 + 5. * (1. - (-4. * a).exp());
    let long = 4.5 * (1. - way(a, 0.1, 0.8));
    for k in 0..18 {
        let turn = k as f32 / 18. * TAU;
        let high = (turn * 2.).sin() * 0.5;
        let line = |u: f32| round(crown, turn, near + long * (1. - u), high);
        streamer(s, line, 4, 0.3, SUN, 1. - way(a, 0.2, 0.8), false)
    }
    let heart = add(n.p, [0., 4., 0.]);
    starburst(s, heart, 80, 20., 0.7, SUN, a, n.seed, 1.3, 7.);
    iceburst(s, heart, 26, 11., 0.6, a, n.seed, 1.8);
    dust_wave(s, n.p, n.size * 1.2, 20, a, n.seed, 1.4)
}
