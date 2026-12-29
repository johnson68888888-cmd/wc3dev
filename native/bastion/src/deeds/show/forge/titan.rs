//! The mountain titan's blows: stone and furnace heat, no current. The ground stands up in teeth.
use super::*;
use crate::deeds::show::forms::{Axis, Spray, Stamp};
const PULL: f32 = 17.;

/// A tooth of rock driven out of the ground, leaning along `turn`. It stands, then sinks.
fn tooth(s: &mut Storm, Stamp([x, z], high, turn): Stamp, a: f32, seed: i32) {
    if a <= 0. || a > 2.6 {
        return;
    }
    let up = 1. - (-a * 24.).exp() * (a * 38.).cos();
    let sink = (a - 1.5).max(0.).powi(2) * 2.6;
    let lean = 0.35 + 0.35 * dice(seed, 1);
    let dir = [turn.cos() * lean, 1., turn.sin() * lean];
    let y = s.floor(x, z) + high * (0.82 * up - 0.5) - sink;
    let wide = high * (0.72 + 0.22 * dice(seed, 2));
    s.from(x, z, seed);
    s.put(Relic::Fang, [x, y, z], Axis(dir, seed as f32 * 1.7, high, wide), 1.7 * (-a * 1.3).exp())
}
/// Cracks that run out from the middle and hold melt.
fn cracks(s: &mut Storm, n: &Mark, a: f32, many: i32, r: f32) {
    if a > 0.32 {
        return;
    }
    let reach = r * (a / 0.26).min(1.);
    for i in 0..many {
        let f = i as f32;
        let turn = f / many as f32 * TAU + dice(n.seed, 6) + 0.25 * (reach * 1.4 + f * 2.).sin();
        s.scorch([n.p[0] + turn.cos() * reach, n.p[2] + turn.sin() * reach], 0.62, [0., 1., 1.], 1.)
    }
}
/// Earth thrown out low and wide: heavy, brown, slow to settle.
fn pall(s: &mut Storm, n: &Mark, seed: i32, a: f32, r: f32, many: i32) {
    for i in 0..many {
        let j = seed + i;
        let turn = i as f32 / many as f32 * TAU + dice(j, 3) * 0.4;
        let far = r * (0.35 + 0.75 * out3(a * 3.4)) * (0.75 + 0.35 * dice(j, 4));
        let p = n.round(s, turn, far, 0.7 + a * (0.7 + dice(j, 5)));
        s.puff(p, 2. + a * 2.6, j, 0.06 + a * 0.5, if i % 4 > 0 { DUST } else { GREY })
    }
}
/// Lumps of the hill itself, thrown and left lying until they sink.
fn lumps(s: &mut Storm, n: &Mark, a: f32, many: i32, big: f32, out: f32) {
    if a > 2.6 {
        return;
    }
    for i in 0..many {
        let j = n.seed + i * 13;
        let lift = 4. + 6. * dice(j, 1);
        let t = a.min(2. * lift / PULL);
        let far = out * (0.35 + 0.65 * dice(j, 2)) * (t + 0.12 * out3((a - t) * 5.));
        let size = big * (0.35 + 0.65 * dice(j, 3).powi(2));
        let up = size * 0.3 + lift * t - 0.5 * PULL * t * t - (a - 1.7).max(0.) * 1.3;
        let p = n.round(s, i as f32 * 2.4 + n.seed as f32, far, up);
        let roll = t * (4. + 4. * dice(j, 4)) + i as f32;
        let own = [1., 0.7 + 0.5 * dice(j, 5), 0.8 + 0.4 * dice(j, 6)].map(|k| size * k);
        s.from(n.p[0], n.p[2], j);
        s.rubble(Relic::Rock, p, own, [i as f32, roll, 0.4 * roll], 0.9 * (-a * 1.5).exp())
    }
}
/// An ordinary fist: a short crown of teeth and the melt under it.
pub fn crush(s: &mut Storm, n: &Mark, a: f32) {
    cracks(s, n, a, 7, n.size * 1.15);
    s.glow(add(n.p, [0., 0.5, 0.]), 3.2, MOLTEN, 1.5 * fade(a, 0.2));
    for i in 0..7 {
        let turn = i as f32 * 0.898 + dice(n.seed, 8);
        let p = n.round(s, turn, n.size * (0.62 + 0.3 * dice(n.seed + i, 9)), 0.);
        tooth(s, Stamp([p[0], p[2]], 1.1 + 0.8 * dice(n.seed + i, 7), turn), a - 0.02 * i as f32, n.seed + i)
    }
    pall(s, n, n.seed, a, n.size * 1.4, 11);
    Debris { rocks: 14, size: 0.5, speed: 6., heat: 0.7 }.scatter(s, [n.p[0], n.p[2]], a, n.seed, (14, 7.))
}
/// Both fists go in to the wrist: the ground round them comes loose.
pub fn dig(s: &mut Storm, n: &Mark, a: f32) {
    cracks(s, n, a, 6, 3.4);
    for i in 0..12 {
        let turn = i as f32 * 0.524;
        let p = n.round(s, turn, 1.9 + 0.8 * dice(n.seed + i, 1), 0.);
        let big = 0.9 + 0.7 * dice(n.seed + i, 2);
        s.plate(Stamp([p[0], p[2]], big, turn), a - 0.012 * i as f32, n.seed + i, 0.5)
    }
    pall(s, n, n.seed, a, 3.4, 10);
    s.throw_rock([n.p[0], n.p[2]], a, Spray(12, 5., 0.45, n.seed), 0.5)
}
/// The hill comes down and breaks. Three circles of teeth stand up round it, each higher than the one before.
pub fn shatter(s: &mut Storm, n: &Mark, a: f32) {
    cracks(s, n, a, 11, n.size * 0.95);
    s.glow(add(n.p, [0., 1.2, 0.]), 9., MOLTEN, 1.9 * fade(a, 0.24));
    if a < 0.4 {
        for i in 0..12 {
            let turn = i as f32 * 0.524 + n.seed as f32;
            let long = 4.5 * (0.6 + 0.6 * dice(n.seed + i, 2));
            let d = [turn.cos() * 0.85, 0.5, turn.sin() * 0.85];
            s.jet(add(n.p, [0., 0.4, 0.]), d, [long, 2.], MOLTEN, n.seed + i, a / 0.4)
        }
    }
    for k in 0..3 {
        let f = k as f32;
        let b = a - 0.04 - f * 0.2;
        if b <= 0. {
            continue;
        }
        let many = 8 + k * 5;
        let r = 3.4 + f * 3.1;
        for i in 0..many {
            let j = n.seed + i * 5 + k * 97;
            let turn = (i as f32 + 0.6 * dice(j, 1)) / many as f32 * TAU;
            let p = n.round(s, turn, r * (0.92 + 0.18 * dice(j, 2)), 0.);
            // None under himself.
            if (p[0] - n.path[0]).hypot(p[2] - n.path[1]) < 3.6 {
                continue;
            }
            tooth(s, Stamp([p[0], p[2]], (2.1 + 0.8 * f) * (0.75 + 0.5 * dice(j, 4)), turn), b - 0.06 * dice(j, 3), j)
        }
        pall(s, n, n.seed + k * 40, b, r * 1.15, 10 + k * 5)
    }
    lumps(s, n, a, 13, 1.7, 9.);
    Debris { rocks: 34, size: 0.6, speed: 11., heat: 0.9 }.scatter(s, [n.p[0], n.p[2]], a, n.seed, (34, 12.))
}
