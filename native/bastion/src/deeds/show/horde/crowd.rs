//! What the crowd's own leave where they burst, strike or are called up: venom, fire, rubble, splinters, graves.
use super::*;
use crate::deeds::horde::{Scar, Trace};

const UP: P3 = [0., 1., 0.];
const FIRE: Hue = [1., 0.24, 0.035];
pub(super) const GOLD: Hue = [1., 0.5, 0.12];
const SOUL: Hue = [0.2, 1., 0.42];
const FOUL: Hue = [0.115, 0.135, 0.035];
const SOOT: Hue = [0.085, 0.062, 0.052];
const STONE: Hue = [0.17, 0.145, 0.118];

pub fn draw(k: &mut Kit, s: &Scar, age: f32) {
    let p = [s.p.0, k.floor(s.p.0, s.p.1), s.p.1];
    match s.kind {
        Trace::Venom => venom(k, p, age, s.r),
        Trace::FireVenom => {
            venom(k, p, age, s.r);
            if age < 1.3 {
                fire(k, p, age, s.r)
            }
        }
        Trace::Rubble if age < 1.7 => rubble(k, p, age, s.r),
        Trace::Splinters if age < 1.3 => splinters(k, p, age, s.r, s.yaw),
        Trace::Grave if age < 1.3 => grave(k, p, age, s.r),
        _ => {}
    }
}
/// Smoke rolling outward and up.
fn roll(k: &mut Kit, p: P3, age: f32, r: f32, n: i32, c: Hue, life: f32) {
    for i in 0..n {
        let i = i as f32;
        let u = (age - 0.025 * i) / (life * (0.7 + 0.5 * noise(i)));
        let v = sat(u);
        let out = r * (0.2 + 0.8 * noise(i + 3.)) * (1. - (1. - v).powi(3));
        let q = k.around(p, i * 2.399 + p[0], out, 0.35 + 1.1 * v);
        k.puff(q, r * (0.4 + 0.65 * v), i + p[2], u, c)
    }
}
/// The boils give: a crown of bile stands up, folds outward and lies there.
fn venom(k: &mut Kit, p: P3, age: f32, r: f32) {
    k.spill(p, r * 0.62, p[0] * 3. + p[2], [age, 1. - ease((age - 1.5) / 0.6)], BILE, 9);
    for n in 0..k.many(26, 10) {
        let i = n as f32;
        let a = i * 2.399 + p[0];
        let t = age / (0.45 + 0.4 * noise(i));
        if t >= 1. {
            continue;
        }
        let far = r * (0.35 + 0.85 * noise(i + 4.));
        let high = r * (0.35 + 0.75 * noise(i + 8.));
        let q = add(p, [a.sin() * far * t, 1. + high * 4. * t * (1. - t) - t, a.cos() * far * t]);
        let way = unit([a.sin() * far, high * 4. * (1. - 2. * t) - 1., a.cos() * far]);
        let size = (0.05 + 0.13 * noise(i + 2.).powi(2)) * (1. - 0.6 * t);
        k.fling(q, way, size, 1.6 + 2.2 * noise(i), [0.2, 0.26, 0.025]);
        if n % 3 == 0 {
            k.puff(q, 0.35 + 0.5 * t, i, 0.15 + 0.8 * t, FOUL)
        }
    }
    k.spray(add(p, [0., 0.8, 0.]), age / 0.6, UP, r * 1.5, FOUL, Spray::Venom.scatter(5, k.many(44, 18)));
    roll(k, p, age, r, k.many(9, 5), FOUL, 1.7)
}
/// One bright breath, a low crown of flame, soot.
fn fire(k: &mut Kit, p: P3, age: f32, r: f32) {
    if age < 0.12 {
        k.mark(FLAME, add(p, [0., r * 0.45, 0.]), r * 1.5, paint(p[0], age / 0.12, [2.6, 1.05, 0.25]), None)
    }
    for n in 0..k.many(14, 6) {
        let i = n as f32;
        let a = i * 2.399 + p[0];
        let b = (age - 0.015 * (n % 4) as f32) / (0.34 + 0.3 * noise(i));
        if b <= 0. || b >= 1. {
            continue;
        }
        let high = r * 1.05 * (0.45 + 0.75 * noise(i + 9.));
        let at = k.around(p, a, r * (0.1 + 0.6 * noise(i + 5.)) * (0.5 + 0.5 * ease(b * 2.)), 0.);
        let c = ink(if n % 3 == 0 { GOLD } else { FIRE }, 1.05);
        k.tongue(at, [high, high * 0.55], b, i * 1.7, c, [a.sin() * 0.6, 0., a.cos() * 0.6])
    }
    k.mark(SCORCH, p, r * 2.1, paint(1., 0.1 + 0.85 * sat(age / 1.1), [2.1, 0.6, 0.13]), Some(p[0]));
    k.spray(add(p, [0., 0.2, 0.]), age / 0.5, UP, r * 1.4, GOLD, Spray::Spark.scatter(3, k.many(26, 10)));
    roll(k, p, age - 0.06, r * 0.9, k.many(5, 3), SOOT, 1.)
}
/// The stone it carried goes to pieces: a shock through the ground, blocks tossed high, grit over all.
fn rubble(k: &mut Kit, p: P3, age: f32, r: f32) {
    let wide = r * (0.8 + 1.9 * (1. - (1. - sat(age / 0.5)).powi(3)));
    k.mark(RING, p, wide, paint(1., 0.15 + age / 0.6, STONE), Some(p[0]));
    k.debris(p, r * 0.8, age, 17, 0., true);
    let gone = 1. - ease((age - 1.) / 0.5);
    for i in 0..k.many(20, 8) {
        k.toss(Stone::Clod, p, i, 91, age, Toss { reach: r * 1.15, up: 2.1, size: 0.4 * gone, wet: 0. })
    }
    roll(k, p, age, r * 1.15, k.many(10, 5), STONE, 1.5)
}
/// Chips fly off the end of the log the way it was driven, dust comes back along it.
fn splinters(k: &mut Kit, p: P3, age: f32, r: f32, yaw: f32) {
    let way = [yaw.sin(), 0., yaw.cos()];
    let left = 1. - ease((age - 0.75) / 0.45);
    let back = add(p, [-0.3 * way[0], 0.55, -0.3 * way[2]]);
    for n in 0..k.many(16, 6) {
        let i = n as f32;
        let long = (0.28 + 0.4 * noise(i + 6.)) * left;
        k.toss(Stone::Bark, back, n, 61, age, Toss { reach: r * (0.7 + 0.5 * noise(i)), up: 1.5, size: long, wet: 0. })
    }
    for i in 0..5 {
        let i = i as f32;
        let a = yaw + (i - 2.) * 0.42;
        let dir = unit([a.sin(), 0.25 + 0.3 * noise(i), a.cos()]);
        let long = r * (0.8 + 0.6 * noise(i)) * ease(age / 0.08);
        k.streak(add(p, [0., 0.75, 0.]), dir, [long, 0.09], age / 0.17, [1.5, 1.15, 0.75], i)
    }
    roll(k, p, age, r * 0.6, k.many(5, 3), STONE, 0.8);
    k.debris(p, r * 0.55, age, 23, 0., true)
}
/// The earth splits, pale fire pulls the dead man up and lets go of him.
fn grave(k: &mut Kit, p: P3, age: f32, r: f32) {
    k.mark(SCORCH, p, r * 1.7, paint(1., 0.1 + 0.85 * sat(age / 1.25), ink(SOUL, 0.55)), Some(p[0]));
    k.debris(p, r * 0.7, age, 31, 0., true);
    let u = age / 1.25;
    let dim = 1. - ease((u - 0.55) / 0.45);
    for n in 0..k.many(9, 4) {
        let i = n as f32;
        // Wisps drawn in from the ground round him, no two the same height, gone into him as he stands up.
        let tall = 0.7 + 1.5 * noise(i + p[0]);
        let path = |f: f32| {
            let w = i * 2.399 + f * (1.4 + 1.6 * noise(i)) - age * (2.5 + 2. * noise(i + 5.));
            let wide = r * (0.85 - 0.65 * f.max(0.).powf(0.7)) * (0.7 + 0.5 * noise(i + 2.));
            add(p, [w.sin() * wide, 0.05 + tall * f * ease(u * 3.), w.cos() * wide])
        };
        let thin = 0.07 + 0.1 * noise(i + 7.);
        let wide = |f: f32| thin * (std::f32::consts::PI * (0.08 + 0.92 * f)).sin() * 1.3;
        k.plume(Sheet::Breath, paint(i * 2.1, 0.15 + 0.7 * sat(u), ink(SOUL, 0.36 * dim)), k.many(10, 5), &path, &wide);
        let b = (age * 1.6 + noise(i)).fract();
        let lick = 0.5 + 0.5 * noise(i + 3.);
        let at = k.around(p, i * 2.399, r * 0.6 * noise(i + 1.), 0.);
        k.tongue(at, [lick * dim, 0.34], b, i, ink(SOUL, 0.5 * dim), [0.; 3])
    }
    k.light(add(p, [0., 0.8, 0.]), [0.089, 0.913, 0.323], 3.2 * dim, 4.)
}
