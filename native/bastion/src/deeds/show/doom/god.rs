//! The eclipsed god's moves: his molten sword throws crescents of its fire, hangs its cuts in the air, drives fire
//! through the ground and calls ten more of its kind; and at last he cuts the air itself, which opens, swallows, and
//! slams shut.
mod shadows;
use super::super::super::doom::god::{blades, flash, pyre, reap, seven};
use super::night::*;
use super::*;
use crate::model::UnitKind;
pub(super) use shadows::{seven, sever};
use std::collections::BTreeMap;

const HALF: f32 = TAU * 0.5;
/// Two crossing walls of fire along what the crescent cut, near to far.
pub fn reap(s: &mut Storm, o: &Mark, a: f32) {
    if a > 2. {
        return;
    }
    let back = o.path.first() == Some(&1.);
    let u = a / reap::OVER;
    let wide = (6.5 + 3.4 * sat(u)) * o.size;
    let left = sat(1. - (u - 0.85) / 0.45);
    if left > 0. {
        let d = reap::FROM + 1. + (reap::TO - reap::FROM) * u;
        let (x, z) = o.from(d, 0., 0.);
        let y = s.floor(x, z) + 2.6 * o.size;
        let tilt = if back { -0.34 } else { 0.34 };
        s.slash([x, y, z], [o.yaw, tilt], [wide, wide * 1.25], left, 1.15, o.seed);
        // Two thinner ones ride above it.
        for k in 1..3 {
            let f = k as f32;
            let (bx, bz) = o.from(d - 2.6 * f, 0., 0.);
            let (tilt, wide) = (tilt * (1. + 0.5 * f), wide * (1. - 0.2 * f));
            s.slash([bx, y + 1.9 * f, bz], [o.yaw, tilt], [wide, wide * 0.6 / (1. - 0.2 * f)], left, 0.8, o.seed + k)
        }
        for i in 0..7 {
            let (px, pz) = o.from(d - 2. - 4. * dice(i, 1), (i as f32 / 6. - 0.5) * 1.6 * wide, 0.);
            if u < 1. {
                s.clod([px, s.floor(px, pz) + 0.6, pz], 1.7, i + o.seed, 0.2 + 0.4 * dice(i, 2), CLOD)
            }
        }
    }
    let b = a - reap::BURNS;
    for k in 0..4 {
        let f = k as f32;
        let (x, z) = o.from(7.5 + 5.2 * f, if back { 1.5 } else { -1.5 } * (f - 1.5), 0.);
        let w = Ring { r: 3.6 * o.size, long: 0.5, yaw: o.yaw, high: 4.6 + 0.7 * f, out: 0.7 };
        s.corona(x, z, b - 0.05 * f, w, o.seed + k)
    }
    s.thud(o.p[0], o.p[2], a, reap::BURNS, 0.06)
}
/// Cut `i` as it hangs in the air, `t` seconds after it was made; `end`: seconds until all of them burst.
fn hung(s: &mut Storm, o: &Mark, i: i32, t: f32, end: f32) {
    if t <= 0. || end <= 0. {
        return;
    }
    let turn = o.yaw + flash::turn(i);
    let strain = sat(1. - end / 0.3);
    let heat = 0.75 + 1.1 * (-t * 9.).exp() + 0.7 * strain;
    let thin = 1. + 1.3 * (-t * 14.).exp() + 1.2 * strain;
    let high = 3. + 7. * dice(i, 3) + 0.08 * strain * (t * 90.).sin();
    let p = [o.p[0] + turn.cos() * thin * 0.5, o.p[1] + high, o.p[2] - turn.sin() * thin * 0.5];
    let wide = o.size * 1.75 * sat(t / 0.07);
    s.slash(p, [turn + HALF * 0.5, (dice(i, 4) - 0.5) * 1.5], [wide, thin * 3.], 1., heat, i * 5)
}
pub fn flash(s: &mut Storm, o: &Mark, a: f32) {
    let end = if o.broke(a).is_some_and(|b| b >= 0.) { 0. } else { 1.3 - a };
    if a < 1.4 {
        (0..flash::CUTS).for_each(|i| hung(s, o, i, a - flash::FIRST - flash::BEAT * i as f32, end))
    }
    // Where he stood the air shuts with a clap.
    let (x, z) = (o.path[0], o.path[1]);
    s.dust_wall([x, z], [1., 8.], a, 22, 1.7, o.seed);
    s.corona(x, z, a, round(1.6, 8., 1.2), o.seed)
}
/// Everything inside goes up at once.
pub fn burst(s: &mut Storm, o: &Mark, a: f32) {
    if a > 2.4 {
        return;
    }
    let [x, y, z] = o.p;
    s.corona(x, z, a, round(2.2, 19., 3.), o.seed);
    s.corona(x, z, a - 0.05, round(o.size * 0.6, 11., 4.), o.seed + 31);
    s.dust_wall([x, z], [3., o.size], a, 44, 2.4, o.seed);
    s.plates([x, z], o.size * 0.75, a, 16, 2.8, o.seed);
    s.hurl([x, z], 3., a, Fragments { n: 26, speed: 17., size: 1.6 }, o.seed);
    if a < 0.22 {
        s.glow([x, y + 4., z], 8., CORONA, 1.1 * (1. - a / 0.22))
    }
}
/// Leap `i` of a lane, `t` seconds after it began, and what its landing throws up.
fn bound(s: &mut Storm, o: &Mark, turn: f32, i: i32, t: f32, j: i32) {
    let f = i as f32;
    let (x, z) = o.from(pyre::FROM + pyre::HOP * f, 0., turn);
    let head = t / pyre::BEAT;
    let p = [x, s.floor(x, z) - 0.4, z];
    s.vault(p, o.yaw + turn, [pyre::HOP, 5.5 + 2.6 * f], [head.min(1.), (head - 1.15) / 1.7], 1.1, j);
    let b = t - pyre::BEAT;
    let (px, pz) = o.from(pyre::FROM + pyre::HOP * (f + 1.), 0., turn);
    let last = i == pyre::HOPS - 1;
    s.corona(px, pz, b, if last { round(2.3, 14., 2.6) } else { round(1.3, 5.5, 1.6) }, j);
    let (size, n) = if last { (2.6, 7) } else { (1.7, 3) };
    s.stirred(px, pz, b, size, n, j);
    s.thud(px, pz, b, 0., if last { 0.05 } else { 0.02 })
}
pub fn pyre(s: &mut Storm, o: &Mark, a: f32) {
    if a > 2.6 {
        return;
    }
    let (hx, hz) = o.from(pyre::FROM, 0., 0.);
    s.corona(hx, hz, a, round(1.6, 9., 2.), o.seed);
    s.plates([hx, hz], 2.4, a, 8, 2.2, o.seed);
    let made = o.cut.map_or(a, |c| c.min(a));
    for (k, turn) in pyre::TURNS.into_iter().enumerate() {
        for i in 0..pyre::HOPS {
            let at = pyre::BEAT * i as f32;
            if at < made {
                bound(s, o, turn, i, a - at, o.seed + k as i32 * 29 + i * 7)
            }
        }
    }
}
/// Seconds after they were called at which the fist closes and he himself strikes.
const FIST: f32 = 1.25;
const HIS: f32 = FIST + 1.25;
const SWORD: f32 = 1.15;
/// Its first way down, and how it stands in the ground.
fn planted(s: &mut Storm, o: &Mark, i: i32, a: f32) {
    let (x, z, turn) = blades::ring(i, o.p[0], o.p[2], o.yaw);
    let t = a - blades::FIRST - blades::BEAT * blades::order(i);
    if t < -0.28 {
        return;
    }
    let high = 46. * sat(-t / 0.28).powf(0.8);
    let strain = sat((a - FIST + 0.3) / 0.3);
    let quiver = 0.05 * (-t * 6.).exp() * (t * 70.).sin() + 0.025 * strain * (a * 80. + i as f32).sin();
    let lean = 0.12 + if t > 0. { quiver } else { 0. };
    let (sn, c) = turn.sin_cos();
    if a < FIST {
        let way = [-sn * lean.sin(), -lean.cos(), -c * lean.sin()];
        s.sword([x, s.floor(x, z) - 1.6 + high, z], way, turn, SWORD)
    }
    if t <= 0. {
        return;
    }
    s.stirred(x, z, t, 2., 5, i * 23);
    s.corona(x, z, t, round(1.1, 6.5, 1.4), i * 23);
    s.thud(x, z, t, 0., 0.035)
}
/// Torn out of the ground, wheeling overhead, and down for good. `b`: seconds after the fist.
fn wheels(s: &mut Storm, o: &Mark, i: i32, b: f32) {
    let [ox, _, oz] = o.p;
    let (x0, z0, turn0) = blades::ring(i, ox, oz, o.yaw);
    let up = 1. - (1. - sat(b / 0.42)).powf(2.4);
    let turn = turn0 + 3.4 * sat(b / 1.1).powf(1.5);
    let (sn, c) = turn.sin_cos();
    let r = blades::R - 4. * sat(b / 0.9);
    let (tx, tz) = blades::rain(i, ox, oz, o.yaw);
    let t = b - blades::rain_at(i);
    let f = sat(1. + t / 0.17).powf(1.6);
    let (wx, wz) = (ox + sn * r, oz + c * r);
    let (x, z) = (wx + (tx - wx) * f, wz + (tz - wz) * f);
    let y = s.floor(x, z) - 1.6 + 14. * up * (1. - f);
    // Its point is on them as it wheels, and it falls straight.
    let lean = -0.3 * up * (1. - f);
    let way = [sn * lean.sin(), -lean.cos(), c * lean.sin()];
    s.sword([x, y, z], way, turn0 + b * 5. * (1. - f), SWORD);
    s.stirred(x0, z0, b, 2.2, 5, i * 29);
    if t <= 0. {
        return;
    }
    s.stirred(tx, tz, t, 2.6, 5, i * 37);
    s.corona(tx, tz, t, round(1.2, 10., 1.9), i * 37);
    s.thud(tx, tz, t, 0., 0.055)
}
/// His own blow sets off all ten where they stand, from the middle outwards.
fn bursts(s: &mut Storm, o: &Mark, b: f32) {
    for i in 0..blades::N {
        let f = i as f32;
        let (x, z) = blades::rain(i, o.p[0], o.p[2], o.yaw);
        let t = b - 0.03 * f;
        s.corona(x, z, t, round(1.4, 15. - 0.5 * f, 2.6), i * 41);
        // Each is hurled up as its fire goes off, and is gone.
        let left = 1. - t / 0.14;
        if left > 0. {
            let (sn, c) = (f * 1.7).sin_cos();
            let p = [x, s.floor(x, z) - 1.6 + t.max(0.) * 30., z];
            s.sword(p, [sn * 0.1, -0.995, c * 0.1], f * 1.7, SWORD * left.min(1.))
        }
    }
    s.hurl([o.p[0], o.p[2]], 4., b, Fragments { n: 18, speed: 19., size: 1.4 }, o.seed + 60);
    s.thud(o.p[0], o.p[2], b, 0., 0.16)
}
pub fn blades(s: &mut Storm, o: &Mark, a: f32) {
    if a > HIS + 1.6 || o.broke(a).is_some_and(|b| b > 0.) {
        return;
    }
    if a > HIS {
        return bursts(s, o, a - HIS);
    }
    for i in 0..blades::N {
        planted(s, o, i, a);
        if a >= FIST {
            wheels(s, o, i, a - FIST)
        }
    }
}
