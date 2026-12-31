//! The seats, houses and gates of the factions: light about their stones, motes, mist and chimney smoke. What glows on
//! the models themselves is in client/colony/hall.gdshader. A gate that opens takes its light along (`a`).
use super::*;

const AZURE: Hue = [0.1, 0.42, 1.7];
const VIOLET: Hue = [0.62, 0.2, 1.6];
const STARS: Hue = [1.5, 1.1, 0.55];
const HEART: Hue = [1.6, 0.05, 0.04];
const COAL: Hue = [1.5, 0.16, 0.05];
const MOURN: Hue = [0.17, 0.1, 0.3];
const SOUL: Hue = [0.5, 0.36, 0.85];
const STEAM: Hue = [0.4, 0.44, 0.5];
const SMOKE: Hue = [0.3, 0.3, 0.33];
pub const LINES: [(&str, Line); 8] = [
    ("sky-keep", sky_keep),
    ("sky-house", |s| chimney(s, [-1.19, 6.95, -4.26])),
    ("sky-gate", sky_gate),
    ("arcane-keep", arcane_keep),
    ("arcane-house", |s| chimney(s, [0.97, 6.95, 2.2])),
    ("arcane-gate", arcane_gate),
    ("calamity-spire", spire),
    ("calamity-sorrow-well", well),
];
/// The beat of colony/pulse.gdshaderinc.
const BEAT: f32 = 1.9;
fn heart(t: f32) -> f32 {
    let u = wrap(t / BEAT) * BEAT;
    (-((u - 0.16) / 0.11).powi(2)).exp() + 0.55 * (-((u - 0.5) / 0.14).powi(2)).exp()
}
/// Between -1 and 1, its own for every number and turn.
fn stray(i: i32, turn: f32, salt: i32) -> f32 {
    dice(i + (turn as i32 % 997) * 31, salt) * 2. - 1.
}

/// The great crystal: light in the air about it, and sparks of it that climb away slowly.
fn sky_keep(s: &mut Spot) {
    let t = s.h.t;
    let c = [0.55, 13.6, -0.08];
    s.halo(c, AZURE, 3.4, 0.3 + 0.05 * (t * 0.9).sin());
    for i in 0..s.few(22, 14) {
        let at = t * (0.1 + 0.07 * dice(i, 3)) + dice(i, 1);
        let u = wrap(at);
        let (sn, cs) = (stray(i, at, 2) * PI + u * 1.6).sin_cos();
        let r = 0.45 + 0.75 * dice(i, 4) + 0.35 * u;
        let p = [c[0] + cs * r, c[1] - 1.1 + u * (2.2 + 1.6 * dice(i, 5)), c[2] + sn * r];
        let size = 0.07 + 0.13 * dice(i, 6).powi(3);
        s.glow(p, AZURE, size, (u * PI).sin() * 1.7, 1.3)
    }
    // Their joints breathe out as the wings spread (ROUND in colony/hall.gd).
    let u = wrap(t / 9.) * 9. / 2.4;
    for (k, x) in [-1.25f32, 2.25].into_iter().enumerate() {
        let side = [-1., 1.][k];
        for i in 0..5 {
            let v = u - 0.09 * i as f32;
            let p = [x + side * (0.2 + 0.9 * v), 11.1 + 0.5 * v, [1.25, 0.95][k] + 0.55 * v + 0.12 * stray(i, 0., 7)];
            s.puff(p, STEAM, 0.35 + 1.1 * v, i + 9 * k as i32, v, 1.)
        }
    }
    s.light([c[0], c[1], c[2] + 1.6], AZURE, 0.85, 9.)
}
/// The stone between the leaves and the ones in the pillars, on both faces.
fn sky_gate(s: &mut Spot) {
    let (t, a) = (s.h.t, s.h.a);
    let k = 0.26 + 0.05 * (t * 0.9).sin();
    for z in [0.62, -0.62] {
        s.halo([0.03, 3.7, z], AZURE, 1.7, k * a)
    }
    for i in 0..4 {
        let (x, z) = ([-4.57, 4.57][i & 1], [1.12, -1.12][i >> 1]);
        s.halo([x, 3.95, z], AZURE, 1.35, k * 0.62)
    }
    for i in 0..s.half(10) {
        let at = t * 0.19 + dice(i, 1);
        let u = wrap(at);
        let z = if i & 1 == 0 { 0.7 } else { -0.7 };
        let p = [stray(i, at, 2) * 0.5, 3.1 + 1.9 * u, z + 0.12 * stray(i, at, 3)];
        s.glow(p, AZURE, 0.08, (u * PI).sin() * 1.3 * a, 1.3)
    }
    s.light([0., 3.7, 1.7], AZURE, 0.45 * a, 5.)
}
/// Star dust streams from one crescent to the other, round the front and the back of the tower.
fn arcane_keep(s: &mut Spot) {
    let t = s.h.t;
    s.halo([0.05, 4.62, 3.8], VIOLET, 1.7, 0.34 + 0.06 * (t * 0.9).sin());
    for i in 0..s.few(84, 60) {
        let at = t * (0.075 + 0.035 * dice(i, 8)) + dice(i, 1);
        let u = wrap(at);
        // It leaves the horn slowly, hurries through the middle and gathers again.
        let way = u + 0.11 * (u * TAU).sin();
        let front = if i % 3 == 2 { -1. } else { 1. };
        let (sn, cs) = (PI * (1. - way)).sin_cos();
        let loose = 0.16 + 0.5 * sn;
        let r = 2.75 + 0.25 * sn + stray(i, at, 2) * loose * 0.5;
        let sink = 2.3 * sn * (0.75 + 0.25 * front);
        let y = 10.2 - sink + stray(i, at, 3) * loose + 0.12 * (t * 0.7 + i as f32).sin();
        let c = if i % 4 == 0 { STARS } else { VIOLET };
        let size = 0.13 + 0.26 * dice(i, 5).powi(4);
        let twinkle = 0.65 + 0.35 * (t * (2. + 3. * dice(i, 6)) + i as f32).sin();
        let p = [r * cs, y, -1.55 + sn * front * (r + 0.35)];
        s.glow(p, c, size, (u * PI).sin().sqrt() * twinkle * 3.2, 1.)
    }
    // Between the grains the stream itself, as faint as breath.
    for i in 0..7 {
        let u = wrap(t * 0.06 + i as f32 / 7.);
        let (sn, cs) = (PI * (1. - u)).sin_cos();
        let p = [3. * cs, 10.2 - 2.2 * sn + 0.15 * (t * 0.6 + i as f32 * 2.).sin(), -1.55 + 3.4 * sn];
        s.thread(p, [3. * sn, 2.2 * cs, -3.4 * cs], 0.85, VIOLET, 0.11 * (u * PI).sin(), i)
    }
    s.light([0.05, 4.3, 5.], VIOLET, 0.6, 5.)
}
/// A gleam runs along the rays of the great star, and a little dust of it hangs before the leaves.
fn arcane_gate(s: &mut Spot) {
    let (t, a) = (s.h.t, s.h.a);
    let at = t / 2.6;
    let u = wrap(at) * 1.5;
    let ray = (dice(at as i32 % 997, 4) * 8.) as i32 as f32 * PI / 4.;
    let long = if ((ray / (PI / 2.)) + 0.01).fract() < 0.1 { 2.4 } else { 1.35 };
    for z in [0.52, -0.62] {
        if u < 1. {
            let p = [-0.06 + ray.cos() * long * u, 2.95 + ray.sin() * long * u, z];
            s.glow(p, STARS, 0.26, (u * PI).sin() * 1.5 * a, 1.)
        }
        s.halo([-0.06, 2.95, z], STARS, 1.5, 0.1 * a)
    }
    for i in 0..s.half(14) {
        let at = t * 0.13 + dice(i, 1);
        let u = wrap(at);
        let z = if i & 1 == 0 { 0.75 } else { -0.85 };
        let p = [stray(i, at, 2) * 1.9, 1.6 + dice(i, 5) * 1.8 + 1.1 * u, z + 0.2 * stray(i, at, 3)];
        s.glow(p, if i % 3 == 0 { STARS } else { VIOLET }, 0.075, (u * PI).sin() * 1.2 * a, 1.)
    }
}
/// The heart beats in its claw, and dark embers drift off its point.
fn spire(s: &mut Spot) {
    let t = s.h.t;
    let beat = heart(t);
    s.halo([0., 7.75, 0.], HEART, 2.3 + 0.5 * beat, 0.13 + 0.34 * beat);
    for i in 0..s.few(20, 13) {
        let at = t * (0.13 + 0.06 * dice(i, 3)) + dice(i, 1);
        let u = wrap(at);
        let r = 0.18 + 0.75 * u;
        let (sn, cs) = (stray(i, at, 2) * PI + (u * 3. + i as f32).sin()).sin_cos();
        let p = [cs * r + 0.5 * u * u, 8.1 + 2.6 * u, sn * r];
        s.glow(p, COAL, 0.06 + 0.09 * dice(i, 6).powi(3), (1. - u).powi(2) * (u * 9.).min(1.) * 1.8, 1.5)
    }
    s.light([0., 7.7, 1.3], HEART, 0.35 + 0.9 * beat, 6.)
}
/// Mist lies on the black water and spills over its rim. Now and then somebody rises out of it and is gone.
fn well(s: &mut Spot) {
    let t = s.h.t;
    for i in 0..s.few(16, 11) {
        let at = t * (0.07 + 0.03 * dice(i, 3)) + dice(i, 1);
        let u = wrap(at);
        let (sn, cs) = (stray(i, at, 2) * PI + 0.7 * u).sin_cos();
        let out = 0.35 + 0.95 * u * (0.6 + 0.4 * dice(i, 4));
        let p = [-0.02 + cs * 2. * out, 2.68 + 0.35 * u - 0.7 * (out - 0.95).max(0.), 0.28 + sn * 1.7 * out];
        s.puff(p, MOURN, 0.9 + 0.9 * u, i, u, 0.62)
    }
    let round = t / 5.2;
    let u = wrap(round);
    let c = [-0.02 + stray(3, round, 5) * 0.8, 2.5, 0.28 + stray(4, round, 6) * 0.6];
    let there = (u * PI).sin().powi(2);
    for i in 0..s.few(5, 4) {
        let f = i as f32;
        let sway = 0.12 * (t * 0.9 + f * 1.9).sin();
        let p = [c[0] + sway + 0.08 * (f - 2.), c[1] + 1.05 * u + 0.75, c[2] + 0.18 * (f * 2.4).sin()];
        let d = [0.35 * (t * 0.7 + f).sin(), 1.75 - 0.18 * f, 0.2 * (t * 0.6 + f * 2.).cos()];
        s.thread(p, d, 0.62, SOUL, 0.33 * there, i)
    }
    s.halo([c[0], c[1] + 0.5 + u, c[2]], SOUL, 1.3, 0.13 * there);
    s.light([c[0], 3.1, c[2]], VIOLET, 0.25 + 0.4 * there, 5.)
}
/// Somebody is at home.
fn chimney(s: &mut Spot, [x, y, z]: P3) {
    let t = s.h.t;
    for i in 0..s.few(12, 8) {
        let u = wrap(t * 0.17 + dice(i, 1));
        let bend = u * u;
        let p = [x + 1.1 * bend + 0.12 * (u * 6. + i as f32).sin(), y + 2.5 * u, z + 0.45 * bend];
        s.puff(p, SMOKE, 0.7 + 1.7 * u, i, u, 1.)
    }
}
