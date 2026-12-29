//! The black sun gathers light and pulls up loose rock.
mod sunfall;
use super::super::super::arcane::{sun, wreck};
use super::debris::{rends, rubble};
use super::kit::*;
use super::night::{COAL, wave};
use super::*;
use std::f32::consts::PI;
pub(super) use sunfall::{cardshot, sunfall};

/// Metres over the ground of the black sun's middle at second `t` of her great move.
pub fn height(t: f32) -> f32 {
    let hang = 9.5 + 1.6 * eased(t, 0.6, sun::SNAP);
    let u = way(t, sun::DROPS, sun::LAND);
    hang + (1.1 - hang) * u * u * u
}
/// Whether something `across` metres off the middle would stand in the light, or within `spare` of it.
fn in_light(across: f32, spare: f32) -> bool {
    (across.abs() - sun::LANE).abs() < sun::HALF + spare
}
pub fn dusk(s: &mut Storm, n: &Mark, a: f32) {
    let cut = n.cut();
    // Broken off: the light runs back at once.
    let left = if cut < 0. { 1. } else { 1. - way(cut, 0., 0.5) };
    if left <= 0. || a > sun::LAND + 2.6 {
        return;
    }
    // The lanes stay lit until the last of the cards has struck.
    let after = eased(a, sun::LAND + 1.95, sun::LAND + 2.55);
    let dark = eased(a, 0.15, 1.1) * left * (1. - after);
    let tense = eased(a, 0.8, sun::SNAP);
    let mood = if a < sun::LAND { tense } else { 1. - after };
    s.shade(n.p, sun::R, dark, [n.yaw, (0.55 + 0.45 * tense) * (1. - after), mood, a]);
    if a >= sun::LAND + 0.45 {
        return;
    }
    let h = height(a);
    let heart = add(n.p, [0., h, 0.]);
    crown(s, n, a, heart, left);
    if cut >= 0. {
        return;
    }
    if a < sun::DROPS {
        // In the hush all of it hangs where it was.
        feed(s, n, a.min(sun::SNAP), h, tense)
    }
}
/// Cards and leaves wheel about the black sun, two rings against each other; they stop as she does and fall with it.
fn crown(s: &mut Storm, n: &Mark, a: f32, heart: P3, left: f32) {
    let on = eased(a, 0.45, 1.3) * left;
    if on <= 0. || a > sun::LAND {
        return;
    }
    let t = a.min(sun::SNAP);
    let drop = way(a, sun::DROPS, sun::LAND);
    let turned = t * 0.8 + 1.6 * eased(t, 0.9, sun::SNAP).powi(2);
    let out = n.size * 0.46 * (0.4 + 0.6 * on) * (1. - 0.3 * drop);
    for k in 0..12 {
        let turn = k as f32 / 12. * TAU + turned;
        let (sn, cs) = turn.sin_cos();
        let own = [(k % 5) as f32, 0.5 + 1.1 * eased(a, 1., sun::SNAP), 0., k as f32];
        s.deal(add(heart, [sn * out, cs * 1.5, cs * out]), [turn, 0., 0.], 3.4 * on, own)
    }
    for k in 0..44 {
        let turn = k as f32 / 44. * TAU - turned * 1.3;
        let (sn, cs) = turn.sin_cos();
        let wide = out * (1.3 + 0.12 * dice(k, 1131));
        let p = add(heart, [sn * wide, -sn * 2.2, cs * wide]);
        s.page(p, [turn, 0.3, dice(k, 1132) - 0.5], [1.6 * on; 3], 1.1)
    }
}
/// The light it drinks: stars off the ground, the ground itself in lumps. The sun is the library's (lent.rs).
fn feed(s: &mut Storm, n: &Mark, a: f32, h: f32, tense: f32) {
    let on = eased(a, 0.35, 0.8);
    for (_, [d1, d2, d3]) in particles(90, n.seed, [351, 352, 353]) {
        let u = (a * (0.35 + 0.5 * d3) + d1).fract();
        let out = sun::R * d2.sqrt() * (1. - u).powf(0.7) + 1.;
        let p = round(n.p, d3 * TAU + a * 0.5 + u * 2., out, 0.2 + (h - 0.5) * u * u);
        s.glint(p, 0.32 + 0.3 * d1, STAR, on * (u * 6.).min(1.) * (1. - u) * 1.3)
    }
    floating_rock(s, n, a, h, tense);
    if a > 0.9 {
        jar(s, n.p, 0., 0.012 * tense)
    }
}
fn floating_rock(s: &mut Storm, n: &Mark, a: f32, h: f32, tense: f32) {
    // Slabs of the ground come loose and hang under it; the snap lets go of them.
    for (k, [d1, d2, d3]) in particles(46, n.seed, [361, 362, 363]) {
        let out = (0.25 + 0.75 * d1.sqrt()) * sun::R * 0.9;
        let (dz, dx) = (d2 * TAU + a * 0.12).sin_cos();
        let u = eased(a, 0.7 + d3 * 0.5, sun::DROPS);
        if u <= 0. || in_light((dx * n.yaw.cos() - dz * n.yaw.sin()) * out, 0.5) {
            continue;
        }
        let out = out * (1. - 0.3 * u);
        let (x, z) = (n.p[0] + dx * out, n.p[2] + dz * out);
        let w = 0.35 + 0.75 * d2;
        let p = [x, s.floor(x, z) + u * (h - 3.) * (0.25 + 0.6 * d3), z];
        let heat = 0.12 + 0.35 * tense * d3;
        s.from(n.p[0] + k as f32 * 0.07, n.p[2], k);
        s.rubble(Relic::Rock, p, [w, w * 0.6, w * 0.85], [d1 * 9. + a * d3, a * (0.6 + d1), d2 * 4.], heat)
    }
}
