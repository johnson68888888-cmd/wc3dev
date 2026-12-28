//! The camp's oldest buildings: what glows, drifts and bubbles on them (data/building-study.ts, building-study-fx.ts).
use super::*;

const BLOOD: Hue = [1.05, 0.011, 0.005];
const VENOM: Hue = [1.1, 1.8, 0.025];
const REEK: Hue = [0.39, 0.015, 0.035];
pub const LINES: [(&str, Line); 6] =
    [("hive", hive), ("nest", nest), ("totem", totem), ("pit", pit), ("spike", spike), ("pool", pool)];
#[derive(Clone, Copy, PartialEq)]
enum Way {
    Orbit,
    Smoke,
    Bubble,
}
/// Light `wide` across at `p`, and `n` motes `r` about it that rise `high`.
#[allow(clippy::too_many_arguments)]
fn source(s: &mut Spot, p: P3, c: Hue, wide: f32, r: f32, high: f32, n: i32, way: Way) {
    let t = s.h.now;
    if way != Way::Smoke {
        s.halo(p, c, wide * 0.9, 0.3 * ((t * 2.1).sin() * 0.16 + 0.84))
    }
    let size = if way == Way::Smoke { wide.max(0.65) } else { 0.063 };
    for i in 1..=s.half(n) {
        let k = i as f32;
        let seed = wrap(k * 0.618_034);
        let reach = r * wrap(k * 0.754_877_7).sqrt();
        let age = wrap(t * if way == Way::Bubble { 1.21 } else { 0.34 } + seed);
        let spin = if way == Way::Bubble { 0.16 } else { 1. };
        let (z, x) = (k * 2.113 + (t * 1.25 + age * 1.7) * spin).sin_cos();
        let wide = size * (1. + seed);
        if way == Way::Smoke {
            let q = add(p, [x * reach * age, high * age, z * reach * age]);
            s.puff(q, mul(c, 0.3), wide * (age * 0.84 + 0.16) * 1.5, i, 0.04 + 0.9 * age, 1.)
        } else {
            let q = add(p, [x * reach, high * age, z * reach]);
            let on = (age * PI).sin();
            s.glow(q, c, wide * (0.6 + 0.8 * on), on * if way == Way::Bubble { 0.8 } else { 1.6 }, 1.)
        }
    }
}
fn hive(s: &mut Spot) {
    let k = 10. / 6.;
    source(s, [0., 1.78 * k, 1.08 * k], BLOOD, 6.1, 2.4, 4.1, 52, Way::Orbit);
    s.light([0., 1.6 * k, 1.9 * k], BLOOD, 1.5, 6.)
}
fn nest(s: &mut Spot) {
    source(s, [0., 0.78 * 1.4, 0.88 * 1.4], BLOOD, 3., 1.5, 2.4, 23, Way::Orbit);
    s.light([0., 1.4, 2.], BLOOD, 0.9, 4.)
}
fn totem(s: &mut Spot) {
    for p in [[-0.14, 3.31, 0.9], [0.11, 3.29, 0.86]] {
        source(s, p, BLOOD, 0.36, 0., 0., 0, Way::Orbit)
    }
    source(s, [-0.02, 2.88, 0.6], BLOOD, 0.95, 0.4, 1.3, 12, Way::Orbit);
    source(s, [0., 0.2, 0.1], REEK, 0.9, 0.7, 0.7, 9, Way::Smoke)
}
fn pit(s: &mut Spot) {
    source(s, [0., 0.096, 0.], [1.1, 0.08, 0.105], 0., 0.64, 0.067, 19, Way::Bubble);
    source(s, [0., 0.118, 0.], REEK, 0.95, 0.49, 0.4, 7, Way::Smoke)
}
fn spike(s: &mut Spot) {
    source(s, [-0.207, 2.234, 0.07], VENOM, 0.78, 0., 0., 0, Way::Orbit);
    source(s, [0., 0.226, 0.48], [0.72, 0.1, 1.56], 0.43, 0., 0., 0, Way::Orbit)
}
fn pool(s: &mut Spot) {
    source(s, [-0.31, 1.06, 0.06], VENOM, 1.95, 0.72, 0.87, 13, Way::Orbit);
    source(s, [-0.31, 1.015, 0.06], VENOM, 0., 0.75, 0.077, 24, Way::Bubble);
    s.light([-0.31, 1.5, 0.06], VENOM, 0.45, 2.6)
}
