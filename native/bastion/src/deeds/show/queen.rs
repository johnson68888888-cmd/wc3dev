//! Water that breaks on the ground: the hammer's fan, the empress's eddy and walls, the fallen veil and the backflow.
use super::*;

pub fn spot(s: &Ink, c: &Cast, a: f32, b: f32) -> [f32; 3] {
    let p = tide::ahead(c.p, c.yaw, a, b);
    [p.0, s.floor(p.0, p.1), p.1]
}
pub fn slam(s: &mut Ink, w: &Tide, c: &Cast, t: f32) {
    let q = &w.slam;
    let at = w.beat(Move::Slam, 0);
    let seed = c.serial as i32;
    let (sin, cos) = c.yaw.sin_cos();
    s.zone(Shape::Fan, c.p.0, c.p.1, c.yaw, q.ahead + q.length, q.fan, t / at, shown(c, t, at + 0.2), 0.);
    if c.cut {
        return;
    }
    let a = t - at;
    if a < 0. {
        // The ground sweats before it: water creeps in from the whole fan to where the hammer will fall.
        let u = glide(t / at);
        for i in 0..16 {
            let run = (dice(i + seed, 5) + t * 0.9) % 1.;
            let d = q.ahead + (1. - run) * q.length * 0.8;
            let turn = (dice(i, 6) - 0.5) * 1.1;
            let [x, y, z] = spot(s, c, d * turn.cos(), d * turn.sin());
            s.gob([x, y + 0.12, z], [-sin * 6., 0., -cos * 6.], 0.16 * u, 0.5)
        }
        return;
    }
    let [hx, hy, hz] = spot(s, c, q.ahead, 0.);
    s.burst(hx, hy, hz, a, 3., seed, true);
    // Combs of water run out, each taller than the one before, then the last falls over.
    for row in 0..6 {
        let d = 3.4 + row as f32 * 1.25;
        let age = a - (d - q.ahead) / q.speed;
        let high = 1.1 + row as f32 * 0.42;
        let n = 2 + (row >> 1);
        for i in 0..n {
            let turn = ((i as f32 + 0.5) / n as f32 - 0.5) * 2. * q.fan;
            let [x, y, z] = spot(s, c, d * turn.cos(), d * turn.sin());
            s.curtain(Curtain {
                x,
                z,
                yaw: c.yaw - turn,
                rx: d * q.fan / n as f32 * 1.05,
                rz: 0.3,
                high,
                out: 0.7,
                age,
                rise: 0.11,
                hang: 0.07,
                fall: 0.3,
                seed: (seed + row * 5 + i) as f32,
            });
            if age > 0. && age < 0.2 {
                s.wet(x, z, 0., 1.3, 0.95, 0.85)
            }
            if i % 2 == row % 2 {
                s.scatter(x, y + high * 0.5, z, age, 5, 5. + row as f32 * 0.6, 2.4, 0.24, seed + row * 11 + i)
            }
        }
    }
}
pub fn spill(s: &mut Ink, w: &Tide, c: &Cast, t: f32) {
    let (x, z) = (c.p.0, c.p.1);
    let y = s.floor(x, z);
    // The shell slides down first, then the ring of it runs off.
    if t < 0.34 {
        for i in 0..120 {
            let (b, a) = (i as f32 * 2.4).sin_cos();
            let r = 1.7 + 0.8 * dice(i, 17);
            let h = 6.2 * dice(i, 18) - 15. * t * t;
            if h > 0. {
                let size = 0.16 + 0.2 * dice(i, 19);
                s.gob([x + a * r, y + h, z + b * r], [0., -14. * t - 6., 0.], size, 0.45)
            }
        }
    }
    s.zone(Shape::Disc, x, z, 0., w.veil.r, 0., t / 0.28, 1. - sat((t - 0.28) / 0.2), 0.);
    s.ring(x, z, t - 0.24, 1.8, w.veil.r + 0.4, 2.6, 0.24, c.serial as f32)
}
pub fn backflow(s: &mut Ink, w: &Tide, c: &Cast, t: f32) {
    let (x, z) = (c.p.0, c.p.1);
    let far = w.crown.r;
    let y = s.floor(x, z);
    s.zone(Shape::Disc, x, z, 0., far, 0., t / 0.3, 1. - sat((t - 0.3) / 0.2), 1.);
    if t < 0.36 {
        let r = far * (1. - glide(t / 0.32) * 0.85);
        s.curtain(Curtain {
            x,
            z,
            yaw: 0.,
            rx: r,
            rz: r,
            high: 1.9,
            out: -0.9,
            age: t + 0.05,
            rise: 0.1,
            hang: 0.18,
            fall: 0.12,
            seed: c.serial as f32,
        });
        s.wet(x, z, r - 0.6, r + 0.3, 0.9, 0.8)
    }
    s.burst(x, y, z, t - 0.3, 3.1, c.serial as i32, true);
    s.halo(x, y + 1.4, z, 6., 0.7 * (-(t - 0.32).abs() * 12.).exp(), LUME)
}
fn whirl(s: &mut Ink, w: &Tide, c: &Cast, t: f32, deep: f32) {
    // Seven arms lie on the ground, are wound in and stand up as they near the middle.
    for i in 0..7 {
        let run = t * (0.3 + deep * 0.35) + i as f32 / 7.;
        let (u, k) = (run.fract(), i + run.floor() as i32 * 7);
        let from = i as f32 * 0.898 + dice(k, 11) * 0.7;
        let head = u * 1.5;
        let (lo, hi) = ((head - 0.5).max(0.), head.min(1.));
        if hi - lo < 0.04 {
            continue;
        }
        let arm: Vec<_> = (0..=14)
            .map(|j| {
                let v = lo + (hi - lo) * j as f32 / 14.;
                let r = w.eddy.r * (1. - v).powf(0.85) * 0.94 + 0.3;
                let (b, a) = (from + v * 4.2 + t * 1.5).sin_cos();
                let (x, z) = (c.p.0 + a * r, c.p.1 + b * r);
                [x, s.floor(x, z) + 0.05 + v.powi(4) * (0.7 + deep * 3.2), z]
            })
            .collect();
        let wide = (0.11 + 0.1 * dice(k, 12) + deep * 0.08) * sat(t * 1.6);
        s.stream(&arm, |v| wide * (v.min(1. - v) * 6.).min(1.).max(0.1), 0., k as f32, 0.16, 1.)
    }
    for i in 0..60 {
        let life = (dice(i + c.serial as i32, 7) + t * (0.45 + deep * 0.9)) % 1.;
        let r = w.eddy.r * (1. - life).powf(0.8);
        let turn = (i % 4) as f32 * 1.571 + life * 4.6 + t * 1.8 + dice(i, 8) * 0.5;
        let h = 0.1 + life.powi(3) * (1. + deep * 3.4) * (0.4 + dice(i, 9));
        let (b, a) = turn.sin_cos();
        let (x, z) = (c.p.0 + a * r, c.p.1 + b * r);
        let size = (0.16 + 0.3 * dice(i, 10).powi(2)) * sat(t * 1.6) * (1. - life * 0.3);
        let y = s.floor(x, z) + h;
        s.gob([x, y, z], [-b * 8. - a * 3., life * 3., a * 8. - b * 3.], size, 0.85 - life * 0.45);
        if i % 6 == 0 {
            s.wet(x, z, 0., 0.7, 0.55, 0.6)
        }
    }
    let hump = 0.35 + deep * 2.6;
    let wide = 0.8 + deep * 0.4;
    s.curtain(Curtain {
        x: c.p.0,
        z: c.p.1,
        yaw: t * 3.,
        rx: wide,
        rz: wide,
        high: hump,
        out: -0.2,
        age: 0.6,
        rise: 0.4,
        hang: 9.,
        fall: 1.,
        seed: c.serial as f32,
    });
    let y = s.floor(c.p.0, c.p.1);
    s.halo(c.p.0, y + hump * 0.7, c.p.1, 3. + deep * 3., 0.15 + deep * 0.3, LUME)
}
pub fn eddy(s: &mut Ink, w: &Tide, c: &Cast, t: f32) {
    let pulls = &w.fighters.iter().map(|f| f.deed(Move::Eddy)).find(|d| d.key == Move::Eddy).unwrap().hits;
    let (first, last) = (pulls[0], pulls[pulls.len() - 1]);
    let (x, z, far) = (c.p.0, c.p.1, w.eddy.r);
    s.zone(Shape::Disc, x, z, 0., far, 0., t / first, shown(c, t, last), 1.);
    if c.cut {
        return;
    }
    let y = s.floor(x, z);
    if t < last {
        whirl(s, w, c, t, glide(t / last))
    }
    let wall = Curtain { x, z, age: 0., ..Curtain::default() };
    for (k, at) in pulls[..pulls.len() - 1].iter().enumerate() {
        // Each pull is a wall that starts at the edge and is dragged inwards.
        let a = t - at;
        if a <= 0. || a > 0.75 {
            continue;
        }
        let r = far * (1. - glide(a / 0.34) * 0.8);
        let k = k as f32;
        s.curtain(Curtain {
            yaw: k,
            rx: r,
            rz: r,
            high: 1.5 + k * 0.6,
            out: -1.1,
            age: a,
            rise: 0.12,
            hang: 0.16,
            fall: 0.3,
            seed: c.serial as f32 + k * 9.,
            ..wall
        });
        if a < 0.34 {
            s.wet(x, z, r - 0.8, r + 0.4, 1., 0.9)
        }
    }
    let a = t - last;
    if a <= 0. {
        return;
    }
    s.burst(x, y, z, a, 4.6, c.serial as i32, true);
    s.curtain(Curtain {
        rx: 0.9,
        rz: 0.9,
        high: 8.5,
        out: 0.8,
        age: a,
        rise: 0.16,
        hang: 0.16,
        fall: 0.5,
        seed: c.serial as f32 + 40.,
        ..wall
    });
    s.ring(x, z, a, 1.6, far * 0.75, 1.5, 0.26, c.serial as f32)
}
fn standing(s: &mut Ink, w: &Tide, c: &Cast, t: f32, side: f32) {
    let q = &w.walls;
    let clap = w.beat(Move::Walls, 0);
    let up = 0.45;
    let gap = w.gap(t);
    let a = t - clap;
    let [x, _, z] = spot(s, c, 0., side * if a < 0. { gap } else { 0.35 + a * 1.4 });
    let tall = 5.4 * glide((t - up) / 0.65);
    // It climbs out of the ground at the edge, waits there boiling, then comes on.
    s.curtain(Curtain {
        x,
        z,
        yaw: c.yaw,
        rx: 0.55,
        rz: q.length / 2.,
        high: tall.max(0.05),
        out: 0.5 + 1.6 * sat((t - q.from) / (clap - q.from)),
        age: t - up,
        rise: 0.05,
        hang: clap - up + 0.06,
        fall: 0.5,
        seed: c.serial as f32 + side,
    });
    if t <= up || a >= 0.1 {
        return;
    }
    let (sin, cos) = c.yaw.sin_cos();
    for i in 0..9 {
        let along = (dice(i + (t * 9.).floor() as i32 * 13, 14) - 0.5) * q.length;
        let [px, py, pz] = spot(s, c, along, side * gap);
        let u = (t * 2.6 + dice(i, 15)) % 1. * 0.8;
        s.gout(px, py + tall * 0.55, pz, 1.9, 2.2, i + c.serial as i32, u);
        if i < 5 {
            s.wet(px, pz, 0., 1.5, 0.8, 0.9)
        }
        s.drop([px, py + tall, pz], [side * cos * 2., -3., -side * sin * 2.], 0.24, 0.8)
    }
}
pub fn walls(s: &mut Ink, w: &Tide, c: &Cast, t: f32) {
    let q = &w.walls;
    let clap = w.beat(Move::Walls, 0);
    let half = q.length / 2.;
    s.zone(Shape::Strip, c.p.0, c.p.1, c.yaw, q.half, half, t / clap, shown(c, t, clap), 0.);
    if c.cut {
        return;
    }
    standing(s, w, c, t, -1.);
    standing(s, w, c, t, 1.);
    // The two meet and burst upwards.
    let a = t - clap;
    if a <= 0. {
        return;
    }
    let seed = c.serial as f32;
    let mid = Curtain { x: c.p.0, z: c.p.1, yaw: c.yaw, age: a, ..Curtain::default() };
    s.curtain(Curtain {
        rx: 0.5,
        rz: half,
        high: 8.2,
        out: 1.6,
        rise: 0.15,
        hang: 0.16,
        fall: 0.5,
        seed: seed + 70.,
        ..mid
    });
    s.curtain(Curtain {
        rx: 1.6,
        rz: half + 0.4,
        high: 2.6,
        out: 3.2,
        rise: 0.13,
        hang: 0.08,
        fall: 0.42,
        seed: seed + 80.,
        ..mid
    });
    for i in -3..=3i32 {
        let [x, y, z] = spot(s, c, i as f32 * 2.1, 0.);
        let k = c.serial as i32;
        s.scatter(x, y + 1.6, z, a, 14, 13., 6., 0.42, k + i * 5);
        s.gout(x, y, z, 3.4, 6.4, i + k, (a - i.abs() as f32 * 0.02) / 0.75);
        s.mist(x, y + 1.6 + a, z, 4. + a * 3., i as f32 * 3., a / 1.7);
        if a < 0.3 {
            s.wet(x, z, 0., 1.6 + a * 14., 1., 1.)
        }
    }
}
