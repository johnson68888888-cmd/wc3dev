//! The walk nobody sees: black cuts hang through the crowd, nothing moves but the light along them; then fingers snap
//! and all of them open at once.
use super::super::super::arcane::{moment, trine};
use super::debris::rubble;
use super::kit::*;
use super::night::{COAL, sparks, wave};
use super::*;
use crate::deeds::show::forms::{Glow, Life, Spray, Stamp};
use std::f32::consts::PI;

const SOOT: Hue = [0.045, 0.035, 0.05];
pub fn thousand(s: &mut Storm, n: &Mark, a: f32) {
    if a > moment::SNAP + 0.9 {
        return;
    }
    let cut = n.cut();
    let left = if cut < 0. || a > moment::SNAP { 1. } else { 1. - eased(cut, 0., 0.25) };
    if left <= 0. {
        return;
    }
    held_breath(s, n, a, left);
    leaves(s, n, a, left);
    for k in 0..moment::CUTS {
        one_cut(s, n, a, k as i32, left)
    }
    if a < moment::CUTS as f32 * moment::EVERY {
        jar(s, n.p, a % moment::EVERY, 0.025)
    }
    // The light goes out of the ground they stand on.
    let dark = a / (moment::SNAP + 0.5);
    for k in 0..if dark < 1. { 16 } else { 0 } {
        let f = k as f32;
        let q = round(n.p, f * 2.4 + a * 0.5, n.size * ((f + 0.5) / 16.).sqrt() * 0.85, 0.);
        let p = [q[0], s.floor(q[0], q[2]) + 0.35, q[2]];
        s.puff(p, 3., n.seed + k + 60, 0.12 + 0.88 * dark, SOOT)
    }
}
/// The cut `k`: its middle, half its length and how it lies in the eye.
fn one_cut(s: &mut Storm, n: &Mark, a: f32, k: i32, left: f32) {
    let f = k as f32;
    let since = a - f * moment::EVERY;
    if since <= 0. {
        return;
    }
    let d = |j: i32| dice(k + n.seed, 1000 + j);
    let p = n.ahead(s, (d(1) - 0.5) * n.size * 1.05, (d(2) - 0.5) * n.size * 1.05, 1.5 + 1.9 * d(4));
    let sign = if k % 2 > 0 { 1. } else { -1. };
    let roll = sign * (0.1 + 0.95 * d(3).powf(1.3));
    let half = 7.4 + 4.4 * d(5);
    let yaw = facing(s, n.yaw, p[0], p[2]);
    let along = |u: f32| {
        let out = roll.cos() * half * u;
        add(p, [yaw.cos() * out, roll.sin() * half * u, -yaw.sin() * out])
    };
    let b = a - moment::SNAP - f * 0.012;
    let open =
        if b < 0. { 0.04 * (1. + (a * 40. + f).sin()) } else { eased(b, 0., 0.07) * (1. - eased(b, 0.13, 0.34)) };
    let light = left * (1. - eased(b, 0.18, 0.36)) * (1. + 1.2 * flash(since, 0.14));
    let long = half * eased(since, 0., 0.055);
    s.piece_of(Piece::Slit, p, [yaw, 0., roll], [long, 1.5, 1.], [open, light, f * 3.7 + (n.seed % 90) as f32, a]);
    // She passes, no more than a tear of shadow with a spark at its tip.
    for j in 0..6 {
        let old = since - j as f32 * 0.009;
        if old > 0. && old < 0.5 {
            s.puff(along((j as f32 / 2.5 - 1.) * sign), 1.7, n.seed + k * 7 + j, old / 0.5, SOOT)
        }
    }
    if since < 0.09 {
        s.glint(along(sign * (2. * (since / 0.09) - 1.)), 2.2, WHITE, 2.)
    }
    // While all stands still a light runs along every edge.
    if b < 0. {
        s.glint(along((a * 1.9 + f * 0.37).fract() * 1.8 - 0.9), 0.55, WHITE, 1.5 * left)
    } else if b < 0.7 {
        for u in [-0.5, 0.1, 0.6] {
            starburst(s, along(u), Spray(5, 13., 0.5, k), SUN, Life(b, 0.6), 9.)
        }
    }
}
/// Where the card `k` hangs over them.
fn hanging(s: &Storm, n: &Mark, k: usize) -> (P3, f32) {
    let turn = n.yaw + (k as f32 + 0.5) / moment::CARDS as f32 * TAU;
    let (x, z) = (n.p[0] + turn.sin() * n.size * 0.86, n.p[2] + turn.cos() * n.size * 0.86);
    ([x, s.floor(x, z) + 6.6 + (k % 2) as f32, z], turn)
}
/// Time stands: frost runs over the ground, and one card after the other looks down on them.
fn held_breath(s: &mut Storm, n: &Mark, a: f32, left: f32) {
    let snap = moment::SNAP;
    let melt = eased(a, snap, snap + 0.3).max(1. - left);
    for k in 0..9 {
        let f = k as f32;
        let q = round(n.p, f * 0.785, if k > 0 { n.size * 0.62 } else { 0. }, 0.);
        s.rime(q[0], q[2], 5., eased(a, 0.03 + 0.02 * f, 0.4 + 0.02 * f), melt, n.seed + k)
    }
    for k in 0..if a > snap { 0 } else { moment::CARDS } {
        let f = k as f32;
        let (p, turn) = hanging(s, n, k);
        let u = eased(a, 0.08 + f * 0.08, 0.24 + f * 0.08) * left;
        let heat = 0.4 + 1.6 * flash(a - 0.2 - f * 0.08, 0.25) + 1.2 * eased(a, snap - 0.35, snap);
        s.deal(p, [turn + PI + (1. - u) * 6., 0.75, 0.], 3. * u, [(k % 3) as f32, heat, 0., f])
    }
}
struct Hung {
    r: f32,
    turn: f32,
    high: f32,
    tip: f32,
}
/// Where the loose leaf `k` hangs in the crowd, and how it is turned.
fn hung(n: &Mark, k: i32) -> Hung {
    let f = k as f32;
    let r = n.size * ((f + 0.5) / 110.).sqrt() * 1.02;
    Hung { r, turn: f * 2.4, high: 0.8 + 5.2 * dice(k, 1201), tip: dice(k, 1202) * TAU }
}
/// She goes to pieces as leaves; they blow through the crowd and stand still in the air.
fn leaves(s: &mut Storm, n: &Mark, a: f32, left: f32) {
    for k in 0..if a > moment::SNAP { 0 } else { 110 } {
        let h = hung(n, k);
        let u = 1. - (1. - way(a, 0.02 + 0.1 * dice(k, 1203), 0.4)).powi(3);
        if u <= 0. {
            continue;
        }
        let (r, f) = h.turn.sin_cos();
        // Hardly anything moves once they hang.
        let sway = 0.06 * (a * 2. + k as f32).sin();
        let back = -n.size * 1.1 * (1. - u);
        let p = n.ahead(s, back + f * h.r * u, r * h.r * u, 2.4 + (h.high - 2.4) * u + sway);
        let turned = [h.tip + (1. - u) * 8., h.tip * 0.7 + (1. - u) * 5., sway];
        s.page(p, turned, [0.95 * left; 3], 0.5 + flash(a - 0.4, 0.3))
    }
}
/// Cut through and flung out: each leaf in two halves that flutter down.
fn halves(s: &mut Storm, n: &Mark, a: f32) {
    for k in 0..if a > 1.7 { 0 } else { 120 } {
        let half = if k % 2 > 0 { 1. } else { -1. };
        let h = hung(n, k >> 1);
        let fling = (1. - (-3.4 * a).exp()) * (1.6 + 3.2 * dice(k, 1204));
        let ((r0, f0), (r1, f1)) = (h.turn.sin_cos(), (h.turn + half * 0.5).sin_cos());
        let y = (h.high + 1.6 * fling * dice(k, 1205) - 2.6 * a * a).max(0.12);
        let p = n.ahead(s, f0 * h.r + f1 * fling, r0 * h.r + r1 * fling, y);
        let size = 0.95 * (1. - eased(a, 0.9, 1.7));
        let spin = a * (3. + 5. * dice(k, 1206)) * half;
        s.page(p, [h.tip + spin, h.tip * 0.7 + spin, half], [size * 0.5, size, size], 2. * flash(a, 0.6))
    }
}
pub fn sundered(s: &mut Storm, n: &Mark, a: f32) {
    if a > 2.6 {
        return;
    }
    jar(s, n.p, a, 0.45);
    // Every card lets its lightning go, all at once, and the frost goes to pieces.
    iceburst(s, add(n.p, [0., 0.6, 0.]), Spray(24, 16., 0.7, n.seed), Life(a, 1.5));
    for k in 0..if a > 0.55 { 0 } else { moment::CARDS } {
        let i = k as i32;
        let (p, turn) = hanging(s, n, k);
        let own = [(k % 3) as f32, 2.6, way(a, 0.05, 0.5), k as f32];
        s.deal(p, [turn + PI, 0.75, 0.], 3. + a, own);
        let r = n.size * if k % 2 > 0 { 0.3 } else { 0.55 };
        let (x, z) = (n.p[0] + (turn + 0.4).sin() * r, n.p[2] + (turn + 0.4).cos() * r);
        let to = [x, s.floor(x, z), z];
        s.arc(p, to, n.seed + i * 7, 1.9, Glow(VIOLET_BOLT, 1. - a / 0.34), 1.);
        starburst(s, to, Spray(8, 11., 0.5, n.seed + i), THUNDER, Life(a, 0.5), 9.)
    }
    halves(s, n, a);
    s.glow(add(n.p, [0., 1.8, 0.]), 9., SUN, 1.1 * flash(a - 0.03, 0.2));
    // A beat of nothing but the open cuts, then the ground.
    fires(s, n, a - 0.07);
    rubble(s, n.p, Spray(36, 15., 0.7, n.seed), a - 0.07, 0.8);
    dust_wave(s, n.p, n.size * 1.35, 22, a, n.seed, 1.3)
}
/// The ground has been cut as well: it slips along the lines, and fire wells up out of them.
fn fires(s: &mut Storm, n: &Mark, a: f32) {
    if a <= 0. || a > 2.2 {
        return;
    }
    for k in 0..4 {
        let d = |j: i32| dice(k + n.seed, 1330 + j);
        let f = k as f32;
        let yaw = n.yaw + f / 4. * PI + 0.3 * d(1);
        let mid = ahead(s, n.p, yaw, 0., (if k % 2 > 0 { 1. } else { -1. }) * (1. + 4. * d(2)), 0.);
        let half = n.size * (0.62 + 0.22 * d(3));
        let b = a - f * 0.022;
        let wide = 0.15 + 0.75 * eased(b, 0., 0.6);
        let c = wave(mid, yaw, [wide, half], [4.6 + 1.6 * d(4), 1.9], b, [0.12, 0.2, 0.5], n.seed + k * 5);
        s.breaker(Piece::Fire, c, 0.16);
        let (sn, cs) = yaw.sin_cos();
        let line = |u: f32| [mid[0] + sn * (2. * u - 1.) * half, mid[2] + cs * (2. * u - 1.) * half];
        sparks(s, line, 14, b, n.seed + k);
        s.crack(line(0.), line(1.), 1.5, COAL, 0.9 * (1. - eased(a, 0.7, 2.)), n.seed + k);
        for i in 0..8 {
            let j = n.seed + k * 17 + i;
            let side = if i % 2 > 0 { 1.5 } else { -1.5 };
            let p = ahead(s, mid, yaw, (((i >> 1) as f32 + 0.5) / 2. - 1.) * half * 0.9, side, 0.6 + b);
            let away = (p[2] - mid[2]).atan2(p[0] - mid[0]);
            s.crust(Stamp([p[0], p[2]], 1. + 1.3 * dice(j, 1341), away), Life(b - 0.03, 0.22), j);
            if i < 4 {
                s.dust(p, 2. + 2. * b, j, 0.1 + b * 0.8)
            }
        }
    }
    s.glow(add(n.p, [0., 1.5, 0.]), moment::R * 0.7, SUN, 0.5 * flash(a, 0.25))
}
/// What is left where she stood, and what gathers where she stands again.
pub fn stepout(s: &mut Storm, n: &Mark, a: f32) {
    if a > 0.8 {
        return;
    }
    for (k, [d1, d2]) in particles(12, n.seed, [1021, 1022]) {
        let p = n.ahead(s, 5. * d1 * eased(a, 0., 0.16), (d2 - 0.5) * 1.6, 0.5 + 4.6 * d2);
        s.puff(p, 2.1, n.seed + k, a / (0.45 + 0.35 * d1), SOOT)
    }
    starburst(s, add(n.p, [0., 2.8, 0.]), Spray(20, 9., 0.4, n.seed), SUN, Life(a, 0.55), 3.)
}
pub fn stepin(s: &mut Storm, n: &Mark, a: f32) {
    if a > 0.8 {
        return;
    }
    for (k, [d1, d2]) in particles(14, n.seed, [1023, 1024]) {
        let p = round(n.p, d1 * TAU, 0.5 + 1.7 * eased(a, 0., 0.5), 0.4 + 5. * d2);
        s.puff(p, 1.9, n.seed + k, a / (0.35 + 0.4 * d1), SOOT)
    }
    starburst(s, add(n.p, [0., 3., 0.]), Spray(24, 7., 0.4, n.seed), SUN, Life(a, 0.6), 2.)
}
/// Two bursts where they step out of her shadow.
pub fn trinity(s: &mut Storm, n: &Mark, a: f32) {
    for (side, tint) in [(1., ARCANE), (-1., INK)] {
        let q = n.ahead(s, -trine::BACK, side * trine::SIDE, 0.);
        let p = [q[0], n.p[1] + trine::UP + 2.6, q[2]];
        let lasts = 1. - way(a, 1., 1.2) * 0.2;
        starburst(s, p, Spray(34, 9., 0.5, n.seed + if side > 0. { 0 } else { 1 }), tint, Life(a - 0.12, lasts), 2.)
    }
}
