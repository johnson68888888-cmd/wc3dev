//! Powder and rocket work: tracers, blasts that roll up into soot, the pillar the great missile leaves on.
use super::*;
use crate::deeds::show::forms::Spray;

pub fn tracer(s: &mut Storm, n: &Mark, a: f32) {
    let (from, to) = n.ends();
    let d = less(to, from);
    let d = dot(d, d).sqrt().max(0.01);
    let head = a * 150. / d;
    if head < 1.1 {
        s.beam(part(from, to, head - 3.4 / d), part(from, to, head), 0.15, AMBER, n.seed as f32, 0.15)
    }
    if a < 0.05 {
        let (dx, dz) = n.way();
        s.jet(from, [dx, 0., dz], [1.1 + 0.9 * dice(n.seed, 7), 0.85], CINDER, n.seed, a * 9.);
        s.glow(from, 2.4, AMBER, 0.9)
    }
    casing(s, n, a);
    let b = a - d / 150.;
    if b <= 0. || b > 0.4 {
        return;
    }
    s.throw_sparks(to[0], to[2], b * 1.4, 4, 4., n.seed);
    if n.size == 0. {
        s.dust(add(to, [0., 0.3 + b, 0.]), 0.5 + b * 1.8, n.seed, 0.15 + b * 2.)
    }
}
/// A spent case thrown out of the breech, down and away.
fn casing(s: &mut Storm, n: &Mark, a: f32) {
    let (fx, fz) = n.way();
    let side = 0.7 + (2. + 1.4 * dice(n.seed, 81)) * a;
    let (x, z) = (n.path[0] - fx * 3.1 - fz * side, n.path[2] - fz * 3.1 + fx * side);
    let y = (n.path[1] + (2.4 + dice(n.seed, 82)) * a - 6.5 * a * a).max(s.floor(x, z) + 0.05);
    let (d, c) = (a * 21. + n.seed as f32).sin_cos();
    let big = 1. - ((a - 0.8) / 0.3).max(0.);
    shots::put(s, shots::BRASS, [x, y, z], unit([c, d, 0.2]), [0.24 * big, 0.62 * big], 0.)
}
/// A fireball that rolls up into soot, earth thrown out, a burning pit.
pub fn boom(s: &mut Storm, n: &Mark, a: f32) {
    if n.size > 5. {
        return siege(s, n, a);
    }
    let r = n.size;
    if a > 1.8 {
        return;
    }
    if a < 0.06 {
        s.scorch([n.p[0], n.p[2]], r * 0.55, [0., 0.9, 0.6], 1.)
    }
    s.glow(add(n.p, [0., 0.5, 0.]), r * 2.8, AMBER, 1.1 * fade(a, 0.12));
    s.ring(n.p, r * (0.5 + 1.1 * out3(a * 9.)), CINDER, n.seed, a / 0.3);
    for i in 0..7 {
        let j = n.seed + i;
        let (d, c) = (i as f32 * 0.9 + n.seed as f32).sin_cos();
        let out = r * 0.5 * out3(a * 7.) * (0.4 + 0.8 * dice(j, 3));
        let up = 0.35 + (0.6 + 1.7 * dice(j, 4)) * out3(a * 3.) * r * 0.6;
        s.smoke(add(n.p, [c * out, up, d * out]), r * (0.8 + a * 1.1), j, a / (0.55 + 0.55 * dice(j, 5)))
    }
    if a < 0.34 {
        for i in 0..6 {
            let (d, c) = (i as f32 * 1.05 + n.seed as f32).sin_cos();
            let long = r * (0.8 + 0.9 * dice(n.seed + i, 6));
            s.jet(add(n.p, [0., 0.1, 0.]), [c * 0.8, 0.75, d * 0.8], [long, r * 0.5], CINDER, n.seed + i, a / 0.34)
        }
    }
    s.throw_rock([n.p[0], n.p[2]], a, Spray(if r > 2. { 7 } else { 4 }, 3. + r, 0.3 + r * 0.09, n.seed), 0.7);
    s.throw_sparks(n.p[0], n.p[2], a, 12, 4. + r * 1.6, n.seed)
}
/// The great missile: white heart, a wall of earth, a column of fire under a rolling cap.
fn siege(s: &mut Storm, n: &Mark, a: f32) {
    let r = n.size;
    if a < 0.08 {
        s.scorch([n.p[0], n.p[2]], r * 0.62, [0., 1., 0.62], 1.)
    }
    s.glow(add(n.p, [0., 1.5, 0.]), r * 2.9, AMBER, 1.5 * fade(a, 0.2));
    s.ring(n.p, r * (0.3 + 1.7 * out3(a * 7.)), CINDER, n.seed, a / 0.42);
    s.ring(n.p, r * (0.2 + 2.2 * out3((a - 0.07) * 5.)), BLUE, n.seed + 4, (a - 0.07) / 0.5);
    for i in 0..26 {
        let j = n.seed + i;
        let cap = i > 12;
        let (d, c) = (i as f32 * 2.4 + n.seed as f32).sin_cos();
        let rise = if cap { 7.5 * out3(a * 2.4) } else { (1. + 0.42 * i as f32) * out3(a * 4.) };
        let out = if cap { 1.4 + 2. * out3(a * 1.8) } else { 1.1 } * (0.45 + 0.7 * dice(j, 3));
        let size = if cap { 4.6 } else { 3.2 } * (0.7 + a.min(1.) * 0.8);
        s.smoke(add(n.p, [c * out, 0.7 + rise, d * out]), size, j, a / (1.3 + 1.3 * dice(j, 5)))
    }
    for i in 0..20 {
        let q = n.round(s, i as f32 * 0.3142 + n.seed as f32, r * (0.25 + 1.15 * out3(a * 4.5)), 0.7);
        s.dust(q, 2.2 + a * 2., n.seed + i, 0.08 + a * 0.75)
    }
    if a < 0.5 {
        for i in 0..16 {
            let j = n.seed + i;
            let q = n.round(s, i as f32 * 2.4 + n.seed as f32, r * 0.34 * dice(j, 2), -0.2);
            let high = r * (0.6 + 0.9 * dice(j, 6)) * (a * 12.).min(1.) * (1. - a * 1.5);
            s.flame(q, [high, 3.4], j as f32, 0.75, None)
        }
    }
    for i in 0..16 {
        slab(s, n, a, i)
    }
    Debris { rocks: 26, size: 0.85, speed: 11., heat: 1. }.scatter(s, [n.p[0], n.p[2]], a, n.seed, (46, 15.))
}
/// A plate of the ground broken loose round a crater: thrown up on edge, it falls outward and sinks.
fn slab(s: &mut Storm, n: &Mark, a: f32, i: i32) {
    if a > 2.6 {
        return;
    }
    let j = n.seed + i;
    let turn = i as f32 * std::f32::consts::FRAC_PI_8 + dice(j, 9) * 0.25;
    let up = (a / 0.09).min(1.);
    let y = 0.25 * up - (a - 1.8).max(0.) * 1.2;
    let p = n.round(s, turn, n.size * (0.42 + 0.14 * (i % 3) as f32) + a.min(0.3) * 2., y);
    let big = 0.9 + 0.8 * dice(j, 8);
    let tip = 0.35 + 0.75 * (-a * 1.6).exp() + 0.2 * (i % 2) as f32;
    s.rubble(Relic::Crust, p, [big * up, 0.7, big * 0.8], [-turn, 0., tip], (-a * 1.1).exp())
}
/// The wall that stops a piercing round.
pub fn pock(s: &mut Storm, n: &Mark, a: f32) {
    Debris { rocks: 8, size: 0.4, speed: 6., heat: 0.6 }.scatter(s, [n.p[0], n.p[2]], a, n.seed, (16, 9.));
    for i in 0..4 {
        let f = i as f32;
        s.dust(add(n.p, [0., 0.4 + f * 0.3, 0.]), 1. + a * 3. + f * 0.2, n.seed + i, 0.1 + a)
    }
}
pub fn lift(s: &mut Storm, n: &Mark, a: f32) {
    if a < 0.7 {
        s.scorch([n.p[0], n.p[2]], 2.4, [0., 0.9, 0.6], 0.4)
    }
    for i in 0..24 {
        let b = a - (i % 12) as f32 * 0.05;
        if b <= 0. {
            continue;
        }
        let out = 1. + 6. * out3(b * 1.9) * (0.6 + 0.5 * dice(n.seed + i, 3));
        let q = n.round(s, i as f32 * 2.4 + n.seed as f32, out, 0.7 + b * 0.8);
        s.puff(q, 1.7 + b * 2.4, n.seed + i, 0.1 + b * 0.55, GREY)
    }
}
