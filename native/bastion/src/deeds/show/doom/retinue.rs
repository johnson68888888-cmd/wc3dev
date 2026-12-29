//! What the widow's three servants do to the world: the guard's flying crescents, the warlock's star of blood, and the
//! ring of spires that the executioner's scythe tears out of the ground.
use super::super::super::doom::retinue::{Attendant, Task, WARLOCK, harvest, moons, star};
use super::blood::*;
use super::kit::*;
use super::night::Stone;
use super::*;
use crate::deeds::show::forms::Axis;

pub fn lunge(s: &mut Storm, o: &Mark, a: f32) {
    let (x, z) = o.from(2. + o.size * 0.8 * spent(a * 22.), 0., 0.);
    s.claw([x, o.p[1] + 3.8, z], [o.yaw, 1.2], [2.4, 6.], 1. - a / 0.2, o.seed, 1.);
    let (tx, tz) = o.from(o.size, 0., 0.);
    s.spray([tx, s.floor(tx, tz) + 2., tz], a, Fragments { n: 9, speed: 7., size: 0.35 }, o.seed, Some(o.yaw))
}
pub fn bolt(s: &mut Storm, o: &Mark, a: f32) {
    let (tx, tz) = (o.path[0], o.path[1]);
    let to = [tx, s.floor(tx, tz) + 1.2, tz];
    let u = a / o.size;
    if u < 1. {
        for i in 0..9 {
            let v = u - i as f32 * 0.035;
            if v >= 0. {
                let p = add(part(o.p, to, v), [0., 5. * v * (1. - v), 0.]);
                let size = if i > 0 { 0.6 - i as f32 * 0.05 } else { 1. };
                s.gore(p, [(tx - o.p[0]) * 2., 0., (tz - o.p[2]) * 2.], size, 0.9)
            }
        }
    }
    s.spray(to, a - o.size, Fragments { n: 12, speed: 7., size: 0.45 }, o.seed, None)
}
pub fn mow(s: &mut Storm, o: &Mark, a: f32) {
    let (x, z) = o.from(o.size * (0.72 + 0.35 * spent(a * 14.)), 0., 0.);
    s.claw([x, o.p[1] + 2.6, z], [o.yaw, 0.08], [6.4, 7.], 1. - a / 0.3, o.seed, 2.);
    for i in 0..6 {
        let w = 0.9 - 0.36 * i as f32;
        let (px, pz) = o.from(o.size * 0.8 * w.cos(), o.size * 0.8 * w.sin(), 0.);
        let p = [px, s.floor(px, pz) + 1.4, pz];
        s.spray(
            p,
            a - 0.012 * i as f32,
            Fragments { n: 5, speed: 9., size: 0.5 },
            o.seed + i * 11,
            Some(o.yaw - w - 0.8),
        )
    }
}
/// Its path: which of the three it is, across, back, and straight down.
pub fn moon(s: &mut Storm, o: &Mark, a: f32) {
    let k = o.path[0] as usize;
    let u = a / moons::OVER;
    let tilt = [0.3, -0.45, 1.35][k.min(2)];
    let (x, z) = o.from(2. + (o.size - 2.) * sat(u), 0., 0.);
    if u < 1.35 {
        let p = [x, s.floor(x, z) + if k == 2 { 3.2 } else { 3. }, z];
        s.claw(p, [o.yaw, tilt], [4.6, 6.5], sat(1.35 - u).powf(0.6), o.seed, 1.)
    }
    for i in 0..6 {
        let at = 3. + (o.size - 3.) * i as f32 / 5.;
        let b = a - at / o.size * moons::OVER;
        let (px, pz) = o.from(at, (dice(o.seed + i, 1) - 0.5) * 2.6, 0.);
        s.spray(
            [px, s.floor(px, pz) + 0.8, pz],
            b,
            Fragments { n: 5, speed: 7., size: 0.45 },
            o.seed + i * 13,
            Some(o.yaw),
        );
        if k == 2 {
            s.thorns(px, pz, b, Bed { r: 0.9, n: 3, long: 3.4, stands: 0.3, lean: 0.6 }, o.seed + i * 29)
        }
    }
}
/// The star while it is gathered, `grown` 0..1.
fn gathered(s: &mut Storm, p: P3, grown: f32, now: f32, seed: i32) {
    if grown <= 0. {
        return;
    }
    let r = 2.5 * grown;
    for i in 0..16 {
        let h = 1. - 2. * (i as f32 + 0.5) / 16.;
        let (sin, cos) = (i as f32 * 2.4 + now * 3.).sin_cos();
        let w = (1. - h * h).sqrt();
        let way = [sin * w, h, cos * w];
        let own = r * (0.75 + 0.5 * dice(seed + i, 1));
        s.glass(
            Stone::Chip,
            add(p, mul(way, own * 0.42)),
            Axis(way, i as f32, own * 1.25, own * 0.9),
            0.5 + 1.4 * grown,
        )
    }
    s.glow(p, r * 1.5, ROSE, 0.45 * grown)
}
/// Thrown over them it goes to pieces and rains spears that stand a moment and burst. Its path: where it was.
pub fn starfall(s: &mut Storm, o: &Mark, a: f32) {
    let from = [o.path[0], s.floor(o.path[0], o.path[2]) + o.path[1], o.path[2]];
    let top = add(o.p, [0., 12., 0.]);
    if a < 0.13 {
        gathered(s, part(from, top, a / 0.13), 1., a * 4., o.seed)
    }
    s.chips(top, a - 0.13, 14, 8., 1.3, o.seed);
    for i in 0..15 {
        let j = o.seed + i * 11;
        let lands = star::FALLS + star::LASTS * dice(j, 1);
        let (dx, dz) = turned(i as f32 * 2.4, o.size * ((i as f32 + 0.5) / 15.).sqrt());
        let (x, z) = (o.p[0] + dx, o.p[2] + dz);
        let foot = [x, s.floor(x, z), z];
        let v = sat((a - lands + 0.2) / 0.2);
        if a < 0.13 || v <= 0. {
            continue;
        }
        let way = less(foot, top);
        let long = 4.6 + 1.6 * dice(j, 2);
        let b = a - star::BURSTS - 0.06 * dice(j, 3);
        if b <= 0. {
            let back = long * 0.3 / dot(way, way).sqrt();
            let heat = 0.5 + 1.8 * sat(1. + b / 0.2).powi(2);
            s.glass(Stone::Chip, add(top, mul(way, v * v - back)), Axis(unit(way), j as f32, long, 2.1), heat)
        }
        s.spray(add(foot, [0., 0.5, 0.]), a - lands, Fragments { n: 5, speed: 7., size: 0.45 }, j, None);
        s.hurl([x, z], 0.2, a - lands, Fragments { n: 2, speed: 6., size: 0.7 }, j);
        s.chips(add(foot, [0., 1.6, 0.]), b, 6, 8., 1.3, j);
        if i % 3 == 0 {
            s.crown([x, z], b, 1., 3.6, j, 2.)
        }
    }
    let [x, _, z] = o.p;
    s.thud(x, z, a, star::FALLS, 0.012);
    s.thud(x, z, a, star::BURSTS, 0.022)
}
/// The blade goes in, the ground runs together towards it, and comes up as a ring of spires.
pub fn harvested(s: &mut Storm, o: &Mark, a: f32) {
    let [x, y, z] = o.p;
    s.stirred(x, z, a, 4., 18, o.seed);
    s.crown([x, z], a, 2.4, 6.5, o.seed, 4.);
    s.spill(x, z, o.size * 0.95, o.seed, a / 6.);
    if a < harvest::BURSTS + 0.05 {
        for i in 0..14 {
            let (sin, cos) = (i as f32 / 14. * TAU).sin_cos();
            let r = o.size * (1.15 - 0.9 * sat((a - 0.12) / (harvest::BURSTS - 0.12)).powi(2));
            let (px, pz) = (x + sin * r, z + cos * r);
            let p = [px, s.floor(px, pz) + 0.6, pz];
            s.strand(p, add(p, [sin * 3.5, 0.2, cos * 3.5]), 0.9, o.seed + i, 0.9);
            s.gore(p, [-sin * 20., 2., -cos * 20.], 0.8, 0.9)
        }
    }
    let b = a - harvest::BURSTS;
    for i in 0..9 {
        let turn = i as f32 / 9. * TAU + 0.2;
        let odd = i % 2 == 1;
        let (dx, dz) = turned(turn, o.size * if odd { 0.62 } else { 0.88 });
        let own = [turn, 0.42, if odd { 6.6 } else { 5. }, 0.55];
        s.spire(x + dx, z + dz, b - 0.02 * i as f32, own, o.seed + i * 43)
    }
    if b <= 0. {
        return;
    }
    s.thud(x, z, b, 0., 0.04);
    s.spray([x, y + 1., z], b, Fragments { n: 22, speed: 14., size: 0.8 }, o.seed + 9, None);
    s.haze([x, y + 1., z], b, 10, o.size, 1.8, o.seed);
    if b < 0.4 {
        s.clod([x, y + 2., z], 4. + b * 5., o.seed, 0.2 + b, HAZE)
    }
}
/// The dead lie in their own blood. It runs up out of the ground into the star over the warlock's hands.
pub fn attend(s: &mut Storm, m: &Attendant, k: f32, lag: f32) {
    let back = (lag / DT).clamp(0., 1.);
    let way = |a: f32, b: f32| (a + (b - a) * back) / k;
    let (x, z) = (way(m.p.0, m.prev.0), way(m.p.1, m.prev.1));
    if m.fell >= 0. {
        return s.spill(x, z, 2.6, 7, 0.02 + sat((m.fell - lag) / 3.4) * 0.9);
    }
    let t = m.t - lag;
    let grown = sat((t - 0.22) / 0.6);
    if m.who != WARLOCK || m.act != Task::Feat || t >= 1. || grown <= 0. {
        return;
    }
    let y = s.floor(x, z);
    gathered(s, [x, y + star::HIGH, z], grown, s.time, 5);
    for i in 0..6 {
        let (dx, dz) = turned(i as f32 / 6. * TAU + s.time * 1.6, 4.);
        let foot = [x + dx, s.floor(x + dx, z + dz), z + dz];
        s.strand(foot, [x, y + star::HIGH - 0.8, z], 0.8 * grown, i, 0.6)
    }
}
