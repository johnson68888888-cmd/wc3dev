//! The eclipsed god's moves: his molten sword throws crescents of its fire, hangs its cuts in the air, drives fire
//! through the ground and calls ten more of its kind; and at last he cuts the air itself, which opens, swallows, and
//! slams shut.
use super::super::super::doom::god::{blades, flash, pyre, reap, seven};
use super::night::*;
use super::*;
use crate::model::UnitKind;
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
        s.slash([x, y, z], o.yaw, tilt, wide, wide * 1.25, left, 1.15, o.seed);
        // Two thinner ones ride above it.
        for k in 1..3 {
            let f = k as f32;
            let (bx, bz) = o.from(d - 2.6 * f, 0., 0.);
            let (tilt, wide) = (tilt * (1. + 0.5 * f), wide * (1. - 0.2 * f));
            s.slash([bx, y + 1.9 * f, bz], o.yaw, tilt, wide, wide * 0.6 / (1. - 0.2 * f), left, 0.8, o.seed + k)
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
    s.slash(p, turn + HALF * 0.5, (dice(i, 4) - 0.5) * 1.5, wide, thin * 3., 1., heat, i * 5)
}
pub fn flash(s: &mut Storm, o: &Mark, a: f32) {
    let end = if o.broke(a).is_some_and(|b| b >= 0.) { 0. } else { 1.3 - a };
    if a < 1.4 {
        (0..flash::CUTS).for_each(|i| hung(s, o, i, a - flash::FIRST - flash::BEAT * i as f32, end))
    }
    // Where he stood the air shuts with a clap.
    let (x, z) = (o.path[0], o.path[1]);
    s.dust_wall(x, z, 1., 8., a, 22, 1.7, o.seed);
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
    s.dust_wall(x, z, 3., o.size, a, 44, 2.4, o.seed);
    s.plates(x, z, o.size * 0.75, a, 16, 2.8, o.seed);
    s.hurl(x, z, 3., a, 26, 17., 1.6, o.seed);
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
    s.vault(p, o.yaw + turn, pyre::HOP, 5.5 + 2.6 * f, head.min(1.), (head - 1.15) / 1.7, 1.1, j);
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
    s.plates(hx, hz, 2.4, a, 8, 2.2, o.seed);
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
    s.hurl(o.p[0], o.p[2], 4., b, 18, 19., 1.4, o.seed + 60);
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
/// How the fire off the blade of each shadow lies: 0 level, a quarter turn upright.
const LIES: [f32; 6] = [0.12, 1.57, -1.1, 1.4, 0., -0.7];
/// Seconds before and after its blow that a shadow is to be seen.
const COMES: f32 = 0.1;
const GOES: f32 = 0.13;
/// Poses baked of each shadow, from `EARLY` seconds before its blow, `GAP` seconds apart.
const POSES: f32 = 5.;
const EARLY: f32 = 0.08;
const GAP: f32 = 0.046;

/// How far along its lane a shadow is `t` seconds after its blow: in like a bolt, almost still in the blow, and out.
fn flown(t: f32) -> f32 {
    let half = seven::LONG / 2.;
    let slow = 26. * t;
    if t.abs() < 0.045 {
        return half + slow;
    }
    let u = sat((t.abs() - 0.045) / (if t < 0. { COMES } else { GOES } - 0.045));
    half + slow + t.signum() * (half - 4.) * u.powf(1.3)
}
fn darts(s: &mut Storm, o: &Mark, i: i32, a: f32, rig: Option<&Rig>) {
    let t = a - seven::STRIKES[i as usize];
    if !(-COMES..=GOES).contains(&t) {
        return;
    }
    let (x, z, turn) = seven::lane(i, o.p[0], o.p[2], o.yaw);
    let (dx, dz) = turned(turn, flown(t));
    let (px, pz) = (x + dx, z + dz);
    let rush = sat((t.abs() - 0.03) / 0.05);
    let gone = if t < 0. { 0.3 * rush } else { sat(t / GOES).powi(2) };
    let smear = 9. + 12. * rush;
    let p = [px, s.floor(px, pz), pz];
    let pose = i as f32 * POSES + ((t * 0.8 + EARLY) / GAP).clamp(0., POSES - 1.001);
    s.shadow(p, turn, pose, [gone, smear, 1.3]);
    if gone < 0.6 && smear < 15. {
        let first = rig.map_or(0., |r| (r.rows.len() / r.names.len().max(1)) as f32 - 6. * POSES);
        armed(s, rig, p, turn, first + pose)
    }
}
/// The place of his sword as he draws it back.
fn hilt(s: &Storm, o: &Mark) -> P3 {
    let (x, z) = o.from(-seven::STANDS, 3., 0.);
    [x, s.floor(x, z) + 9., z]
}
/// Black and gold, what its flight leaves hanging in the air, until he calls it back into the sword.
fn residue(s: &mut Storm, o: &Mark, i: i32, a: f32) {
    let k = i as usize;
    let t = a - seven::STRIKES[k];
    let u = sat((a - seven::BACK - 0.03 * i as f32) / 0.3);
    if t < -0.02 || u >= 1. {
        return;
    }
    let (x, z, turn) = seven::lane(i, o.p[0], o.p[2], o.yaw);
    let [hx, hy, hz] = hilt(s, o);
    let (dx, dz) = turned(turn, seven::LONG * (0.35 + 0.6 * sat((t + 0.02) / 0.14)));
    let (px, pz) = (x + dx, z + dz);
    let w = u * u * u;
    // It swings round on its way back to him.
    let side = 9. * (u * HALF).sin() * if i % 2 > 0 { 1. } else { -1. };
    let back = (hx - px).atan2(hz - pz);
    let floor = s.floor(px, pz);
    let at = [
        px + (hx - px) * w + back.cos() * side,
        floor + 5. + 0.6 * i as f32 + (hy - floor - 5.) * w,
        pz + (hz - pz) * w - back.sin() * side,
    ];
    let deep = if u > 0. { 24. } else { seven::LONG * 0.9 * sat((t + 0.02) / 0.12) } * (1. - 0.5 * w);
    let left = 0.42 + 0.58 * (-t.max(0.) * 5.).exp();
    let face = if u > 0. { back } else { turn };
    s.slash(at, face, LIES[k], 2.3 * (1. - 0.6 * w), deep, left, 1.1 + 0.7 * w, o.seed + i * 5)
}
/// The blow itself: a crescent off the blade, and the ground alight along the lane.
fn strikes(s: &mut Storm, o: &Mark, i: i32, a: f32) {
    let t = a - seven::STRIKES[i as usize];
    if t <= 0. || t > 1.4 {
        return;
    }
    let (x, z, turn) = seven::lane(i, o.p[0], o.p[2], o.yaw);
    let at = |d: f32| {
        let (dx, dz) = turned(turn, d);
        (x + dx, z + dz)
    };
    let left = sat(1. - (t - 0.1) / 0.16);
    if left > 0. {
        let (cx, cz) = at(seven::LONG * (0.5 + 0.35 * sat(t / 0.2)));
        let p = [cx, s.floor(cx, cz) + 6., cz];
        s.slash(p, turn, LIES[i as usize], 9., 11., left, 1.3, o.seed + i * 5 + 1)
    }
    for k in 0..4 {
        let (px, pz) = at(4. + (seven::LONG - 6.) * (k as f32 / 3.));
        let w = Ring { r: 0.7, long: 2.8, yaw: turn, high: 5.5, out: 0.8 };
        s.corona(px, pz, t - 0.015 * k as f32, w, o.seed + i * 31 + k);
        if k % 2 > 0 {
            s.stirred(px, pz, t, 1.8, 4, i * 31 + k)
        }
    }
    s.thud(o.p[0], o.p[2], t, 0., 0.07)
}
/// Every fire on the field leans over to him and runs into the sword.
fn gathers(s: &mut Storm, o: &Mark, a: f32) {
    let b = a - seven::BACK;
    if b <= 0. || b > 0.5 {
        return;
    }
    let [hx, hy, hz] = hilt(s, o);
    for i in 0..90 {
        let u = sat((b - 0.2 * dice(i, 1)) / 0.28);
        if u <= 0. || u >= 1. {
            continue;
        }
        let (dx, dz) = turned(dice(i, 3) * TAU, 16. * dice(i, 2).sqrt());
        let (x0, z0) = (o.p[0] + dx, o.p[2] + dz);
        let floor = s.floor(x0, z0);
        let w = u * u;
        let y = floor + 0.6 + (hy - floor) * w + 3. * (u * HALF).sin();
        let v = 7. * u;
        let p = [x0 + (hx - x0) * w, y, z0 + (hz - z0) * w];
        s.ember(p, [(hx - x0) * v, 6., (hz - z0) * v], 0.38 * (0.4 + 0.6 * dice(i, 4)), 0.8)
    }
}
/// Where the cut will lie, on the ground.
fn warns(s: &mut Storm, o: &Mark, a: f32) {
    let u = sat((a - seven::BACK) / 0.3);
    if u <= 0. || a > seven::CUT {
        return;
    }
    for ahead in [-seven::DEEP, seven::DEEP] {
        let (ax, az) = o.from(ahead, -seven::WIDE * u, 0.);
        let (bx, bz) = o.from(ahead, seven::WIDE * u, 0.);
        let (p, q) = ([ax, s.floor(ax, az) + 0.15, az], [bx, s.floor(bx, bz) + 0.15, bz]);
        s.beam(p, q, 0.4, CORONA, 5. + ahead, 0.2)
    }
}
pub fn seven(s: &mut Storm, o: &Mark, a: f32, rigs: &BTreeMap<u16, Rig>) {
    if a > seven::CUT + 1.4 {
        return;
    }
    let on = o.broke(a).is_none_or(|b| b < 0.);
    let (mx, mz) = (o.path[0], o.path[1]);
    s.corona(mx, mz, a, round(2.2, 11., 4.), o.seed);
    s.dust_wall(mx, mz, 1.5, 9., a, 26, 1.8, o.seed);
    if on {
        gathers(s, o, a);
        warns(s, o, a)
    }
    let rig = rigs.get(&(UnitKind::GOD.index() as u16));
    for i in 0..6 {
        if o.cut.is_some_and(|c| c < seven::STRIKES[i as usize]) {
            continue;
        }
        strikes(s, o, i, a);
        if on {
            darts(s, o, i, a, rig);
            residue(s, o, i, a)
        }
    }
}
/// The cut from the hair to the slam: seconds after it was made.
fn mouth(a: f32) -> Rift {
    let drawn = sat(a / 0.06);
    if a < seven::OPENS {
        // The world hangs there, cut through; the two halves creep on.
        let slip = 2.6 * spent(a * 30.) + 1.5 * a;
        return Rift { drawn, slip, line: 1. + 0.5 * (-a * 12.).exp(), ..Rift::default() };
    }
    let t = a - seven::OPENS;
    let wide = 1. - (-t * 13.).exp() * (t * 15.).cos();
    let slam = sat((a - seven::SHUTS + 0.09) / 0.09).powi(2);
    Rift {
        drawn,
        slip: 3. * (-t * 9.).exp(),
        sucks: 3. * wide * (1. - slam),
        gape: seven::GAPE * wide * (1. + 0.05 * (t * 23.).sin()) * (1. - slam),
        line: (-t * 34.).exp(),
        heat: 0.7 + 1.2 * (-t * 6.).exp() + slam,
    }
}
/// Stones, fire and dust off the ground, drawn into it.
fn swallows(s: &mut Storm, o: &Mark, a: f32) {
    let b = a - seven::OPENS;
    if b <= 0. || b > seven::SHUTS - seven::OPENS {
        return;
    }
    for i in 0..120 {
        let u = (b / 0.42 + dice(i, 1)).fract();
        if b < u * 0.42 {
            continue;
        }
        let side = if i % 2 > 0 { 1. } else { -1. };
        let right = (dice(i, 2) - 0.5) * 1.7 * seven::WIDE;
        let (x0, z0) = o.from(side * (4. + 13. * dice(i, 3)), right, 0.);
        let (x1, z1) = o.from(0., right * 0.85, 0.);
        let w = u.powf(2.4);
        let y = s.floor(x0, z0) * (1. - w) + (o.p[1] + seven::HIGH) * w + 1.5 * (u * HALF).sin();
        let p = [x0 + (x1 - x0) * w, y, z0 + (z1 - z0) * w];
        let size = (0.35 + 0.9 * dice(i, 4).powi(2)) * (1. - 0.6 * w) * sat(u * 6.);
        let v = 6. * u;
        match i % 3 {
            0 => s.ember(p, [(x1 - x0) * v, 8. * u, (z1 - z0) * v], size * 0.5, 0.75),
            1 => {
                let (q, c) = (b * 9. + i as f32).sin_cos();
                s.from(x0, z0, i);
                s.put(Relic::Block, p, [q, c, 0.4], i as f32, size * 1.6, size * 1.3, 0.)
            }
            _ => s.clod(p, 1.3 + size, i, 0.2 + 0.5 * u, [0.16, 0.13, 0.1]),
        }
    }
}
/// The two halves of the world meet: along the whole line fire and crust are thrown off to both sides.
fn slams(s: &mut Storm, o: &Mark, b: f32, tilt: f32) {
    if b <= 0. || b > 2.4 {
        return;
    }
    for k in 0..9 {
        let off = k as f32 - 4.;
        let right = off / 4. * seven::WIDE * 0.9;
        let late = b - 0.02 * off.abs();
        for side in [-1, 1] {
            let (px, pz) = o.from(side as f32 * (3. + 9. * spent(late.max(0.) * 7.)), right, 0.);
            let w = Ring { r: 1.1, long: 3., yaw: o.yaw + HALF * 0.5, high: 11., out: 1.5 };
            s.corona(px, pz, late, w, k * 13 + side)
        }
        let (x, z) = o.from(0., right, 0.);
        if k % 2 == 0 {
            s.plates(x, z, 5., late, 7, 3., o.seed + k * 19)
        }
        if k % 4 == 0 {
            s.dust_wall(x, z, 4., 15., late, 24, 2.8, o.seed + k)
        }
    }
    let flash = 1. - b / 0.22;
    if flash > 0. {
        let lift = tilt.sin() * seven::WIDE;
        let (ax, az) = o.from(0., -seven::WIDE, 0.);
        let (bx, bz) = o.from(0., seven::WIDE, 0.);
        let y = o.p[1] + seven::HIGH;
        s.beam([ax, y - lift, az], [bx, y + lift, bz], 5. * flash * flash, CORONA, 9., 1. - 1e-3)
    }
    s.hurl(o.p[0], o.p[2], 6., b, 26, 22., 1.5, o.seed + 70)
}
pub fn sever(s: &mut Storm, o: &Mark, a: f32) {
    let cut = o.broke(a).filter(|b| *b >= 0.);
    // Broken off, it closes without a blow.
    let mut l = mouth(cut.map_or(a, |b| a - b));
    if let Some(b) = cut {
        l.gape *= sat(1. - b / 0.15)
    }
    let p = [o.p[0], o.p[1] + seven::HIGH, o.p[2]];
    let mut tilt = lean(s, p, o.yaw);
    if cut.map_or(a < seven::SHUTS, |b| b < 0.15) {
        tilt = s.rift(p, o.yaw, seven::WIDE, l)
    }
    if cut.is_some() {
        return;
    }
    swallows(s, o, a);
    slams(s, o, a - seven::SHUTS, tilt);
    s.thud(o.p[0], o.p[2], a, seven::SHUTS, 0.3)
}
