//! The machines' skills: the leap, the pulse, the light that mends, the wolf's seals and the opened rift.
use super::*;
use crate::deeds::show::forms::Glow;
const CURE: Hue = [0.25, 1.35, 1.55];
const BALM: Hue = [0.2, 1.1, 1.3];

/// A leap's start: the ground kicked away and the current left hanging where it stood.
pub fn leap(s: &mut Storm, n: &Mark, a: f32) {
    for i in 0..9 {
        let j = n.seed + i;
        let turn = n.yaw + std::f32::consts::PI + (dice(j, 1) - 0.5) * 2.4;
        let far = 0.4 + 3.2 * out3(a * 6.) * dice(j, 2);
        s.dust(add(n.p, [turn.sin() * far, 0.4 + a, turn.cos() * far]), 0.7 + a * 2., j, 0.12 + a)
    }
    if a > 0.34 {
        return;
    }
    s.crawl(add(n.p, [0., 1.3, 0.]), 1.5, n.seed, 10, fade(a, 0.34), PALE);
    let (dx, dz) = n.way();
    for i in 0..3 {
        let (o, up) = ((i - 1) as f32 * 0.6, i as f32 * 0.5);
        let p = add(n.p, [dz * o, 0.7 + up, -dx * o]);
        s.arc(p, add(p, [dx * 4., 0.1, dz * 4.]), n.seed + i * 5, 0.6, Glow(VOLT, fade(a, 0.3)), 1.)
    }
}
pub fn pulse(s: &mut Storm, n: &Mark, a: f32) {
    let r = n.size;
    let grow = out3(a * 5.);
    for k in 0..3 {
        let b = a - k as f32 * 0.06;
        s.ring(add(n.p, [0., k as f32 * 0.5, 0.]), r * (0.2 + 1.05 * out3(b * 5.)), BLUE, n.seed + k, b / 0.5)
    }
    s.glow(add(n.p, [0., 2.2, 0.]), r * 0.8, BLUE, 1.7 * fade(a, 0.25));
    if a > 0.7 {
        return;
    }
    for i in 0..14 {
        let turn = i as f32 * 0.449 + n.seed as f32;
        let from = add(n.p, [turn.cos() * r * grow * 0.55, 0.9, turn.sin() * r * grow * 0.55]);
        let to = n.round(s, turn, r * grow, 0.15);
        s.arc(from, to, n.seed + i * 7, 0.55, Glow(if i % 3 > 0 { VOLT } else { PALE }, fade(a, 0.6)), 1.)
    }
}
/// Light wound round a body from its feet up, seams closing with sparks.
pub fn mend(s: &mut Storm, n: &Mark, a: f32) {
    let life = 1.15;
    if a > life {
        return;
    }
    let on = (a / 0.08).min(1.) * fade(a, life);
    let r = n.size;
    if a < 0.62 {
        let (f, p) = n.ends();
        let u = a / 0.62;
        s.beam(f, p, 0.4, BALM, n.seed as f32, 0.15 + u * 0.8);
        s.glow(f, 1.6, BALM, 1.1 * (1. - u));
        for i in 0..5 {
            let b = a - i as f32 * 0.1;
            if b <= 0. || b > 0.4 {
                continue;
            }
            let t = i as f32 * 2.4 + n.seed as f32;
            let h = (2.5 + i as f32 * 0.4) * b - 7. * b * b;
            s.spark(add(p, [t.cos() * b * 3.5, h, t.sin() * b * 3.5]), 0.12, 5. * (1. - b * 2.4), 0.85, 1.5)
        }
    }
    for k in 0..2 {
        for i in 0..=30 {
            let u = i as f32 / 30.;
            let turn = u * 7.5 + k as f32 * std::f32::consts::PI + a * 5.;
            let h = u * r * 2.1 * (a * 3.5).min(1.);
            let w = 0.11 * (u * std::f32::consts::PI).sin();
            let wide = r * (1.05 - 0.25 * u);
            let p = add(n.p, [turn.cos() * wide, 0.15 + h, turn.sin() * wide]);
            s.point(i == 0, p, [0., w, 0.], CURE, on)
        }
    }
    s.ring(n.p, r * (0.7 + 0.7 * a), BALM, n.seed, a / 0.6);
    for i in 0..12 {
        let turn = i as f32 * 2.4 + n.seed as f32;
        let up = (a * 1.4 + dice(i, 3)).fract() * r * 2.4;
        s.glow(add(n.p, [turn.cos() * r * 0.9, up, turn.sin() * r * 0.9]), 0.32, BALM, on)
    }
}
/// A turning mark over a body until its bolt comes. Path: until when, and whose body.
pub fn seal(s: &mut Storm, n: &Mark, a: f32, stage: &Stage) {
    let until = n.path[0];
    if a > until {
        return;
    }
    let p = stage.place(n.path[1] as u32).map_or(n.p, |q| [q[0], q[1] + s.floor(q[0], q[2]), q[2]]);
    let near = a / until;
    for ring in 0..2 {
        let inner = ring > 0;
        let r = if inner { 0.55 } else { 0.95 } * (1.5 - 0.5 * (a * 6.).min(1.)) * (1. - 0.3 * near);
        for k in 0..=20 {
            let v = k as f32 / 20.;
            let turn = v * 5. + s.time * if inner { -7. } else { 4.5 } * (1. + near);
            let up = 0.9 * if inner { 1. } else { 0.1 } + 0.15 * (turn * 2.).sin();
            let w = 0.07 * (v * std::f32::consts::PI).sin();
            let q = add(p, [turn.cos() * r, up, turn.sin() * r]);
            s.point(k == 0, q, [0., w, 0.], [0.55, 1.05, 2.], 0.55 + 0.45 * near)
        }
    }
    s.crawl(p, 0.6, n.seed, 3, 0.4 + 0.6 * near, VOLT)
}
/// The ground splits away from the scorpion, glows, and gives its pressure back in columns.
pub fn rift(s: &mut Storm, n: &Mark, a: f32) {
    let (dx, dz) = n.way();
    for (k, u) in midpoints(32) {
        let b = a - u * 0.36;
        if b <= 0. {
            continue;
        }
        let weave = (k as f32 * 1.9 + n.seed as f32).sin() * 0.45;
        let (x, z) = (n.p[0] + dx * u * n.size + dz * weave, n.p[2] + dz * u * n.size - dx * weave);
        let p = [x, s.floor(x, z), z];
        blows::banks(s, n, b, k, p, dx, dz);
        if b < 1.9 {
            s.scorch([x, z], 1.2, [1., 1., 0.75], 0.5)
        }
        if b < 0.3 {
            let d = [(dice(k, 3) - 0.5) * 0.8, 0.9, (dice(k, 4) - 0.5) * 0.8];
            s.jet(p, d, [3.4, 1.7], BLUE, n.seed + k, b / 0.3)
        }
        if k % 2 == 1 {
            let ink = if k % 4 > 1 { GREY } else { DUST };
            s.puff(add(p, [0., 0.7 + b * 1.3, 0.]), 1.5 + b * 1.8, n.seed + k, 0.1 + b * 0.55, ink)
        }
    }
    for k in 0..6 {
        column(s, n, a - 0.55 - k as f32 * 0.09, 2. + k as f32 * 4., k)
    }
}
fn column(s: &mut Storm, n: &Mark, b: f32, far: f32, k: i32) {
    if b <= 0. || b > 1.3 {
        return;
    }
    let (dx, dz) = n.way();
    let (x, z) = (n.p[0] + dx * far, n.p[2] + dz * far);
    let p = [x, s.floor(x, z), z];
    let high = (7.5 + 2. * dice(n.seed + k, 6)) * (b * 14.).min(1.) * (1. - 0.5 * b);
    if b < 0.6 {
        for i in 0..4 {
            let d = [(dice(k * 7 + i, 1) - 0.5) * 0.3, 1., (dice(k * 7 + i, 2) - 0.5) * 0.3];
            let f = i as f32;
            let ink = if i == 1 { AMBER } else { BLUE };
            let u = (b / 0.6).powi(2);
            s.jet(add(p, [0., -0.2, 0.]), d, [high * (1. - f * 0.18), 2.5 - f * 0.35], ink, n.seed + k * 5 + i, u)
        }
    }
    s.glow(add(p, [0., 1., 0.]), 5.4, BLUE, 1.4 * fade(b, 0.3));
    s.ring(p, 0.8 + 2.6 * out3(b * 8.), BLUE, n.seed + k, b / 0.35);
    for i in 0..5 {
        let (c, r) = (i as f32 * 1.3, 0.7 + b * 2.);
        let q = add(p, [c.cos() * r, high * 0.3 + b * 2., c.sin() * r]);
        s.dust(q, 1.6 + b * 2.4, n.seed + i + k * 9, 0.15 + b * 0.75)
    }
    s.throw_sparks(x, z, b, 12, 8., n.seed + k)
}
