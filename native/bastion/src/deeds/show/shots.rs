//! What the court throws: lances, pearls, spears, lightning, the healing rope and the mines.
use super::*;

fn flying(s: &Ink, c: &Cast, lag: f32) -> [f32; 3] {
    let y = s.floor(c.p.0, c.p.1) + c.y;
    [c.p.0 - c.v[0] * lag, y - c.v[1] * lag, c.p.1 - c.v[2] * lag]
}
pub fn lance(s: &mut Ink, c: &Cast, t: f32, lag: f32) {
    if c.end >= 0. {
        return;
    }
    let [x, y, z] = flying(s, c, lag);
    let [ux, uy, uz] = c.v.map(|v| v / 34.);
    let long = (t * 34.).min(3.4);
    // A hard head, a body that thins, and three threads winding round it.
    for i in 0..9 {
        let u = i as f32 / 8.;
        let back = u * long;
        s.gob([x - ux * back, y - uy * back, z - uz * back], c.v, 0.85 * (1. - u * 0.78), 0.95 - u * 0.5)
    }
    for i in 0..12 {
        let back = i as f32 / 12. * long * 1.2;
        let (up, side) = (i as f32 * 1.35 + t * 42.).sin_cos();
        let r = 0.18 + back * 0.09;
        let p = [x - ux * back - uz * side * r, y - uy * back + up * r, z - uz * back + ux * side * r];
        s.drop(p, c.v, 0.16, 0.9)
    }
    s.halo(x, y, z, 2.8, 0.5, LUME);
    s.mist(x - ux * long, y, z - uz * long, 1.3, c.serial as f32, 0.35);
    s.wet(x, z, 0., 0.6, 0.25, 0.15)
}
pub fn pearl(s: &mut Ink, c: &Cast, t: f32, lag: f32) {
    if c.end >= 0. {
        return;
    }
    let [x, y, z] = flying(s, c, lag);
    s.gob([x, y, z], [c.v[0] * 0.2, 0., c.v[2] * 0.2], 0.42, 0.9);
    for i in 0..2 {
        let (b, a) = (t * 11. + i as f32 * std::f32::consts::PI).sin_cos();
        s.gob([x + a * 0.36, y + b * 0.3, z + b * 0.2], [0., 1., 0.], 0.13, 0.6)
    }
    for i in 1..6 {
        let i = i as f32;
        let back = i * 0.02;
        let p = [x - c.v[0] * back, y + (t * 14. + i).sin() * 0.08, z - c.v[2] * back];
        s.drop(p, [c.v[0], 0., c.v[2]], 0.16 - i * 0.02, 1. - i * 0.16)
    }
    s.halo(x, y, z, 1.5, 0.42, SPUME)
}
/// A spear and the wake it drags.
pub fn wake(s: &mut Ink, w: &Tide, c: &Cast, t: f32, lag: f32) {
    let heavy = c.kind == Kind::Pierce;
    let v = if heavy { w.pierce.speed } else { w.spear.speed };
    if c.end >= 0. && t - c.end > 0.25 {
        return;
    }
    let [x, y, z] = flying(s, c, if c.end >= 0. { 0. } else { lag });
    let speed = (c.v[0] * c.v[0] + c.v[1] * c.v[1] + c.v[2] * c.v[2]).sqrt().max(0.1);
    s.spears.push(rod([x, y, z], c.v.map(|q| q / speed), 1., 1., [t * if heavy { 26. } else { 9. }, 0., 0., 0.]));
    if c.end >= 0. {
        return;
    }
    let long = (t * v).min(if heavy { 4.6 } else { 2. });
    let n = if heavy { 26 } else { 8 };
    for i in 0..n {
        let u = i as f32 / n as f32;
        let back = 1.1 + u * long;
        if back > t * v {
            break;
        }
        let (b, a) = (back * 2.3 + t * 30. + (i % 2) as f32 * std::f32::consts::PI).sin_cos();
        let r = if heavy { 0.12 + u * 0.55 } else { 0.05 + u * 0.16 };
        let p = [x - c.v[0] / v * back - c.v[2] / v * a * r, y + b * r, z - c.v[2] / v * back + c.v[0] / v * a * r];
        if heavy {
            s.gob(p, [c.v[0] * 0.5, 0., c.v[2] * 0.5], 0.34 * (1. - u * 0.7), 0.85 - u * 0.5)
        } else {
            s.drop(p, c.v, 0.15, 1. - u)
        }
    }
    if heavy {
        s.wet(x, z, 0., 0.9, 0.7, 0.55);
        s.halo(x + c.v[0] / v * 1.1, y, z + c.v[2] / v * 1.1, 1.2, 0.5, LUME);
        s.mist(x - c.v[0] * 0.06, y, z - c.v[2] * 0.06, 1.3, c.serial as f32, 0.4)
    }
}
/// Points of a jagged line from one place to another, `jag` metres off at most.
fn jagged(from: [f32; 3], to: [f32; 3], jag: f32, seed: i32) -> Vec<[f32; 3]> {
    (0..=14)
        .map(|j| {
            let u = j as f32 / 14.;
            let arch = (u * std::f32::consts::PI).sin().max(0.);
            let off = arch.sqrt() * jag;
            let mut p: [f32; 3] = std::array::from_fn(|i| {
                from[i] + (to[i] - from[i]) * u + (dice(seed + j, i as i32 + 1) - 0.5) * 2. * off
            });
            p[1] += arch * 0.4;
            p
        })
        .collect()
}
const BOLT: Hue = [0.95, 0.25, 0.3];
const STRAY: Hue = [0.6, 0.03, 0.08];
/// One leap: a thick thread that jumps about, two thin ones round it, and forks that end in the air.
fn leap(s: &mut Ink, from: [f32; 3], to: [f32; 3], k: f32, seed: i32) {
    let q = seed + (s.time * 26.).floor() as i32 * 17;
    let main = jagged(from, to, 0.42, q);
    s.thread(&main, 0.05 + 0.17 * k, BOLT, 0.25 + k, 0.6);
    for line in 1..3 {
        s.thread(&jagged(from, to, 0.85, q + line * 40), 0.03 + 0.05 * k, STRAY, k, 0.6)
    }
    for j in (2..main.len() - 1).step_by(3) {
        let p = main[j];
        let n = q + j as i32;
        let far = 0.7 + dice(n, 7) * 1.3;
        let end = [
            p[0] + (dice(n, 8) - 0.5) * 2. * far,
            p[1] + (dice(n, 9) - 0.6) * far,
            p[2] + (dice(n, 6) - 0.5) * 2. * far,
        ];
        s.thread(&jagged(p, end, 0.18, q + j as i32 * 9), 0.07 * k, STRAY, k, 0.);
        s.halo(p[0], p[1], p[2], 1.5, k * 0.5, RED)
    }
}
/// Lightning in salt water: each leap flashes, hangs for a moment as a wet thread and lights what it struck.
pub fn bolt(s: &mut Ink, c: &Cast, t: f32) {
    for (i, w) in c.path.windows(2).enumerate() {
        let since = t - w[1][3];
        let k = (-since.max(0.) * 8.).exp();
        if k < 0.04 {
            continue;
        }
        let up = |s: &Ink, p: [f32; 4]| [p[0], p[1] + s.floor(p[0], p[2]), p[2]];
        let (from, to) = (up(s, w[0]), up(s, w[1]));
        leap(s, from, to, k, c.serial as i32 * 31 + i as i32 * 4 + 4);
        s.halo(to[0], to[1], to[2], 2.6, k * 1.3, ARC);
        s.scatter(to[0], to[1], to[2], since, 9, 4., 3., 0.13, c.serial as i32 + i as i32)
    }
}
/// A rope of water that arrives leap by leap: it is drawn only as far as it has come.
pub fn mending(s: &mut Ink, w: &Tide, c: &Cast, t: f32) {
    for q in c.path.windows(2) {
        let [a, b] = [q[0], q[1]];
        let age = t - b[3];
        if age > 0.9 {
            continue;
        }
        let gone = sat(age / 0.75);
        let lift = 0.8 + ((b[0] - a[0]).powi(2) + (b[2] - a[2]).powi(2)).sqrt() * 0.12;
        let n = 30;
        let mut core = vec![];
        for j in (gone * n as f32) as i32..=n {
            let u = j as f32 / n as f32;
            let (x, z) = (a[0] + (b[0] - a[0]) * u, a[2] + (b[2] - a[2]) * u);
            let arch = (u * std::f32::consts::PI).sin();
            let y = s.floor(x, z) + a[1] + (b[1] - a[1]) * u + arch * lift;
            let o = (j as f32 * 0.9 + t * 9.).sin() * 0.11;
            let p = [x + o, y + o, z - o];
            core.push(p);
            s.gob(p, [(b[0] - a[0]) * 3., 0., (b[2] - a[2]) * 3.], 0.2 * (0.55 + 0.45 * arch), 0.72);
            if j % 4 == 0 {
                s.halo(x, y, z, 1.1, 0.24 * (1. - gone), BALM)
            }
        }
        s.thread(&core, 0.1, BALM, 0.8 * (1. - gone), 1.)
    }
    if c.end >= 0. {
        return;
    }
    // The head on its way to a patient it has not met circles where it last was.
    let h = c.path[c.path.len() - 1];
    let (b, a) = ((t % w.mend.hop) / w.mend.hop * 6.3).sin_cos();
    let y = s.floor(h[0], h[2]) + h[1] + 0.4;
    s.gob([h[0] + a * 0.5, y, h[2] + b * 0.5], [0., 1., 0.], 0.3, 0.9)
}
pub fn mine(s: &mut Ink, w: &Tide, c: &Cast, t: f32) {
    let m = &w.mines;
    let (cx, cz) = (c.p.0, c.p.1);
    let y = s.floor(cx, cz);
    let seed = c.serial as i32;
    if c.end >= 0. {
        let a = t - c.end;
        s.burst(cx, y + 0.3, cz, a, 2.5, seed, true);
        s.halo(cx, y + 1.6, cz, 3.4, 0.9 * (-a * 11.).exp(), RED);
        return s.ring(cx, cz, a - m.after, m.r * 0.2, m.r * 0.8, 0.8, 0.16, seed as f32);
    }
    let fly = sat(t / m.fly);
    let [ox, oy, oz, _] = c.path[0];
    let e = glide(fly);
    let (x, z) = (ox + (cx - ox) * e, oz + (cz - oz) * e);
    let arch = (fly * std::f32::consts::PI).sin() * 1.6;
    let h = s.floor(x, z) + if fly < 1. { oy + (0.55 - oy) * e + arch } else { 0.55 };
    // It swells with each beat and is pressed smaller and smaller before it bursts.
    let left = sat((c.size - t) / (c.size - m.fly));
    let throb = ((1. - left).powf(1.6) * 26.).sin().max(0.).powi(3);
    let press = if fly < 1. { 1. } else { 0.62 + 0.38 * left };
    s.gob([x, h, z], [0., 0.4, 0.], (0.72 + throb * 0.12) * press, 0.98);
    for i in 0..7 {
        let turn = i as f32 * 0.9 + t * (1.4 + (1. - left) * 7.);
        let r = (0.42 + left * 0.5) * press;
        let p = [x + turn.cos() * r, h + (turn * 1.7).sin() * 0.25, z + turn.sin() * r];
        s.gob(p, [0., 1., 0.], 0.11, 0.55)
    }
    s.halo(x, h + 0.25, z, 1.3 + throb * 0.5, 0.35 + throb * 0.9, RED);
    if fly >= 1. {
        s.zone(Shape::Disc, cx, cz, 0., m.r, 0., 1. - left, 0.55, 1.)
    }
}
