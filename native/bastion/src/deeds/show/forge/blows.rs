//! Fists that break the ground, claws, the late boom, and current at work.
use super::*;
use crate::deeds::show::forms::{Glow, Spray, Stamp};

pub fn muzzle(s: &mut Storm, n: &Mark, a: f32) {
    let k = n.size;
    let lift = n.path.first().copied().unwrap_or(0.);
    let (sx, cz) = n.way();
    let d = [sx * lift.cos(), lift.sin(), cz * lift.cos()];
    if a < 0.13 {
        let u = a / 0.13;
        s.jet(n.p, d, [k * (1.9 + u * 1.6), k * 1.25], CINDER, n.seed, u * u);
        // Side blasts out of the brake.
        for side in [-1., 1.] {
            let w = [d[0] * 0.35 - side * d[2], d[1] + 0.15, d[2] * 0.35 + side * d[0]];
            s.jet(n.p, w, [k * 1.2, k * 0.7], CINDER, n.seed + 3, u)
        }
        s.glow(n.p, k * 2.6, AMBER, 1.1 * (1. - u))
    }
    for i in 0..4 {
        let out = k * (0.5 + 2.3 * out3(a * 4.) * (0.4 + 0.6 * dice(n.seed + i, 1)));
        let p = add(add(n.p, mul(d, out)), [0., a * 0.7, 0.]);
        s.puff(p, k * (0.7 + a * 1.9), n.seed + i, 0.12 + a * 1.1, GREY)
    }
}
pub fn spark(s: &mut Storm, n: &Mark, a: f32) {
    s.glow(n.p, n.size * 2.4, AMBER, 1.6 * fade(a, 0.12));
    for i in 0..10 {
        let turn = n.yaw + (dice(n.seed + i, 18) - 0.5) * 2.;
        let v = 4. + 9. * dice(n.seed + i, 19);
        let y = (1. + 5. * dice(n.seed + i, 20)) * a - 9. * a * a;
        s.spark(add(n.p, [turn.sin() * v * a, y, turn.cos() * v * a]), 0.13, 4. * fade(a, 0.5), 0.8, 1.5)
    }
}
/// The scorpion's round in flight: a lump of light with its fire behind it.
pub fn round(s: &mut Storm, q: &crate::deeds::sky::Shot, lag: f32) {
    let speed = less(q.to, q.from);
    let p = less(q.p, mul(q.v, dot(speed, speed).sqrt() / q.life * lag));
    let p = [p[0], p[1] + s.floor(p[0], p[2]), p[2]];
    s.glow(p, 1.7, BLUE, 1.5);
    s.jet(p, mul(q.v, -1.), [3.2, 0.9], BLUE, q.seed, 0.1);
    s.crawl(p, 0.35, q.seed, 5, 0.9, PALE)
}
pub fn forked(s: &mut Storm, n: &Mark, a: f32) {
    let (from, to) = n.ends();
    let main = n.size >= 1.;
    // It feels its way down, strikes, then flickers on in the same channel.
    let reach = (a / 0.045).min(1.);
    let life = if main { 0.42 } else { 0.26 };
    let on = fade(a, life) * if a > 0.13 && a < 0.17 { 0.25 } else { 1. };
    s.arc(from, to, n.seed, if main { 1.5 } else { 0.65 }, Glow(if main { PALE } else { VOLT }, on), reach);
    if !main {
        return;
    }
    if a < 0.1 {
        s.scorch([to[0], to[2]], 3., [1., 1., 0.12], 1.)
    }
    s.glow(add(to, [0., 0.4, 0.]), 6., BLUE, 1.7 * fade(a, 0.2));
    s.glow(from, 3.6, BLUE, 1.6 * fade(a, 0.3));
    s.ring(to, 0.6 + 4.2 * out3(a * 9.), BLUE, n.seed, a / 0.34);
    crawlers(s, to, a, n.seed, 3.4);
    Debris { rocks: 9, size: 0.4, speed: 5., heat: 0.8 }.scatter(s, [to[0], to[2]], a, n.seed, (22, 9.));
    for i in 0..4 {
        s.dust(add(to, [0., 0.5 + i as f32 * 0.25, 0.]), 1.4 + a * 2.4, n.seed + i, 0.1 + a * 0.9)
    }
}
/// Current running out over the ground from a strike.
fn crawlers(s: &mut Storm, at: P3, a: f32, seed: i32, r: f32) {
    if a > 0.5 {
        return;
    }
    for i in 0..7 {
        let turn = i as f32 * 0.9 + dice(seed + i, 11);
        let far = r * (0.6 + 0.5 * dice(seed + i, 12)) * (a * 9.).min(1.);
        let (x, z) = (at[0] + turn.cos() * far, at[2] + turn.sin() * far);
        let to = [x, s.floor(x, z) + 0.12, z];
        s.arc(add(at, [0., 0.12, 0.]), to, seed + i * 7, 0.45, Glow(VOLT, fade(a, 0.5)), 1.)
    }
}
/// The bolt leaps from body to body. Each link stays lit while the next is struck.
pub fn chain(s: &mut Storm, n: &Mark, a: f32) {
    for k in 0..(n.path.len() / 3).saturating_sub(1) {
        let b = a - k as f32 * 0.075;
        if b <= 0. || b > 0.4 {
            continue;
        }
        let to = n.at(k * 3 + 3);
        let j = n.seed + k as i32 * 3;
        s.arc(n.at(k * 3), to, j, 1. - k as f32 * 0.105, Glow(VOLT, fade(b, 0.4)), (b / 0.05).min(1.));
        s.crawl(to, 0.75, j, 6, fade(b, 0.4), VOLT);
        s.glow(to, 2.6, BLUE, 1.3 * fade(b, 0.18));
        if b < 0.05 {
            s.scorch([to[0], to[2]], 1.1, [0.8, 1., 0.], 1.)
        }
    }
}
pub fn nova(s: &mut Storm, n: &Mark, a: f32) {
    let r = n.size;
    if a < 0.06 {
        s.scorch([n.p[0], n.p[2]], r * 0.8, [1., 1., 0.5], 1.)
    }
    s.glow(add(n.p, [0., 0.6, 0.]), r * 3., BLUE, 1.8 * fade(a, 0.2));
    s.ring(n.p, r * (0.3 + 1.1 * out3(a * 9.)), BLUE, n.seed, a / 0.36);
    crawlers(s, n.p, a, n.seed, r * 1.1);
    if a < 0.35 {
        for i in 0..5 {
            let turn = i as f32 * 1.26 + n.seed as f32;
            let d = [turn.cos() * 0.5, 0.9, turn.sin() * 0.5];
            s.jet(n.p, d, [r * (0.6 + 0.6 * dice(n.seed + i, 6)), r * 0.85], BLUE, n.seed + i, a / 0.35)
        }
    }
    Debris { rocks: 8, size: 0.45, speed: 6., heat: 0.7 }.scatter(s, [n.p[0], n.p[2]], a, n.seed, (16, 8.))
}
pub fn fist(s: &mut Storm, n: &Mark, a: f32) {
    let (dx, dz) = n.way();
    s.glow(n.p, 3.4, BLUE, 1.9 * fade(a, 0.14));
    if a < 0.2 {
        for i in 0..5 {
            let turn = n.yaw + (i - 2) as f32 * 0.42;
            let long = 2.6 - (i - 2i32).abs() as f32 * 0.5;
            s.jet(n.p, [turn.sin(), 0.12 * (i % 2) as f32, turn.cos()], [long, 1.], BLUE, n.seed + i, a / 0.2)
        }
    }
    for i in 0..8 {
        let j = n.seed + i;
        let turn = n.yaw + (dice(j, 1) - 0.5) * 1.5;
        let far = 0.5 + 3.4 * out3(a * 6.) * (0.4 + 0.6 * dice(j, 2));
        s.dust(add(n.p, [turn.sin() * far, a - 0.5, turn.cos() * far]), 0.8 + a * 2.4, j, 0.12 + a * 0.95)
    }
    let foot = [n.p[0] + dx, s.floor(n.p[0], n.p[2]), n.p[2] + dz];
    s.ring(foot, 0.6 + 2.6 * out3(a * 9.), BLUE, n.seed, a / 0.3);
    s.throw_sparks(n.p[0], n.p[2], a, 14, 7., n.seed)
}
/// Path: how many waves, and whether they are the emperor's.
pub fn quake(s: &mut Storm, n: &Mark, a: f32) {
    let waves = n.path[0] as i32;
    let great = n.path.len() > 1;
    let gap = if great { 0.2 } else { 0.1 };
    let heavy = if n.size > 6. { 1.35 } else { 0.85 };
    s.glow(add(n.p, [0., 0.6, 0.]), n.size * 0.9, BLUE, 1.7 * fade(a, 0.2));
    for k in 0..waves {
        let b = a - k as f32 * gap;
        if b <= 0. {
            continue;
        }
        let r = n.size * (k as f32 + 0.9) / waves as f32;
        wave(s, n, b, k, r, heavy);
        s.ring(n.p, r * (0.75 + 0.5 * out3(b * 8.)), if k % 2 == 1 { AMBER } else { BLUE }, n.seed + k, b / 0.4)
    }
    // Current running out through the broken ground.
    for i in 0..9 {
        if a > 0.7 {
            break;
        }
        let turn = i as f32 * 0.698 + dice(n.seed, 6);
        let to = n.round(s, turn, n.size * (0.7 + 0.4 * dice(n.seed + i, 5)) * (a * 6.).min(1.), 0.15);
        s.arc(add(n.p, [0., 0.2, 0.]), to, n.seed + i * 9, 0.6, Glow(VOLT, fade(a, 0.7)), 1.)
    }
    let many = if great { 26 } else { 13 };
    s.throw_rock([n.p[0], n.p[2]], a, Spray(many, 5. + n.size * 0.6, 0.45 * heavy, n.seed), 0.5)
}
fn wave(s: &mut Storm, n: &Mark, b: f32, k: i32, r: f32, heavy: f32) {
    let many = (r * 2.6 + 4.).round() as i32;
    for i in 0..many {
        let j = n.seed + i * 3 + k * 71;
        let turn = (i as f32 + dice(j, 1) * 0.6) / many as f32 * std::f32::consts::TAU;
        let far = r * (0.88 + 0.24 * dice(j, 2));
        let p = n.round(s, turn, far, 0.);
        let big = heavy * (0.75 + 0.7 * dice(j, 4));
        s.plate(Stamp([p[0], p[2]], big, turn), b - dice(j, 3) * 0.05, j, if k > 0 { 0.25 } else { 0.7 });
        if i % 2 == 0 {
            let q = n.round(s, turn, far + 2.4 * out3(b * 3.), 0.6 + b * 1.1);
            s.puff(q, 1.5 * heavy + b * 2.2, j, 0.1 + b * 0.8, if i % 4 == 0 { GREY } else { DUST })
        }
    }
}
/// Three parallel wounds in the air, torn from one side to the other.
pub fn rend(s: &mut Storm, n: &Mark, a: f32) {
    let k = n.size;
    let (sn, cs) = n.way();
    let side = if n.seed % 2 == 1 { 1. } else { -1. };
    let grown = (a / 0.07).min(1.);
    for i in -1..=1 {
        let f = i as f32;
        let (lo, hi) = (-1.1 * k * side, 1.1 * k * side);
        let at = |u: f32, up: f32| add(n.p, [-cs * u + sn * f * 0.4 * k, up + f * 0.36 * k, sn * u + cs * f * 0.4 * k]);
        let to = at(lo + (hi - lo) * grown, 0.7 * k - 1.3 * k * grown);
        s.arc(at(lo, 0.7 * k), to, n.seed + i * 13, 1.05, Glow(PALE, fade(a, 0.32)), 1.)
    }
    s.glow(n.p, 2.6 * k, BLUE, 1.5 * fade(a, 0.16));
    if a < 0.4 {
        s.crawl(n.p, 0.9 * k, n.seed, 6, fade(a, 0.4), VOLT)
    }
    s.throw_sparks(n.p[0], n.p[2], a, 12, 6., n.seed)
}
/// The boom that comes after: a dull line first, then the lane bursts open from its near end. Path: how late.
pub fn gale(s: &mut Storm, n: &Mark, a: f32) {
    let late = n.path[0];
    let (dx, dz) = n.way();
    let from = add(n.p, [0., 1., 0.]);
    let to = add(from, [dx * n.size, 0., dz * n.size]);
    if a < late + 0.05 {
        s.beam(from, to, 0.5, BLUE, n.seed as f32, 0.45)
    }
    for (k, u) in midpoints(14) {
        let b = a - late - u * 0.28;
        if b > 0. && b <= 1.6 {
            stretch(s, n, b, k, n.p[0] + dx * u * n.size, n.p[2] + dz * u * n.size)
        }
    }
    let b = a - late;
    if b > 0. && b < 0.3 {
        s.beam(from, to, 3.4, BLUE, n.seed as f32 + 2., b / 0.3)
    }
}
fn stretch(s: &mut Storm, n: &Mark, b: f32, k: i32, x: f32, z: f32) {
    let (dx, dz) = n.way();
    let g = s.floor(x, z);
    let far = 0.8 + 3.2 * out3(b * 6.);
    for side in [-1, 1] {
        let j = n.seed + k * 5 + side;
        let (ox, oz) = (dz * side as f32, -dx * side as f32);
        // The wall of dust: a low row and a high one, rolling outwards.
        for row in 0..2 {
            let r = far * (0.75 + 0.5 * dice(j, 30 + row));
            let up = 0.6 + row as f32 * 1.1 + b * (1.2 + dice(j, 32));
            let size = 1.5 * (1.3 - row as f32 * 0.3) + b * 2.6;
            s.dust([x + ox * r, g + up, z + oz * r], size, j * 2 + row, 0.05 + b * 0.62)
        }
        let slip = (dice(j, 33) - 0.5) * 1.8;
        let off = 0.9 + 0.7 * dice(j, 34);
        if dice(j, 35) > 0.3 {
            let (px, pz) = (x + ox * off + dx * slip, z + oz * off + dz * slip);
            s.plate(Stamp([px, pz], 0.85 * (0.5 + dice(j, 36)), oz.atan2(ox) + slip * 0.4), b, j, 0.3)
        }
        if b >= 0.24 || dice(j, 37) < 0.45 {
            continue;
        }
        let lean = 0.35 + 0.8 * dice(j, 38);
        let d = [ox * lean + dx * 0.4, 0.7, oz * lean + dz * 0.4];
        s.jet([x + ox * 0.4, g, z + oz * 0.4], d, [3.6 * (0.5 + dice(j, 39)), 1.5], BLUE, j, b / 0.24)
    }
}
/// Ground pushed up on both sides of a furrow.
pub fn banks(s: &mut Storm, n: &Mark, b: f32, k: i32, p: P3, dx: f32, dz: f32) {
    for side in [-1, 1] {
        let j = n.seed + k * 2 + side;
        if dice(j, 7) < 0.3 {
            continue;
        }
        let w = side as f32;
        let off = w * (1.5 + 0.5 * dice(j, 8) + b.min(0.2) * 3.);
        let up = (b / 0.08).min(1.);
        let sink = (b - 1.9).max(0.) * 1.1;
        let big = 0.5 + 1.3 * dice(j, 9).powi(2);
        let slip = (dice(j, 13) - 0.5) * 1.6;
        let tip = -w * (0.5 + 0.6 * (-b * 1.5).exp() + 0.25 * dice(j, 10));
        let q = [p[0] + dz * off + dx * slip, p[1] + 0.3 * up - sink, p[2] - dx * off + dz * slip];
        s.from(q[0], q[2], j);
        s.rubble(Relic::Crust, q, [big * 0.8, 0.7, big * up], [n.yaw + slip * 0.5, 0., tip], (-b * 0.9).exp())
    }
}
