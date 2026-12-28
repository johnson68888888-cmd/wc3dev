//! What a great blow does to the ground: stone thrown up out of it and glowing cracks that run out from its middle.
use super::*;

/// Stone thrown up out of the ground round `p`: `n` lumps, `fast` m/s.
#[allow(clippy::too_many_arguments)]
pub fn rubble(s: &mut Storm, p: P3, seed: i32, n: i32, fast: f32, size: f32, a: f32, heat: f32) {
    if !(0. ..=2.).contains(&a) {
        return;
    }
    for k in 0..n {
        let [d1, d2, d3, d4] = [721, 722, 723, 724].map(|j| dice(k + seed, j));
        let (v, up) = (fast * (0.35 + 0.65 * d2), fast * (0.5 + 0.7 * d3));
        let t = a.min(2. * up / 20.);
        let w = size * (0.4 + 0.9 * d4) * (1. - eased(a, 1.5, 2.));
        let q = kit::round(p, d1 * TAU, v * t, 0.);
        let at = [q[0], s.floor(q[0], q[2]) + 0.05 + up * t - 10. * t * t, q[2]];
        s.from(p[0], p[2], k + seed);
        s.rubble(Relic::Rock, at, [w, w * 0.7, w * 0.9], d1 * TAU, t * 7., k as f32, heat * (1. - a * 0.6))
    }
}
/// Cracks running out from `p` to `r` metres, forked here and there.
#[allow(clippy::too_many_arguments)]
pub fn rends(s: &mut Storm, p: P3, seed: i32, n: i32, r: f32, tint: Hue, a: f32, lasts: f32) {
    if a > lasts {
        return;
    }
    let heat = 1. - eased(a, lasts * 0.35, lasts);
    let at = |turn: f32, out: f32| [p[0] + turn.cos() * out, p[2] + turn.sin() * out];
    for k in 0..n {
        let mut turn = (k as f32 + 0.6 * dice(k + seed, 731)) / n as f32 * TAU;
        let mut was = at(turn, 0.4);
        let long = r * (0.55 + 0.55 * dice(k + seed, 734));
        for j in 1..=5 {
            let roll = dice(k * 5 + j + seed, 733) - 0.5;
            turn += roll * 0.34;
            let f = j as f32;
            let to = at(turn, long * f / 5.);
            let wide = 1.2 * (1. - (f - 1.) / 5.) + 0.2;
            if a > (f - 1.) * 0.025 {
                s.crack(was, to, wide, tint, heat, seed + k * 5 + j)
            }
            if roll.abs() > 0.3 && a > f * 0.03 {
                let (z, x) = (turn - roll.signum() * 0.8).sin_cos();
                s.crack(
                    to,
                    [to[0] + x * r * 0.16, to[1] + z * r * 0.16],
                    wide * 0.6,
                    tint,
                    heat * 0.8,
                    seed + k * 9 + j,
                )
            }
            was = to
        }
    }
}
