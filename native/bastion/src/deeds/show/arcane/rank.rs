//! The lesser court: rings of fire, chains, cold, the long shot, the fist, the hymn.
use super::kit::*;
use super::*;
use crate::deeds::show::forms::{Axis, Glow, Life, Spray};

pub fn firering(s: &mut Storm, n: &Mark, a: f32) {
    if a > 0.9 {
        return;
    }
    jar(s, n.p, a, 0.02);
    let u = 1. - (1. - way(a, 0., 0.5)).powi(2);
    for k in 0..26 {
        let q = round(n.p, k as f32 / 26. * TAU, n.size * u, 0.);
        let p = [q[0], s.floor(q[0], q[2]), q[2]];
        let h = 1.9 * (std::f32::consts::PI * (a / 0.7).min(1.).powf(0.6)).sin();
        s.flame(p, [h, 1.2], (n.seed + k) as f32, 0.95, None)
    }
    dust_wave(s, n.p, n.size, 16, a, n.seed, 0.8);
    if a < 0.05 {
        s.scorch([n.p[0], n.p[2]], 1.5, [0., 1., 0.3], 1.)
    }
}
pub fn drawn(s: &mut Storm, n: &Mark, a: f32) {
    if a <= 0.36 {
        s.arc(add(n.p, [0.6, 7., 0.]), n.p, n.seed, 0.8, Glow(VIOLET_BOLT, 1. - a / 0.4), 1.);
        s.glow(n.p, 2.2, THUNDER, 0.9)
    }
}
pub fn link(s: &mut Storm, n: &Mark, a: f32) {
    if a <= 0.3 {
        s.arc(n.at(0), n.p, n.seed, 0.8 * n.size, Glow(VIOLET_BOLT, 1. - a / 0.3), 1.);
        s.glint(n.p, 1.6, WHITE, 1.4 * flash(a, 0.25))
    }
}
pub fn coldfan(s: &mut Storm, n: &Mark, a: f32) {
    if a > 3. {
        return;
    }
    let y = s.floor(n.p[0], n.p[2]);
    for (k, [d1, d2]) in particles(30, n.seed, [591, 592]) {
        let u = way(a, d1 * 0.16, 0.45 + d1 * 0.16);
        if u <= 0. || u >= 1. {
            continue;
        }
        let (dx, dz) = (n.yaw + (d2 - 0.5) * 1.2).sin_cos();
        let far = 0.6 + n.size * (1. - (1. - u) * (1. - u));
        let p = [n.p[0] + dx * far, y + 1.2 - 0.7 * u + d1 * 0.5, n.p[2] + dz * far];
        s.from(0., 0., 7);
        s.ice(Ice::Shard, p, Axis([dx, -0.1, dz], a * 14., 0.7, 0.3), 1.2, 0.);
        if k % 2 == 1 {
            s.puff(add(p, [0., -0.3, 0.]), 1.6 + u, n.seed + k, u, [0.45, 0.55, 0.66])
        }
    }
    for k in 0..5 {
        let (dx, dz) = (n.yaw + (k as f32 / 4. - 0.5) * 0.95).sin_cos();
        let far = 2.4 + (k % 2) as f32 * 2.4;
        s.rime(n.p[0] + dx * far, n.p[2] + dz * far, 1.4, eased(a, 0.1, 0.35), eased(a, 1.6, 3.), n.seed + k)
    }
}
pub fn longshot(s: &mut Storm, n: &Mark, a: f32) {
    if a > 0.6 {
        return;
    }
    let (from, to) = (n.p, n.ahead(s, n.size, 0., 1.));
    let u = way(a, 0., 0.09);
    s.beam(from, part(from, to, u), 0.5, ARCANE, n.seed as f32, a / 0.5);
    streamer(s, |k| part(from, to, u * k), 6, 0.1, WHITE, 1. - a / 0.35, false);
    for k in 1..7 {
        let p = part(from, to, k as f32 / 7.);
        starburst(s, p, Spray(4, 4., 0.35, n.seed + k), STAR, Life(a - k as f32 * 0.012, 0.5), 2.)
    }
    s.glint(from, 2.6, ARCANE, 1.6 * flash(a, 0.2))
}
pub fn knuckle(s: &mut Storm, n: &Mark, a: f32) {
    if a <= 0.3 {
        s.glint(n.p, 1.7, ARCANE, 1.5 * flash(a, 0.2));
        starburst(s, n.p, Spray(8, 6., 0.3, n.seed), ARCANE, Life(a, 0.35), 6.)
    }
}
/// Light runs along the way from her scroll into the wounded: threads that wind about each other, never one band.
/// `wide`: how far they swing apart.
fn grace(s: &mut Storm, n: &Mark, a: f32, wide: f32) {
    let (from, to) = (n.at(0), n.p);
    let u = eased(a, 0., 0.3);
    let fade = 1. - way(a, 0.45, 0.8);
    let at = |k: f32| add(part(from, to, k), [0., (std::f32::consts::PI * k).sin() * 1.3, 0.]);
    let way_ = unit(less(to, from));
    let across = [way_[2], 0., -way_[0]];
    for (k, [d1, d2]) in particles(6, n.seed, [606, 607]) {
        // Each is a stretch of its own that follows the one before it.
        let tail = (way(a, 0.12, 0.75) * (0.8 + 0.4 * d1)).min(1.);
        let head = (u * (0.86 + 0.2 * d2)).min(1.);
        if head <= tail + 0.02 {
            continue;
        }
        let thread = |v: f32| {
            let q = tail + (head - tail) * v;
            let turn = q * (5. + 3. * d1) + k as f32 * 1.05 - a * 5.;
            let swing = wide * (0.5 + 0.9 * d2) * (std::f32::consts::PI * q).sin();
            let p = add(at(q), mul(across, turn.cos() * swing));
            [p[0], p[1] + turn.sin() * swing, p[2]]
        };
        wisp(s, thread, 22, 0.016 + 0.02 * d1, 0.75, if k % 3 == 0 { WHITE } else { DAWN }, 0.9 * fade)
    }
    for k in 0..6 {
        s.glint(at((a * 1.6 + k as f32 / 6.).fract()), 0.45, DAWN, u * fade)
    }
    let t = a - 0.25;
    if t <= 0. {
        return;
    }
    for k in 0..10 {
        let v = (t * (0.8 + 0.6 * dice(k + n.seed, 601))).min(1.);
        s.glint(round(n.p, k as f32 * 2.4 + t * 3., 0.6, -0.9 + v * 2.), 0.42, DAWN, 1.3 * (1. - v))
    }
}
pub fn ray(s: &mut Storm, n: &Mark, a: f32) {
    if a < 1.2 {
        grace(s, n, a, 0.13)
    }
}
pub fn hymn(s: &mut Storm, n: &Mark, a: f32) {
    if a > 1.4 {
        return;
    }
    grace(s, n, a, 0.2);
    let y = s.floor(n.p[0], n.p[2]);
    // A few threads come down on the healed one and wind about him.
    for (k, [d1, d2, d3]) in particles(7, n.seed, [608, 609, 610]) {
        let t = way(a, 0.3 * d1, 0.75 + 0.45 * d2);
        let (top, foot) = (4.6 * (1. - way(t, 0.45, 1.)), 4.6 * (1. - way(t, 0., 0.6)));
        if top <= foot + 0.05 {
            continue;
        }
        let at = |v: f32| {
            let h = top + (foot - top) * v;
            round([n.p[0], y, n.p[2]], d3 * TAU + h * 1.1, 0.22 + 0.32 * d2 + 0.05 * h, h)
        };
        wisp(s, at, 16, 0.014 + 0.016 * d1, 0.8, if k % 3 == 0 { WHITE } else { DAWN }, 0.8)
    }
}
