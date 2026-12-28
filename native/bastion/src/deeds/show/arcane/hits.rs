//! What flies, each with a body of its own kind and a tail along the way it really came, and where it ends.
use super::kit::*;
use super::{Hue, *};

pub fn stars(s: &mut Storm, n: &Mark, a: f32, tint: Hue, many: i32, fast: f32, big: f32) {
    if a > 0.8 {
        return;
    }
    s.glint(n.p, 2.4 * big, tint, 1.6 * flash(a, 0.25));
    starburst(s, n.p, many, fast, 0.42 * big, tint, a, n.seed, 0.7, 8.)
}
pub fn flames(s: &mut Storm, n: &Mark, a: f32, big: f32) {
    if a > 0.9 {
        return;
    }
    let [x, _, z] = n.p;
    let foot = [x, s.floor(x, z), z];
    s.glow(n.p, 2.6 * big, FIRE, 1.1 * flash(a, 0.22));
    let h = 1.7 * big * (std::f32::consts::PI * (a / 0.55).min(1.).sqrt()).sin();
    s.flame(foot, h, 1.3 * big, n.seed as f32, 1., None);
    if a < 0.04 {
        s.scorch(x, z, 0.6 * big, 0., 0.2, 1., 1.)
    }
    starburst(s, n.p, (10. * big) as i32, 7. + big * 2., 0.3, FIRE, a, n.seed, 0.7, 10.)
}
pub fn ices(s: &mut Storm, n: &Mark, a: f32, many: i32, size: f32) {
    iceburst(s, n.p, many, 6., size, a, n.seed, 0.9);
    s.glint(n.p, 1.8, FROST, 1.2 * flash(a, 0.2));
    s.puff(n.p, 1.4 + a, n.seed, a / 0.9, RIME_DUST)
}
pub fn fly(s: &mut Storm, q: &Flown, lag: f32) {
    let t = (q.t - lag).max(0.001);
    let on = |s: &Storm, t: f32| {
        let [x, y, z] = q.way((t / q.life).clamp(0., 1.));
        [x, y + s.floor(x, z), z]
    };
    let floors = s.heights.clone();
    let at = |t: f32| {
        let [x, y, z] = q.way((t / q.life).clamp(0., 1.));
        [x, y + floors.floor(x, z), z]
    };
    let p = on(s, t);
    let d = unit(less(p, on(s, t - 0.02)));
    let back = Some(mul(d, -1.));
    let seed = q.seed as f32;
    // The last `long` seconds of its way.
    let tail = |s: &mut Storm, long: f32, wide: f32, ink: Hue| {
        let from = (t - long).max(0.);
        streamer(s, |u| at(from + (t - from) * u), 9, wide, ink, 1., false)
    };
    match q.kind {
        Dart::Feather => {
            tail(s, 0.2, 0.3, [1.9, 0.52, 0.05]);
            for k in -1..=1 {
                let (f, w) = (k as f32, (k as f32).abs());
                let r = [p[0] - d[0] * 0.3 * w - d[2] * f * 0.2, p[1], p[2] - d[2] * 0.3 * w + d[0] * f * 0.2];
                s.flame(r, 1.5 - w * 0.4, 0.46, seed + f, 1., back)
            }
            s.glow(p, 1.6, FIRE, 0.5)
        }
        Dart::Cone => {
            tail(s, 0.13, 0.22, FROST);
            s.from(0., 0., q.seed);
            s.ice(Ice::Shard, p, d, t * 12., 1.5, 0.62, 1.4, 0.);
            s.glint(p, 1.1, FROST, 0.7)
        }
        Dart::Icicle => {
            tail(s, 0.1, 0.12, FROST);
            s.from(0., 0., q.seed);
            s.ice(Ice::Shard, p, d, t * 14., 0.95, 0.42, 1.2, 0.)
        }
        Dart::Thread => {
            let pale = q.bend > 0.;
            let ink = if pale { [1.5, 1.45, 1.3] } else { [0.42, 0.2, 1.] };
            let from = (t - 0.4).max(0.);
            streamer(s, |u| at(from + (t - from) * u), 14, if pale { 0.07 } else { 0.11 }, ink, 1., true);
            for k in [-1., 1.] {
                let to = |u: f32| {
                    let w = k * 0.42 * (1. - u);
                    [p[0] - d[2] * w, p[1] + 0.2 * (1. - u), p[2] + d[0] * w]
                };
                streamer(s, to, 2, 0.1, ink, 0.9, false)
            }
        }
        Dart::Ember => {
            tail(s, 0.2, 0.2, [1.7, 0.5, 0.06]);
            for k in 0..3 {
                s.flame(p, 0.9 + 0.25 * k as f32, 0.62, seed + k as f32 * 7., 0.95, back)
            }
            s.glow(p, 1.5, FIRE, 0.55);
            s.rubble(Relic::Rock, p, [0.2, 0.2, 0.26], t * 9., t * 13., 0., 1.6)
        }
        Dart::Arrow => {
            tail(s, 0.09, 0.07, ARCANE);
            streamer(s, |u| add(p, mul(d, u - 0.5)), 3, 0.045, WHITE, 1., true)
        }
    }
}
