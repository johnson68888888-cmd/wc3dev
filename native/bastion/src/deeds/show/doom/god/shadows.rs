//! Seven shadows cross the field before the final cut.
use super::*;
use crate::deeds::show::forms::Axis;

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
    s.slash(at, [face, LIES[k]], [2.3 * (1. - 0.6 * w), deep], left, 1.1 + 0.7 * w, o.seed + i * 5)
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
        s.slash(p, [turn, LIES[i as usize]], [9., 11.], left, 1.3, o.seed + i * 5 + 1)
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
    s.dust_wall([mx, mz], [1.5, 9.], a, 26, 1.8, o.seed);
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
                s.put(Relic::Block, p, Axis([q, c, 0.4], i as f32, size * 1.6, size * 1.3), 0.)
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
            s.plates([x, z], 5., late, 7, 3., o.seed + k * 19)
        }
        if k % 4 == 0 {
            s.dust_wall([x, z], [4., 15.], late, 24, 2.8, o.seed + k)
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
    s.hurl([o.p[0], o.p[2]], 6., b, Fragments { n: 26, speed: 22., size: 1.5 }, o.seed + 70)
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
