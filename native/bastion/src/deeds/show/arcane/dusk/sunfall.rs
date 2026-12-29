//! The black sun hits the ground and drives waves through the turf.
use super::*;
use crate::deeds::show::forms::{Glow, Life, Spray, Stamp};

/// A thinner light than the sun's own, for a front that runs far.
const EDGE: Hue = [0.75, 0.42, 0.14];
/// Which way the cracks run, none along a lane.
const RENTS: [f32; 10] = [-1.05, -0.62, 0.55, 1.02, PI - 0.95, PI - 0.5, PI + 0.58, PI + 1.1, 0., PI];
pub fn sunfall(s: &mut Storm, n: &Mark, a: f32) {
    if a > 5.5 {
        return;
    }
    jar(s, n.p, a, 0.5);
    // The first instant is one hard white line of light round it, then fire from the ground.
    s.glow(add(n.p, [0., 1.4, 0.]), 9., SUN, 1.2 * flash(a, 0.2));
    s.glow(add(n.p, [0., 1.2, 0.]), 4., WHITE, 1.2 * flash(a, 0.12));
    s.ring(n.p, sun::R * 1.05, EDGE, n.seed, a / 0.5);
    brink(s, n, a);
    standing(s, n, a);
    ash(s, n, a);
    waves(s, n, a);
    if a < 0.1 {
        s.scorch([n.p[0], n.p[2]], 4.3, [0., 1., 1.], 1.)
    }
    // What was hanging comes down round it, and the ground goes up.
    for (k, [d1, d2, d3]) in particles(if a > 3. { 0 } else { 40 }, n.seed, [401, 402, 403]) {
        let (vh, vy) = (5. + 13. * d2, 7. + 13. * d3);
        let t = a.min(2. * vy / 21.);
        let q = round(n.p, d1 * TAU, 1.5 + vh * t * (1. - 0.12 * t), 0.);
        let w = (0.3 + 0.8 * d3 * d1) * (1. - eased(a, 2.2, 3.));
        let p = [q[0], s.floor(q[0], q[2]) + (vy * t - 10.5 * t * t).max(0.05), q[2]];
        let heat = (1.3 - a * 0.7).max(0.) * d2;
        s.from(n.p[0] + k as f32 * 0.07, n.p[2], k);
        s.rubble(Relic::Rock, p, [w, w * 0.7, w * 0.9], [d1 * 9. + t * 4., t * (4. + 5. * d2), d3 * 5.], heat)
    }
    starburst(s, add(n.p, [0., 1., 0.]), Spray(44, 24., 0.7, n.seed), SUN, Life(a, 1.4), 9.);
    dust_wave(s, n.p, sun::R * 1.25, 26, a - 0.04, n.seed, 1.6);
    for (k, turn) in RENTS.into_iter().enumerate() {
        let k = k as i32;
        rent(s, n, a, n.yaw + turn, sun::R * (0.42 + 0.2 * dice(k + n.seed, 381)), k)
    }
}
/// One jagged crack from the middle outwards.
fn rent(s: &mut Storm, n: &Mark, a: f32, turn: f32, long: f32, k: i32) {
    let reach = long * eased(a, 0., 0.3);
    let hot = (1. - eased(a, 0.9, 2.6)) * (0.75 + 0.25 * (a * 7. + k as f32).sin());
    let mut was = [n.p[0] + turn.sin() * 1.4, n.p[2] + turn.cos() * 1.4];
    for i in 1..=4 {
        let far = long * i as f32 / 4.;
        if far - long / 4. > reach {
            return;
        }
        let off = (dice(k * 7 + i + n.seed, 391) - 0.5) * 1.5;
        let p = ahead(s, n.p, turn, far.min(reach), off, 0.);
        s.crack(was, [p[0], p[2]], 1.3 - i as f32 * 0.2, COAL, hot, n.seed + k * 5 + i);
        was = [p[0], p[2]]
    }
}
/// Slabs of the ground stand up round the hole, tipped away from it, and sink back at the end.
fn brink(s: &mut Storm, n: &Mark, a: f32) {
    let up = eased(a, 0.02, 0.16) * (1. - eased(a, 4.4, 5.4));
    if up <= 0. {
        return;
    }
    for (k, [d1, d2]) in particles(30, n.seed, [375, 376]) {
        let turn = k as f32 / 30. * TAU + d1 * 0.12;
        let q = round(n.p, turn, 4.6 + (k % 3) as f32 * 0.75 + d2 * 0.5, 0.);
        let w = 1.1 + 0.9 * d2;
        let p = [q[0], s.floor(q[0], q[2]) - 0.4 + (0.55 + 0.3 * d1) * up, q[2]];
        let heat = 1.1 * (1. - eased(a, 0.6, 3.4));
        s.from(n.p[0] + k as f32 * 0.07, n.p[2], k);
        s.rubble(Relic::Rock, p, [w * 0.55, w * 1.3 * up, w * 0.9], [-turn, 0., -0.55 - 0.3 * d1], heat)
    }
}
/// The ring of leaves is blown out over the field, alight, and comes down slowly.
fn ash(s: &mut Storm, n: &Mark, a: f32) {
    if a > 2.8 {
        return;
    }
    for (k, [d1, d2, d3]) in particles(48, n.seed, [1211, 1212, 1213]) {
        let f = k as f32;
        let out = 3. + (1. - (-2.6 * a).exp()) * (5. + 13. * d2) + (a * 3. + f).sin() * 0.4;
        let q = round(n.p, d1 * TAU, out, 0.);
        let y = 1. + (1. - (-4. * a).exp()) * (3. + 8. * d3) - 2.1 * a * (0.6 + 0.6 * d2);
        let spin = a * (2. + 4. * d2) + f;
        let size = 1.1 * eased(a, 0., 0.06) * (1. - eased(a, 1.7 + 0.5 * d1, 2.3 + 0.5 * d1));
        let p = [q[0], s.floor(q[0], q[2]) + y.max(0.1), q[2]];
        s.page(p, [spin, spin * 0.8, d3 * 3.], [size; 3], 0.3 + 2. * flash(a, 1.1))
    }
}
/// Of each wave: when it rises, from where to where it runs, how high it stands and how far its crest is thrown.
const WAVES: [[f32; 5]; 3] = [[0., 3., 7.5, 9.5, 3.6], [0.17, 6., 11.5, 7.2, 4.4], [0.36, 9.5, 15.2, 4.8, 3.6]];
/// Three broad waves of eclipse fire, each pushing the last one outwards and curling over, the turf thrown up at their
/// feet, and the heavy drops that come off their crests.
fn waves(s: &mut Storm, n: &Mark, a: f32) {
    if a > 3.2 {
        return;
    }
    let life = [0.18, 0.26, 0.62];
    for (k, [at, from, to, high, out]) in WAVES.into_iter().enumerate() {
        let (b, k) = (a - at, k as i32);
        if b <= 0. {
            continue;
        }
        let r = from + (to - from) * (1. - (-3.2 * b).exp());
        s.breaker(Piece::Fire, wave(n.p, 0., [r; 2], [high, out], b, life, n.seed + k * 3), 0.);
        // A lower one just inside gives the wave a back.
        let back = wave(n.p, 0., [r * 0.84; 2], [high * 0.6, out * 0.7], b - 0.06, life, n.seed + k * 3 + 1);
        s.breaker(Piece::Fire, back, 0.);
        turf(s, n, b, k, r, to)
    }
    s.drops(n.p[0], n.p[2], a, 40, 12., n.seed);
    for i in 0..7 {
        let q = round(n.p, i as f32 / 7. * TAU, 7.5, 0.);
        s.drops(q[0], q[2], a - 0.14, 15, 7., n.seed + i)
    }
    // The hole goes on burning low, a ring of embers round it like the last of an eclipse.
    let on = eased(a, 0.5, 0.9) * (1. - eased(a, 2.4, 3.2));
    for i in 0..if on > 0. { 40 } else { 0 } {
        let f = i as f32;
        let q = round(n.p, f / 40. * TAU + a * 0.25, sun::R * 0.27 + 0.35 * (f * 2.3).sin(), 0.);
        let y = s.floor(q[0], q[2]) + 0.25 + 0.5 * (a * 0.7 + dice(i, 1311)).fract();
        s.glint([q[0], y, q[2]], 0.7, SUN, 1.1 * on * (0.6 + 0.4 * (a * 5. + f * 1.9).sin()))
    }
}
/// Turf breaks at the foot of a wave and is laid over by it; none in a lane.
fn turf(s: &mut Storm, n: &Mark, b: f32, k: i32, r: f32, reach: f32) {
    let many = 16 + k * 9;
    for i in 0..many {
        let j = n.seed + k * 61 + i;
        let (w, f) = ((i as f32 + 0.6 * dice(j, 1301)) / many as f32 * TAU).sin_cos();
        let far = reach * (0.8 + 0.24 * dice(j, 1302));
        if in_light(w * far, 1.1) {
            continue;
        }
        let p = n.ahead(s, f * far, w * far, 0.);
        let outward = (p[2] - n.p[2]).atan2(p[0] - n.p[0]);
        let turn = outward + 0.7 * (dice(j, 1303) - 0.5);
        s.crust(Stamp([p[0], p[2]], 1.3 + 1.5 * dice(j, 1304), turn), Life(b - 0.05, 0.16), j);
        if i % 3 == 0 && b <= 0.9 {
            let q = round(n.p, outward, r + 1.2, 0.);
            let u = 0.12 + 0.88 * (b / 0.9);
            s.puff([q[0], s.floor(q[0], q[2]) + 0.6 + b, q[2]], 2.4 + 2. * b, j, u, [0.2, 0.15, 0.13])
        }
    }
}
/// Its cards are driven into the ground outside the lanes. Each gathers light and lets go of it.
fn standing(s: &mut Storm, n: &Mark, a: f32) {
    if a > 3.4 {
        return;
    }
    for (k, c) in wreck().into_iter().enumerate() {
        let u = way(a, 0.02, 0.2);
        let gone = way(a, c.at, c.at + 0.4);
        if gone >= 1. {
            continue;
        }
        let spot = n.ahead(s, c.ahead, c.right, 1.9);
        let mut p = part(add(n.p, [0., 2.5, 0.]), spot, u);
        p[1] += (PI * u).sin() * 3. + 0.5 * eased(a, c.at - 0.25, c.at);
        let inward = (n.p[0] - spot[0]).atan2(n.p[2] - spot[2]);
        let heat = 0.5 + 2. * flash(a, 0.6) + 2.2 * eased(a, c.at - 0.6, c.at);
        let tip = -0.25 * (1. - eased(a, 0.6, c.at));
        let turned = [inward + (1. - u) * 9., tip, 0.3 * (dice(k as i32, 1142) - 0.5)];
        s.deal(p, turned, 5.2, [c.art as f32, heat, gone, k as f32])
    }
}
/// Seconds a card's power is on its way.
const FLIGHT: f32 = 0.1;
/// A card's power runs from `path` to where it strikes. `size`: the picture it had.
pub fn cardshot(s: &mut Storm, n: &Mark, a: f32) {
    if a > 1.5 {
        return;
    }
    let (from, to) = (n.at(0), add(n.p, [0., 1.3, 0.]));
    let head = part(from, to, way(a, 0., FLIGHT));
    let b = a - FLIGHT;
    let tint = [WHITE, FIRE, THUNDER][n.size as usize];
    starburst(s, from, Spray(12, 8., 0.5, n.seed + 3), tint, Life(a, 0.5), 4.);
    match n.size as usize {
        0 => {
            if a < FLIGHT {
                s.piece_of(Piece::Cut, head, [n.yaw, 0., 0.5], [4.4; 3], [SILVER, 1., n.seed as f32, a])
            } else if b <= 0.45 {
                // It opens crosswise where it strikes.
                for tip in [-1, 1] {
                    let on = eased(b, 0., 0.04) * (1. - eased(b, 0.14, 0.4));
                    let own = [SILVER, on, (n.seed + tip) as f32, b];
                    let size = [6. * n.path[3]; 3];
                    s.piece_of(Piece::Cut, add(n.p, [0., 1.7, 0.]), [n.yaw, 0., tip as f32 * 0.75], size, own)
                }
            }
        }
        1 => {
            streamer(s, |u| part(from, head, u), 10, 1.1, FIRE, 1. - way(a, 0.1, 0.32), false);
            if (0. ..=1.1).contains(&b) {
                let r = 1. + 1.9 * eased(b, 0., 0.5);
                let life = [0.12, 0.16, 0.5];
                s.breaker(Piece::Fire, wave(n.p, 0., [r; 2], [3.6, 1.9], b, life, n.seed), 0.);
                s.breaker(Piece::Fire, wave(n.p, 0., [0.7; 2], [5.4, 1.], b - 0.04, life, n.seed + 2), 0.)
            }
        }
        _ if a < 0.36 => {
            let on = 1. - a / 0.36;
            s.arc(from, add(n.p, [0., 0.4, 0.]), n.seed, 2.6, Glow(VIOLET_BOLT, on), 1.);
            s.arc(add(n.p, [1., 13., 0.]), n.p, n.seed + 9, 2., Glow(VIOLET_BOLT, on), 1.)
        }
        _ => {}
    }
    if b < 0. {
        return;
    }
    jar(s, n.p, b, 0.16);
    s.glow(to, 4., tint, 0.8 * flash(b, 0.2));
    starburst(s, to, Spray(24, 14., 0.55, n.seed), tint, Life(b, 0.6), 9.);
    rubble(s, n.p, Spray(9, 8., 0.4, n.seed), b, 0.2);
    rends(s, n.p, n.seed, 5, 3.4, if n.size == 1. { COAL } else { GLOOM }, Life(b, 1.2));
    dust_wave(s, n.p, 3.6, 7, b, n.seed, 0.7)
}
