//! The matriarch dives beneath the turf and breaks through.
use super::*;
use crate::deeds::show::forms::{Life, Spray, Stamp};

pub fn plunge(s: &mut Storm, o: &Mark, a: f32) {
    let [x, y, z] = o.p;
    s.hole(o, 2.3, a / 6.);
    s.plates([x, z], 2.6, a, 13, 1.9, o.seed);
    s.plates([x, z], 4.2, a - 0.08, 11, 1.2, o.seed + 200);
    s.hurl([x, z], 1.5, a, Fragments { n: 14, speed: 11., size: 1.3 }, o.seed);
    s.dust_wall([x, z], [2., 4.2], a, 24, 1.7, o.seed);
    s.throw_rock([x, z], a, Spray(22, 9., 0.6, o.seed), 0.);
    // The rest of her keeps grinding the edge of the hole.
    for i in 0..16 {
        let u = (a * 1.4 + i as f32 / 16.).fract();
        if a <= 1.1 + u {
            let (dx, dz) = turned(i as f32 * 2.4, 2. + u * 2.);
            s.clod([x + dx, y + 0.5 + u * 1.7, z + dz], 1.2 + u * 1.8, o.seed + i, 0.1 + u * 0.8, CLOD)
        }
    }
}
/// The turf swells and breaks over her back as she goes under it.
pub fn ridge(s: &mut Storm, o: &Mark, a: f32) {
    let (tx, tz) = (o.path[0], o.path[1]);
    let (lx, lz) = (tx - o.p[0], tz - o.p[2]);
    let many = (lx.hypot(lz) / 0.8).round().clamp(6., 60.) as i32;
    let across = (-lx).atan2(lz);
    let run = o.size * 0.86;
    for i in 0..many {
        let u = (i as f32 + 0.5) / many as f32;
        let b = a - u * run;
        if b <= 0. || b > 2.4 {
            continue;
        }
        let j = o.seed + i;
        let side = if i % 2 > 0 { 1. } else { -1. };
        let off = side * (0.55 + 0.5 * dice(j, 1));
        let (x, z) = (o.p[0] + lx * u + across.cos() * off, o.p[2] + lz * u + across.sin() * off);
        let turn = across + if side < 0. { TAU * 0.5 } else { 0. };
        s.crust_cold(Stamp([x, z], 1.5 + 1.1 * dice(j, 2), turn), Life(b, 0.35), j);
        if b < 1.4 {
            let y = s.floor(x, z) + 0.5 + b;
            s.clod([x, y, z], 1.2 + b * 2.4, j, 0.06 + b * 0.62, CLOD)
        }
    }
    // The ground over the end of it shakes before it goes.
    let near = (a - run * 0.7) / (o.size - run * 0.7);
    if near <= 0. || near > 1. {
        return;
    }
    for i in 0..14 {
        let f = i as f32;
        let u = (a * 3. + f / 14.).fract();
        let (dx, dz) = turned(f * 2.4, burrow::R * (0.35 + 0.6 * dice(i, 3)));
        let (x, z) = (tx + dx, tz + dz);
        let y = s.floor(x, z);
        let size = 0.18 + 0.2 * dice(i, 5);
        let hop = near * 1.1 * (TAU * 0.5 * u).sin();
        s.from(x, z, i);
        s.rubble(Relic::Rock, [x, y + hop, z], [size; 3], [f, u * 4., u * 2.], 0.);
        s.clod([x, y + 0.3 + u * 0.6, z], 0.8 + u, i, 0.25 + u * 0.6, CLOD)
    }
}
pub fn breach(s: &mut Storm, o: &Mark, a: f32) {
    let [x, y, z] = o.p;
    s.hole(o, 3., a / 7.);
    s.plates([x, z], 3.4, a, 15, 3., o.seed);
    s.plates([x, z], 5.4, a - 0.07, 16, 1.9, o.seed + 300);
    s.hurl([x, z], 1.5, a, Fragments { n: 26, speed: 17., size: 2.1 }, o.seed);
    s.dust_wall([x, z], [2.5, 7.], a, 36, 2.2, o.seed);
    s.throw_rock([x, z], a, Spray(40, 12., 0.95, o.seed), 0.);
    s.gush(Wet::Gore, &o.at([x, y + 4., z]), a, 26, 9., [TAU * 0.5, 0.45]);
    // Earth carried up with her, and pouring off her sides.
    for i in 0..46 {
        let j = o.seed + i * 3;
        let lift = 7. + 11. * dice(j, 1);
        let high = 0.6 + lift * a * (-a * 1.1).exp() * 1.25 - 2.2 * a * a;
        if a > 1.7 || high < 0. {
            continue;
        }
        let (dx, dz) = turned(dice(j, 2) * TAU, 1. + (1.2 + 2.4 * dice(j, 3)) * spent(a * 3.));
        s.clod([x + dx, y + high, z + dz], 1.4 + a * 2.6, j, 0.04 + a * 0.55, CLOD)
    }
}
/// The front of her comes down: the ground is thrown off to both sides along its whole length.
pub fn fall(s: &mut Storm, o: &Mark, a: f32) {
    let (dx, dz) = turned(o.yaw, 1.);
    let on = |along: f32, off: f32| (o.p[0] + dx * along + dz * off, o.p[2] + dz * along - dx * off);
    for i in 0..44 {
        let j = o.seed + i * 3;
        let side = if i % 2 > 0 { 1. } else { -1. };
        let along = -8. + i as f32 / 44. * 17.;
        let (x, z) = on(along, side * (1.8 + (3. + 3. * dice(j, 1)) * spent(a * 5.)));
        if a < 1.7 {
            let y = s.floor(x, z) + 0.5 + a * 1.2;
            s.clod([x, y, z], 1.8 + a * 2.6, j, 0.05 + a * 0.55, CLOD)
        }
        if i % 2 == (i >> 1) % 2 {
            continue;
        }
        let (x, z) = on(along, side * (2.4 + 1.6 * dice(j, 2)));
        let turn = (-dx * side).atan2(dz * side);
        s.crust_cold(Stamp([x, z], 1.2 + 1.5 * dice(j, 4), turn), Life(a - 0.02 * dice(j, 3), 0.7 + dice(j, 5)), j)
    }
    let (x, z) = on(4., 0.);
    s.hurl([x, z], 2.5, a, Fragments { n: 16, speed: 11., size: 1.6 }, o.seed);
    s.throw_rock([x, z], a, Spray(20, 12., 0.6, o.seed), 0.)
}
