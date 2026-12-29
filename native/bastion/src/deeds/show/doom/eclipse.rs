//! The fallen emperor's moves: black glass breaks out of the ground in the wake of his sword, the blades of his wings
//! fly out and home again. And how he wakes: he burns from his own wound to a cinder, and out of the fire behind it
//! steps what he has become.
use super::super::super::doom::eclipse::{BREAKS, SLASH, leap, quills, rift};
use super::night::*;
use super::*;
use crate::deeds::show::forms::Axis;

/// Half the angle of the slash.
const FAN: f32 = 0.83;

/// A fan of black fangs runs out from under the slash and bursts.
pub fn cleft(s: &mut Storm, o: &Mark, a: f32) {
    if a > 3.6 {
        return;
    }
    for i in 0..44 {
        let j = o.seed + i * 3;
        let u = ((i as f32 + dice(j, 1)) / 44.).sqrt();
        let turn = o.yaw + (dice(j, 2) * 2. - 1.) * FAN;
        let r = 4.5 + (SLASH - 5.) * u;
        let (dx, dz) = turned(turn, r);
        let c = Crag {
            turn,
            lean: 0.5 + 0.35 * dice(j, 4),
            long: 1.4 + 3.1 * u * (0.5 + 0.5 * dice(j, 3)),
            stands: BREAKS + 0.05 * dice(j, 5) - 0.009 * r,
            pieces: 4,
            fling: 10.,
            ..Crag::default()
        };
        s.crag(o.p[0] + dx, o.p[2] + dz, a - 0.009 * r, c, j)
    }
    s.thud(o.p[0], o.p[2], a, BREAKS, 0.035);
    if a >= 0.9 {
        return;
    }
    for i in 0..26 {
        let turn = o.yaw - FAN + i as f32 / 25. * 2. * FAN;
        let (dx, dz) = turned(turn, 5. + (SLASH - 6.) * dice(i, 1) + spent(a * 6.) * 2.5);
        let (x, z) = (o.p[0] + dx, o.p[2] + dz);
        s.clod([x, s.floor(x, z) + 0.4 + a, z], 1.2 + a * 2.4, i, 0.1 + a * 0.9, CLOD)
    }
}
/// What his full stone adds: one tall fin of glass that races ahead through the ground.
pub fn sliver(s: &mut Storm, o: &Mark, a: f32) {
    const N: i32 = 13;
    if a > 3.4 {
        return;
    }
    for k in 0..N {
        let f = k as f32;
        let (x, z) = o.from(5. + (o.size - 5.) * (f + 0.5) / N as f32, (dice(k, 1) - 0.5) * 0.7, 0.);
        let long = 4.5 + 3.6 * (f / (N - 1) as f32 * TAU * 0.425 + 0.3).sin();
        let b = a - 0.016 * f;
        let c =
            Crag { turn: o.yaw, lean: 0.42, long, slim: 0.62, stands: 0.34, pieces: 5, fling: 9., ..Crag::default() };
        s.crag(x, z, b, c, o.seed + k);
        if k % 2 > 0 {
            s.stirred(x, z, b, 1.4, 2, k * 13)
        }
    }
    if a > 0.5 {
        return;
    }
    let (nx, nz) = o.from(4., 0., 0.);
    let (fx, fz) = o.from(4. + (o.size - 4.) * sat(a / 0.22), 0., 0.);
    let (n, f) = ([nx, s.floor(nx, nz) + 0.2, nz], [fx, s.floor(fx, fz) + 0.2, fz]);
    s.beam(n, f, 0.8, COLD, o.seed as f32, a / 0.5)
}
/// Crag `k` of the row behind his point.
fn tooth(s: &mut Storm, o: &Mark, k: i32, a: f32) {
    let n = rift::TEETH as f32;
    let f = k as f32;
    let late = rift::OVER * f / n;
    let t = a - late;
    if t <= 0. {
        return;
    }
    let j = o.seed + k * 7;
    let side = if k % 2 > 0 { 1. } else { -1. };
    let d = rift::FROM + (rift::TO - rift::FROM) * (f + 0.5) / n;
    let (x, z) = o.from(d, side * (0.35 + 0.75 * dice(j, 1)), 0.);
    let lands = rift::OVER + rift::STAND + 0.012 * f;
    let big = k % 3 == 0;
    let c = Crag {
        kind: if big { Stone::Crag } else { Stone::Spire },
        turn: o.yaw + side * (0.5 + 0.9 * dice(j, 2)),
        lean: 0.16 + 0.3 * dice(j, 4),
        long: if big { 7.4 } else { 4.6 } + 2.4 * dice(j, 3),
        slim: if big { 0.62 } else { 0.95 },
        stands: o.cut.map_or(lands, |c| lands.min(c)) - late,
        pieces: 8,
        fling: 11.,
    };
    s.crag(x, z, t, c, j);
    s.stirred(x, z, t, 1.7, 2, k * 17)
}
pub fn rift(s: &mut Storm, o: &Mark, a: f32) {
    if a > 5. {
        return;
    }
    (0..rift::TEETH).for_each(|k| tooth(s, o, k, a));
    if a < 1.3 && o.broke(a).is_none_or(|b| b < 0.) {
        let (x, z) = o.from(rift::FROM - 1., 0., 0.);
        let (fx, fz) = o.from(rift::FROM + (rift::TO - rift::FROM) * sat(a / rift::OVER), 0., 0.);
        let (n, f) = ([x, s.floor(x, z) + 0.12, z], [fx, s.floor(fx, fz) + 0.12, fz]);
        s.beam(n, f, 0.9, DARK, o.seed as f32, 0.1 + a / 1.3 * 0.9)
    }
    s.thud(o.p[0], o.p[2], a, rift::OVER + rift::STAND, 0.06)
}
/// Seconds after the first throw at which all of them are called home.
const HOME: f32 = 1.26;
/// Blade `i` of wing pair `v`: from his wing to where its point goes in, and back.
fn quill(s: &mut Storm, o: &Mark, v: i32, i: i32, a: f32) {
    let t = a - v as f32 * 0.12;
    let cut = o.broke(a).filter(|b| *b >= 0.);
    let back = if cut.is_some() { 0. } else { sat((a - HOME - 0.02 * v as f32) / 0.26).powf(1.6) };
    if t <= 0. || back >= 1. {
        return;
    }
    let (turn, far) = quills::lane(v, i);
    let high = o.p[1] + 15.5 - 2.3 * v as f32;
    let (wx, wz) = o.from(-1.4, if i % 2 > 0 { -1. } else { 1. } * (4.5 + 1.2 * (i >> 1) as f32), 0.);
    let (x, z) = o.from(far, 0., turn);
    let wing = [wx, high, wz];
    let end = [x, s.floor(x, z), z];
    let d = less(end, wing);
    let far = dot(d, d).sqrt();
    let to = mul(d, 1. / far);
    if let Some(b) = cut {
        return s.splinters(end, b, Wreck { n: 3, speed: 4., size: 1.6, ..Wreck::default() }, i + v * 9);
    }
    let u = sat(t / quills::FLIGHT);
    let hit = t - quills::FLIGHT;
    let flies = u < 1. || back > 0.;
    let long = 4.3 - 0.25 * v as f32;
    // Its point goes in and it stays in the slant it came with.
    let p = add(wing, mul(to, far * u * (1. - back) - long * 0.25));
    let heat = 0.5 + if flies { 2. } else { 1.5 * (-hit * 4.).exp() };
    s.glass(Stone::Shard, p, Axis(to, i as f32, long * if flies { 1.3 } else { 1. }, long * 0.55), heat);
    if hit > 0. && hit < 0.9 {
        s.stirred(x, z, hit, 1.3, 2, o.seed + v * 50 + i * 5)
    }
}
pub fn quills(s: &mut Storm, o: &Mark, a: f32) {
    if a > 4.5 {
        return;
    }
    for v in 0..3 {
        (0..quills::EACH * 2).for_each(|i| quill(s, o, v, i, a));
        s.thud(o.p[0], o.p[2], a, v as f32 * 0.12 + quills::FLIGHT, 0.035)
    }
}
/// He is gone: the ground he left stands up after him and falls to pieces.
pub fn leap(s: &mut Storm, o: &Mark, a: f32) {
    if a > 3.6 {
        return;
    }
    let [x, _, z] = o.p;
    for i in 0..15 {
        let j = o.seed + i * 3;
        let turn = (i as f32 + 0.6 * dice(j, 1)) / 15. * TAU;
        let r = 1.4 + 2.6 * dice(j, 2);
        let (dx, dz) = turned(turn, r);
        let c = Crag {
            turn,
            lean: 0.1 + 0.12 * r,
            long: 3.4 + 5.4 * dice(j, 3).powf(1.4),
            slim: 0.8,
            stands: 0.42 + 0.2 * dice(j, 4),
            fling: 9.,
            ..Crag::default()
        };
        s.crag(x + dx, z + dz, a - 0.02 * r, c, j)
    }
    s.dust_wall([x, z], [1.5, 9.], a, 26, 1.7, o.seed);
    s.plates([x, z], 3.4, a, 8, 2., o.seed)
}
/// Where his point goes in a black crown breaks out of the ground, highest at its rim.
pub fn crater(s: &mut Storm, o: &Mark, a: f32) {
    if a > 4.4 {
        return;
    }
    let [x, y, z] = o.p;
    let r = leap::R;
    for i in 0..34 {
        let j = o.seed + i * 3;
        let outer = i < 16;
        let [n, near, wide, low, more] = if outer { [16., 0.92, 0.2, 4.4, 3.6] } else { [18., 0.35, 0.45, 1.8, 2.] };
        let turn = (i as f32 + 0.7 * dice(j, 1)) / n * TAU;
        let far = r * (near + wide * dice(j, 2));
        let big = outer && i % 4 == 0;
        let (dx, dz) = turned(turn, far);
        let c = Crag {
            kind: if big { Stone::Crag } else { Stone::Spire },
            turn,
            lean: 0.35 + 0.4 * dice(j, 3),
            long: low + more * dice(j, 4),
            slim: if big { 0.65 } else { 1. },
            stands: 1. + 0.35 * dice(j, 6),
            fling: 8.,
            ..Crag::default()
        };
        s.crag(x + dx, z + dz, a - 0.02 - 0.012 * far, c, j)
    }
    s.plates([x, z], r * 1.2, a, 16, 2.9, o.seed + 5);
    s.hurl([x, z], r * 0.5, a, Fragments { n: 26, speed: 15., size: 1.5 }, o.seed);
    let w = Wreck { n: 40, speed: 17., size: 1.7, up: 0.9, heat: 3., ..Wreck::default() };
    s.splinters([x, y + 1., z], a, w, o.seed + 9);
    s.dust_wall([x, z], [r * 0.7, 11.], a, 46, 2.4, o.seed);
    if a < 0.25 {
        s.glow([x, y + 1.5, z], 5., COLD, 0.6 * (1. - a / 0.25))
    }
}
/// Seconds from the stab through kneeling, changing form and pulling the blade free.
const STABBED: f32 = 0.88;
const KNELT: f32 = 1.88;
const COMES: f32 = 2.62;
const TORN: f32 = 4.1;
const OVER: f32 = 5.2;
/// Fire that goes on burning on one spot between two seconds.
fn blaze(s: &mut Storm, (x, z): (f32, f32), a: f32, [starts, ends]: [f32; 2], [r, high]: [f32; 2], seed: i32) {
    let mut k = (((a - starts) / 0.2).floor() as i32 - 5).max(0);
    while starts + k as f32 * 0.2 < a.min(ends) {
        let j = seed + k * 17;
        let (px, pz) = (x + (dice(j, 1) - 0.5) * r, z + (dice(j, 2) - 0.5) * r);
        let w = round(r * (0.55 + 0.5 * dice(j, 3)), high * (0.65 + 0.5 * dice(j, 4)), 0.5);
        s.corona(px, pz, a - starts - k as f32 * 0.2, w, j);
        k += 1
    }
}
pub fn shroud(s: &mut Storm, o: &Mark, a: f32) {
    let b = a - STABBED;
    if a > OVER || b <= 0. || o.broke(a).is_some_and(|b| b >= 0.) {
        return;
    }
    let [x, y, z] = o.p;
    let (ex, ez) = o.from(-2., 0., 0.);
    s.corona(ex, ez, b, round(2., 12., 3.), o.seed);
    if b < 0.3 {
        s.glow([x, y + 11., z], 7., CORONA, 1. - b / 0.3)
    }
    // Sparks torn upwards off a burning body.
    for i in 0..60 {
        let u = (b * (0.7 + 0.5 * dice(i, 1)) + dice(i, 2)).fract();
        if b - u < 0. || a - u > TORN {
            continue;
        }
        let turn = dice(i, 3) * TAU + 1.5 * u;
        let (dx, dz) = turned(turn, 1. + 3.2 * dice(i, 4) + 2.5 * u);
        let size = 0.42 * (0.4 + 0.6 * dice(i, 6)) * (1. - u) * sat(u * 8.);
        let p = [x + dx, y + 3. + 11. * dice(i, 5) + 13. * u, z + dz];
        s.ember(p, [turn.cos() * 4., 14., 0.], size, 0.8)
    }
    blaze(s, (x, z), a, [STABBED + 0.15, TORN - 0.3], [2.6, 10.], o.seed + 50);
    let k = a - KNELT;
    s.dust_wall([x, z], [2., 10.], k, 30, 2., o.seed);
    s.plates([x, z], 4.5, k, 11, 2.4, o.seed);
    // The wall of fire he comes out of.
    blaze(s, o.from(-11., 0., 0.), a, [COMES - 0.25, COMES + 0.75], [5., 23.], o.seed + 90);
    for (at, power) in [(STABBED, 0.16), (KNELT, 0.11), (TORN, 0.14)] {
        s.thud(x, z, a, at, power)
    }
    let t = a - TORN;
    if t <= 0. {
        return;
    }
    s.corona(x, z, t, round(2.4, 16., 3.), o.seed + 7);
    if t < 0.3 {
        let (tx, tz) = o.from(4., 0., 0.);
        s.glow([tx, y + 14., tz], 9., CORONA, 1.1 * (1. - t / 0.3))
    }
}
/// The blade tried: a ring of fire off its edge all the way round him, and his old body blown away ahead of him.
pub fn arise(s: &mut Storm, o: &Mark, b: f32) {
    if b > 3. {
        return;
    }
    let [x, _, z] = o.p;
    if b <= 1.8 {
        for i in 0..80 {
            let run = (6. + 26. * dice(i, 1)) * spent(2.2 * b) * 0.5;
            let turn = (dice(i, 2) - 0.5) * 1.3;
            let (px, pz) = o.from(run + 2. * (dice(i, 3) - 0.5), 4. * (dice(i, 4) - 0.5), turn);
            let p = [px, s.floor(px, pz) + 1. + 8. * dice(i, 5) + 2.5 * b, pz];
            s.puff(p, 1.6 + 2.6 * dice(i, 6) + b * 2., i, 0.08 + b * 0.5, [0.055, 0.046, 0.044]);
            if i % 3 == 0 && b < 1. {
                s.ember(p, [0., 4., 0.], 0.45 * dice(i, 7) * (1. - b), 0.7)
            }
        }
    }
    for k in 0..3 {
        let f = k as f32;
        s.corona(x, z, b - 0.1 * f, round(5. + 4.5 * f, 13. - 3. * f, 6.), o.seed + k * 37)
    }
    s.dust_wall([x, z], [5., 15.], b, 54, 2.7, o.seed);
    s.plates([x, z], 9., b, 18, 3., o.seed + 9)
}
