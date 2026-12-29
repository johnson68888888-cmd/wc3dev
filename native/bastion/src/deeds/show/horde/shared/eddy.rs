//! Spiral arms, inward pulls and the final column of the eddy.
use super::*;
use crate::deeds::show::forms::{Life, Stamp};

fn arms(s: &mut Ink, w: &Tide, c: &Cast, t: f32, deep: f32) {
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
        let arm: [[f32; 3]; 15] = std::array::from_fn(|j| {
            let v = lo + (hi - lo) * j as f32 / 14.;
            let r = w.eddy.r * (1. - v).powf(0.85) * 0.94 + 0.3;
            let (b, a) = (from + v * 4.2 + t * 1.5).sin_cos();
            let (x, z) = (c.p.0 + a * r, c.p.1 + b * r);
            [x, s.floor(x, z) + 0.05 + v.powi(4) * (0.7 + deep * 3.2), z]
        });
        let wide = (0.11 + 0.1 * dice(k, 12) + deep * 0.08) * sat(t * 1.6);
        s.stream(&arm, |v| wide * (v.min(1. - v) * 6.).clamp(0.1, 1.), 0., k as f32, 0.16, 1.)
    }
}
fn whirl(s: &mut Ink, w: &Tide, c: &Cast, t: f32, deep: f32) {
    arms(s, w, c, t, deep);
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
fn pull(s: &mut Ink, wall: Curtain, far: f32, serial: u32, k: usize, a: f32) {
    if a <= 0. || a > 0.75 {
        return;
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
        seed: serial as f32 + k * 9.,
        ..wall
    });
    if a < 0.34 {
        s.wet(wall.x, wall.z, r - 0.8, r + 0.4, 1., 0.9)
    }
}
pub(in crate::deeds::show) fn eddy(s: &mut Ink, w: &Tide, c: &Cast, t: f32) {
    let pulls = &w.fighters.iter().map(|f| f.deed(Move::Eddy)).find(|d| d.key == Move::Eddy).unwrap().hits;
    let (first, last) = (pulls[0], pulls[pulls.len() - 1]);
    let (x, z, far) = (c.p.0, c.p.1, w.eddy.r);
    s.zone(Shape::Disc, Stamp([x, z], far, 0.), 0., t / first, shown(c, t, last), 1.);
    if c.cut {
        return;
    }
    let y = s.floor(x, z);
    if t < last {
        whirl(s, w, c, t, glide(t / last))
    }
    let wall = Curtain { x, z, age: 0., ..Curtain::default() };
    for (k, at) in pulls[..pulls.len() - 1].iter().enumerate() {
        pull(s, wall, far, c.serial, k, t - at);
    }
    let a = t - last;
    if a <= 0. {
        return;
    }
    s.burst([x, y, z], a, 4.6, c.serial as i32, true);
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
    s.ring([x, z], Life(a, 0.26), [1.6, far * 0.75], 1.5, c.serial as f32)
}
