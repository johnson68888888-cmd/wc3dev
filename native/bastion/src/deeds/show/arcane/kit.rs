//! What the shows of the court share: bursts of stars, of ice and of leaves, ribbons and dust.
use super::{Hue, *};

/// A jolt of the view as a blow lands.
pub fn jar(s: &mut Storm, p: P3, a: f32, force: f32) {
    if a <= s.dt && force > s.jolt[2] {
        s.jolt = [p[0], p[2], force]
    }
}
/// Stars thrown out of `p`: `n` of them, `fast` m/s, falling.
#[allow(clippy::too_many_arguments)]
pub fn starburst(
    s: &mut Storm,
    p: P3,
    n: i32,
    fast: f32,
    size: f32,
    tint: Hue,
    a: f32,
    seed: i32,
    lasts: f32,
    fall: f32,
) {
    if a < 0. || a > lasts {
        return;
    }
    let floor = s.floor(p[0], p[2]) + 0.06;
    for (_, [d1, d2, d3]) in particles(n, seed, [301, 302, 303]) {
        let life = lasts * (0.5 + 0.5 * d3);
        if a > life {
            continue;
        }
        let out = (1. - (-3.2 * a).exp()) * (fast / 3.2) * (0.35 + 0.65 * d2);
        let rise = (d3 * 1.3 - 0.15) * out * 0.8;
        let (z, x) = (d1 * TAU).sin_cos();
        let at = [p[0] + x * out, (p[1] + rise - 0.5 * fall * a * a).max(floor), p[2] + z * out];
        let blink = 0.65 + 0.35 * (a * 34. + d2 * 40.).sin();
        s.glint(at, size * (0.5 + 0.8 * d2) * (1. - 0.5 * a / life), tint, (1. - a / life) * 1.5 * blink)
    }
}
/// Lumps of ice flung from `p`: they tumble, land, lie and shrink.
#[allow(clippy::too_many_arguments)]
pub fn iceburst(s: &mut Storm, p: P3, n: i32, fast: f32, size: f32, a: f32, seed: i32, lasts: f32) {
    if a < 0. || a > lasts {
        return;
    }
    let floor = s.floor(p[0], p[2]) + 0.08;
    for (_, [d1, d2, d3]) in particles(n, seed, [311, 312, 313]) {
        let (z, x) = (d1 * TAU).sin_cos();
        let out = fast * (0.3 + 0.7 * d2);
        let vy = fast * (0.35 + 0.8 * d3);
        let lands = (vy + (vy * vy + 34. * (p[1] - floor).max(0.)).sqrt()) / 17.;
        let t = a.min(lands);
        let long = size * (0.45 + d2) * (1. - eased(a, lasts * 0.6, lasts));
        let spin = t * (5. + 8. * d3);
        let at = [p[0] + x * out * t, (p[1] + vy * t - 8.5 * t * t).max(floor), p[2] + z * out * t];
        let to = [spin.sin() + 0.01, spin.cos(), d1 - 0.5];
        s.ice(Ice::Shard, at, to, d1 * 9., long, long * 0.75, 0.5 + 1.6 * flash(a, 0.5), 0.)
    }
}
/// Leaves of the codex whirled round `p`.
#[allow(clippy::too_many_arguments)]
pub fn leafstorm(s: &mut Storm, p: P3, n: i32, r: f32, high: f32, t: f32, size: f32, heat: f32, seed: i32) {
    if size < 0.03 {
        return;
    }
    for (_, [d1, d2, d3]) in particles(n, seed, [321, 322, 323]) {
        let turn = d1 * TAU + t * (1.6 + 1.5 * d2);
        let out = r * (0.6 + 0.4 * d3);
        let up = (d2 + t * (0.1 + 0.16 * d3)).fract();
        let fade = 1f32.min(up * 8.).min((1. - up) * 8.);
        let at = [p[0] + turn.cos() * out, p[1] + up * high, p[2] + turn.sin() * out];
        let turned = [
            -turn + TAU / 4. + d3,
            0.4 * (t * 3. + d1 * 20.).sin(),
            0.5 * (d3 - 0.5) + 0.3 * (t * 2.2 + d2 * 20.).sin(),
        ];
        s.page(at, turned, [size * fade * (0.7 + 0.5 * d1); 3], heat)
    }
}
enum Profile {
    Even,
    Taper,
    Crest(f32),
}
pub fn streamer(s: &mut Storm, at: impl Fn(f32) -> P3, n: i32, wide: f32, ink: Hue, alpha: f32, even: bool) {
    let profile = if even { Profile::Even } else { Profile::Taper };
    ribbon(s, at, n, wide, ink, alpha, profile)
}
pub fn wisp(s: &mut Storm, at: impl Fn(f32) -> P3, n: i32, wide: f32, crest: f32, ink: Hue, alpha: f32) {
    ribbon(s, at, n, wide, ink, alpha, Profile::Crest(crest))
}
fn ribbon(s: &mut Storm, at: impl Fn(f32) -> P3, n: i32, wide: f32, ink: Hue, alpha: f32, profile: Profile) {
    if alpha < 0.02 {
        return;
    }
    let mut was = at(0.);
    for k in 0..=n {
        let u = k as f32 / n as f32;
        // A wisp samples the first point twice before looking ahead.
        let p = if k > 0 || matches!(profile, Profile::Crest(_)) { at(u) } else { was };
        let d = if k > 0 { less(p, was) } else { less(at(1. / n as f32), was) };
        let side = cross(d, less(s.eye, p));
        match profile {
            Profile::Crest(crest) => {
                let long = dot(side, side).sqrt().max(1e-6);
                let share = (u / crest).min((1. - u) / (1. - crest)).clamp(0., 1.);
                s.point(k == 0, p, mul(side, wide * share.sqrt() * share / long), ink, alpha * (0.35 + 0.65 * share));
            }
            Profile::Even | Profile::Taper => {
                let even = matches!(profile, Profile::Even);
                let share = if even { 1f32.min(6. * u).min(6. * (1. - u)) } else { u };
                let long = dot(side, side).sqrt();
                let w = wide * share / if long > 0. { long } else { 1. };
                s.point(k == 0, p, mul(side, w), ink, alpha * if even { 1. } else { u });
            }
        }
        was = p
    }
}
/// Dust driven outwards along the ground.
pub fn dust_wave(s: &mut Storm, p: P3, r: f32, n: i32, a: f32, seed: i32, lasts: f32) {
    if a <= 0. || a >= lasts {
        return;
    }
    let out = r * (1. - (-4. * a / lasts).exp());
    for k in 0..n {
        let turn = k as f32 / n as f32 * TAU + dice(k + seed, 331);
        let far = out * (0.75 + 0.35 * dice(k + seed, 332));
        let (x, z) = (p[0] + turn.cos() * far, p[2] + turn.sin() * far);
        s.dust([x, s.floor(x, z) + 0.4 + a, z], 1.4 + r * 0.3 * (a / lasts), seed + k, a / lasts)
    }
}
/// The point `r` metres round `p` at `turn`, `up` above it.
pub fn round(p: P3, turn: f32, r: f32, up: f32) -> P3 {
    let (z, x) = turn.sin_cos();
    [p[0] + x * r, p[1] + up, p[2] + z * r]
}
