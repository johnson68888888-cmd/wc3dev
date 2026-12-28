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
    let long = (t * 34.).min(6.5);
    // One hard jet with a blunt head. Two thinner ones wind round it and tear off behind.
    let at = |back: f32, turn: f32, r: f32| {
        let (up, side) = turn.sin_cos();
        [x - ux * back - uz * side * r, y - uy * back + up * r, z - uz * back + ux * side * r]
    };
    let core: Vec<_> = (0..=9)
        .map(|i| {
            let back = i as f32 / 9. * long;
            at(back - 0.5, back * 1.1 + t * 9., 0.02 * back)
        })
        .collect();
    let seed = c.serial as f32;
    s.stream(&core, |u| 0.3 * (u * 14. + 0.12).min(1.).sqrt() * (1. - u * 0.82), t * 34., seed, 0.02, 1.);
    for k in 0..2 {
        let k = k as f32;
        let coil: Vec<_> = (0..=14)
            .map(|i| {
                let back = i as f32 / 14. * long * 0.95;
                at(back - 0.2, back * 2.1 + t * 30. + k * std::f32::consts::PI, 0.2 + back * 0.085)
            })
            .collect();
        s.stream(&coil, |u| 0.1 * (1. - u * 0.75), t * 34., seed + 7. + k, 0.3, 0.95)
    }
    for i in 0..16 {
        let u = dice(i + c.serial as i32, 21);
        let back = 0.6 + u * long;
        let p = at(back, i as f32 * 2.4 + t * 20., 0.25 + back * 0.13);
        s.drop(p, c.v, 0.07 + 0.09 * dice(i, 22), 0.9 - u * 0.5)
    }
    for i in 0..3 {
        let back = 1.6 + i as f32 * 1.7;
        if back < long {
            s.mist(
                x - ux * back,
                y - uy * back,
                z - uz * back,
                1. + i as f32 * 0.5,
                seed + i as f32 * 3.,
                0.3 + i as f32 * 0.16,
            )
        }
    }
    s.wet(x, z, 0., 0.6, 0.25, 0.15)
}
pub fn pearl(s: &mut Ink, c: &Cast, t: f32, lag: f32) {
    if c.end >= 0. {
        return;
    }
    let [x, y, z] = flying(s, c, lag);
    // A heavy clot that drags a tail and throws off smaller ones.
    s.gob([x, y, z], [c.v[0] * 0.2, 0., c.v[2] * 0.2], 0.46, 0.95);
    let long = (t * 15.).min(1.9);
    let tail: Vec<_> = (0..=7)
        .map(|i| {
            let back = i as f32 / 7. * long;
            let (b, a) = (back * 3.4 + t * 13.).sin_cos();
            let r = 0.07 * back;
            [x - c.v[0] / 15. * back + b * r, y - c.v[1] / 15. * back + a * r, z - c.v[2] / 15. * back + b * r]
        })
        .collect();
    s.stream(&tail, |u| 0.16 * (1. - u * 0.85), t * 15., c.serial as f32, 0.05, 1.);
    for i in 0..5 {
        let u = (dice(i, 23) + t * 3.) % 1.;
        let back = u * long;
        let (b, a) = (i as f32 * 2.4).sin_cos();
        let p = [
            x - c.v[0] / 15. * back + a * 0.2 * u,
            y + b * 0.25 * u - u * u * 0.4,
            z - c.v[2] / 15. * back + b * 0.2 * u,
        ];
        s.gob(p, [c.v[0] * 0.5, -2. * u, c.v[2] * 0.5], 0.13 * (1. - u), 0.6)
    }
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
        s.halo(p[0], p[1], p[2], 1.2, k * 0.25, RED)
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
        s.halo(to[0], to[1], to[2], 2., k * 0.5, ARC);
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
        // Three strands plaited into one rope. What has arrived is drawn in after its head.
        let seed = c.serial as f32 + b[3];
        let far = ((b[0] - a[0]).powi(2) + (b[2] - a[2]).powi(2)).sqrt();
        for k in 0..3 {
            let turn = k as f32 * 2.094;
            let strand: Vec<_> = (0..=14)
                .map(|j| {
                    let u = gone + (1. - gone) * j as f32 / 14.;
                    let (x, z) = (a[0] + (b[0] - a[0]) * u, a[2] + (b[2] - a[2]) * u);
                    let arch = (u * std::f32::consts::PI).sin();
                    let y = s.floor(x, z) + a[1] + (b[1] - a[1]) * u + arch * lift;
                    let (o, q) = (u * far * 1.9 + turn - t * 9.).sin_cos();
                    let r = 0.05 + 0.12 * arch;
                    [x - (b[2] - a[2]) / far.max(0.1) * o * r, y + q * r, z + (b[0] - a[0]) / far.max(0.1) * o * r]
                })
                .collect();
            let wide = [0.12, 0.085, 0.06][k];
            s.stream(
                &strand,
                |u| wide * (0.35 + 0.65 * (u * std::f32::consts::PI).sin().max(0.).sqrt()),
                0.,
                seed + k as f32 * 9.,
                0.08,
                1.,
            );
            if k == 0 {
                // What heals is a faint green light carried inside it.
                s.thread(&strand, 0.05, BALM, 0.45 * (1. - gone), 1.);
                for (j, p) in strand.iter().enumerate().step_by(3) {
                    let u = (t * 1.6 + j as f32 * 0.23).fract();
                    s.gob([p[0], p[1] - u * u * 1.1, p[2]], [0., -3. * u, 0.], 0.09 * (1. - u), 0.7)
                }
            }
        }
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
    s.clot([x, h, z], [0., 0.4, 0.], (0.86 + throb * 0.14) * press, 0.98);
    for i in 0..7 {
        let turn = i as f32 * 0.9 + t * (1.4 + (1. - left) * 7.);
        let r = (0.42 + left * 0.5) * press;
        let p = [x + turn.cos() * r, h + (turn * 1.7).sin() * 0.25, z + turn.sin() * r];
        s.clot(p, [0., 1., 0.], 0.12, 0.7)
    }
    s.halo(x, h, z, 1.1 + throb * 0.5, 0.1 + throb * 0.35, RED);
    // The charge she laid in it crawls about inside and tightens before it bursts.
    for k in 0..3 {
        let a = t * (1.7 + k as f32 * 0.6) + k as f32 * 2.1;
        let r = 0.34 * press;
        let arc: Vec<_> = (0..=8)
            .map(|j| {
                let q = a + j as f32 * 0.42;
                let tilt = k as f32 * 1.05 + 0.35 * (q * 3. + t * 7.).sin();
                [x + q.cos() * r, h + q.sin() * tilt.sin() * r, z + q.sin() * tilt.cos() * r]
            })
            .collect();
        s.thread(&arc, 0.022, STRAY, 0.35 + throb * 0.6, 0.3)
    }
    if fly >= 1. {
        s.zone(Shape::Disc, cx, cz, 0., m.r, 0., 1. - left, 0.55, 1.)
    }
}
