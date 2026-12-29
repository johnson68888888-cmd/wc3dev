//! The siege tower launches a burning bone that breaks on impact.
use super::*;
use crate::deeds::show::forms::Glow;

/// The burning giant's bone. The client draws the stone itself.
pub(super) fn siege(s: &mut Spot) {
    let l = s.h.shot;
    let p = l.age / l.fly;
    if (0. ..1.).contains(&p) {
        trail(s, &l, p)
    }
    let t = l.age - l.fly;
    if !(0. ..=1.45).contains(&t) {
        return;
    }
    s.scar(2, t);
    let f = (-t * 14.).exp();
    let c = [l.hit[0], s.air.floor(l.hit[0], l.hit[2]), l.hit[2]];
    s.flare(l.hit, FIRE, f * 9.);
    s.shine(l.hit, FIRE, 1.68 * f, 2.16);
    let n = s.few(60, 23);
    s.burst(l.hit, n, t, [3.4, 1.39, 0.16], 5.75, 7.2);
    scatter(s, c, t);
    cinders(s, c, t);
    for i in 0..s.few(21, 10) {
        let v = (t - dice(i, 40) * 0.086) / (1.24 - 0.47 * dice(i, 41));
        if !(0. ..1.).contains(&v) {
            continue;
        }
        let (sn, cs) = (i as f32 * 2.4).sin_cos();
        let r = 0.13 + (1. - (1. - v).powi(3)) * (1.15 + dice(i, 43) * 1.42);
        let (x, z) = (c[0] + r * sn, c[2] + r * cs);
        let h = if i % 4 == 0 { 1.88 } else { 1. } * (0.43 + 0.96 * dice(i, 44)) * (0.45 + (PI * v).sin());
        let foot = [x, s.air.floor(x, z) - 0.04, z];
        s.air.stand(
            Of::Dust,
            foot,
            [1.15 + v * 2.1, h * 0.78],
            0.26,
            Light { seed: i as f32, u: v, tint: [0.53, 0.35, 0.2] },
        )
    }
}
fn trail(s: &mut Spot, l: &Shot, p: f32) {
    for i in 0..s.few(12, 5) {
        let k = i as f32;
        let u = p - k * 0.021;
        if u <= 0. {
            break;
        }
        let w = 0.46 + k * 0.047;
        s.air.face(Of::Mist, travel(l, u, 1.18), [w, w], Light { seed: k, u: k * 0.078, tint: [0.28, 0.196, 0.125] })
    }
    let at = travel(l, p, 1.18);
    let power = ramp(0., 0.067, p);
    s.shine(at, FIRE, 0.39 * power, 1.58);
    s.flare(at, FIRE, 1.46 * power);
    let mut back = less(l.from, l.hit);
    back[1] -= 4.72 * (1. - 2. * p);
    let back = unit(back);
    for i in 0..s.few(9, 4) {
        let (sn, cs) = (i as f32 * 2.4).sin_cos();
        let r = 0.11 + 0.147 * dice(i, 31);
        let q = add(add(at, mul(back, 0.08)), [r * cs, r * sn, 0.16 * sn]);
        let high = power * (0.65 + 1.01 * dice(i, 32));
        s.along(
            Of::Flame,
            q,
            [0.32 + 0.29 * dice(i, 42), high],
            back,
            i as f32,
            Glow([1.; 3], 0.57 + 0.26 * dice(i, 41)),
        )
    }
    for i in 0..s.few(37, 13) {
        let f = wrap(i as f32 * 0.618 + s.h.now * 2.43);
        if p < 0.32 * f {
            continue;
        }
        let (sn, cs) = (i as f32 * 2.4).sin_cos();
        let r = 0.14 + f * dice(i, 9) * 0.48;
        let q = add(travel(l, p - f * 0.32, 1.18), [r * cs, r * sn + f * 0.15, 0.]);
        let c = [2.7 * (1. - f), 0.68 * (1. - f), 0.03];
        s.along(Of::Spark, q, [0.036, 0.175 * (1. - f)], back, 0., Glow(c, 0.))
    }
}
/// Broken bone and stone leave the crater, roll and sink.
fn scatter(s: &mut Spot, c: P3, t: f32) {
    for i in 0..s.few(30, 15) {
        let angle = TAU * dice(i, 11);
        let rad = (0.57 + dice(i, 13) * 2.15) * 1.35;
        let (h, g) = (0.37, 10.2);
        let vy = 1.3 + 4.9 * dice(i, 12);
        let flight = (vy + (vy * vy + 4. * g * h).sqrt()) / (2. * g);
        let v = t.min(flight);
        let (x, z) = (c[0] + angle.sin() * v * rad, c[2] + angle.cos() * v * rad);
        let size = 0.078 + 0.27 * dice(i, 17).powi(3);
        let k = size * (1. - ramp(flight + 0.05, flight + 0.35, t));
        if k <= 0. {
            continue;
        }
        let y = s.air.floor(x, z) + (h + vy * v - g * v * v).max(0.) + size * 0.076;
        let [a, b, d] = super::super::super::storm::spun(
            [k, k * 0.63, k * 0.73],
            v * 8. + 13. * dice(i, 15),
            v * 12. + angle,
            v * 14.,
        );
        s.air.push(Of::Stone, super::super::super::ink::place([x, y, z], a, b, d, [0.; 4]))
    }
}
fn cinders(s: &mut Spot, c: P3, age: f32) {
    let fade = 1. - ramp(0.37, 1.38, age);
    for i in 0..s.few(16, 7) {
        let t = age - dice(i, 7) * 0.105;
        let size = (0.41 + dice(i, 8) * 1.48) * (-t * 2.16).exp() * fade;
        if t <= 0. || size < 0.028 {
            continue;
        }
        let (sn, cs) = (i as f32 * 2.4).sin_cos();
        let r = (0.14 + 1.24 * dice(i, 14)) * ramp(-0.07, 0.26, t);
        let (x, z) = (c[0] + cs * r, c[2] + sn * r);
        let foot = [x, s.air.floor(x, z) - 0.015, z];
        s.air.stand(
            Of::Flame,
            foot,
            [0.57 * size + 0.26, size * 1.18],
            0.34,
            Light { seed: i as f32, u: 0.57 + 0.43 * fade, tint: [1.; 3] },
        )
    }
    s.shine(c, FIRE, 0.43 * fade, 2.6)
}
