//! What the sea does round its own while they only stand there: it climbs the empress, runs out of drowned plate, hangs on
//! the priest, froths at the pincer's mouth and carries a slow red current under the veil of the scarlet mother.
use super::*;
use std::f32::consts::{PI, TAU};

/// Somebody of the court as the picture finds them.
#[derive(Clone, Copy)]
pub struct Damp {
    pub p: P,
    pub prev: P,
    pub yaw: f32,
    pub id: u32,
    /// The skill that tells the kinds apart.
    pub key: Move,
}
/// A slow wander in -1..1 without a visible period.
fn sway(t: f32, k: f32) -> f32 {
    ((t * 0.83 + k).sin() + (t * 1.31 + k * 2.3).sin() * 0.7 + (t * 0.47 + k * 4.1).sin()) / 2.7
}
struct Spot<'a> {
    d: &'a Damp,
    p: P,
    y: f32,
    t: f32,
    k: i32,
    /// Metres a second it moves by, for water that is left behind.
    v: P,
}
impl Spot<'_> {
    fn at(&self, ahead: f32, up: f32, side: f32) -> [f32; 3] {
        let q = tide::ahead(self.p, self.d.yaw, ahead, side);
        [q.0, self.y + up, q.1]
    }
    /// A stream that climbs round the body and goes to drops at its upper end. `r` metres off at the foot and at the top.
    #[allow(clippy::too_many_arguments)]
    fn climb(&self, s: &mut Ink, i: i32, [r0, r1]: [f32; 2], high: f32, span: f32, wide: f32, life: f32, turns: f32) {
        let clock = self.t / life + i as f32 * 0.37 + self.k as f32 * 0.21;
        let (u, round) = (clock.fract(), clock.floor() as i32);
        let seed = self.k * 31 + i * 7 + round * 13;
        let turn = dice(seed, 71) * TAU;
        let lean = dice(seed, 72) - 0.5;
        // Its head runs ahead of its tail, so that it grows out of the pool and leaves it again.
        let head = u * (1. + span);
        let point = |v: f32| {
            let a = turn + v * turns * TAU + self.t * 0.35;
            let r = r0 + (r1 - r0) * v + 0.22 * sway(self.t * 1.3 + v * 5., i as f32 * 2.) * r1;
            let (b, c) = a.sin_cos();
            let h = high * v.powf(1.25) + c * lean * 0.5 * v;
            // The upper part trails behind a body that moves.
            let lag = 0.12 * v;
            [self.p.0 + c * r - self.v.0 * lag, self.y + h - 0.05, self.p.1 + b * r - self.v.1 * lag]
        };
        let (lo, hi) = ((head - span).max(0.), head.min(1.));
        if hi - lo < 0.03 {
            return;
        }
        let path: Vec<_> = (0..=13).map(|j| point(lo + (hi - lo) * j as f32 / 13.)).collect();
        let taper = |v: f32| wide * (v.min(1. - v) * 5.).min(1.).sqrt().max(0.12) * (1.15 - 0.4 * v);
        s.stream(&path, taper, lo * high * 2., seed as f32, 0.05, 0.95);
        if u > 0.4 {
            // Where it ends it breaks: clots leave it and fall.
            for j in 0..3 {
                let a = (self.t * 1.7 + j as f32 / 3. + i as f32 * 0.2).fract() * 0.75;
                let [x, y, z] = path[13];
                let (b, c) = (j as f32 * 2.2 + seed as f32).sin_cos();
                let p = [x + c * 0.5 * a, y + 0.7 * a - 6. * a * a, z + b * 0.5 * a];
                if p[1] > self.y {
                    s.gob(p, [c, 0.7 - 12. * a, b], wide * (1. - a), 0.6)
                }
            }
        }
    }
    /// Water that keeps running out of a seam `up` metres over the ground, in fits.
    fn leak(&self, s: &mut Ink, i: i32, [ahead, up, side]: [f32; 3], wide: f32) {
        let full = sat(0.62 + sway(self.t * 1.1, i as f32 * 3.7 + self.k as f32) * 0.9);
        let [x, y, z] = self.at(ahead, up, side);
        let out = tide::ahead(P(0., 0.), self.d.yaw, ahead, side);
        let far = math::hypot(out.0, out.1).max(0.1);
        let push = 0.34 * (0.5 + full * 0.5);
        let path: Vec<_> = (0..=6)
            .map(|j| {
                let u = j as f32 / 6.;
                let q = push * u;
                [
                    x + out.0 / far * q + sway(self.t * 3. + u * 4., i as f32) * 0.04 - self.v.0 * u * 0.25,
                    y - up * u * u - 0.02,
                    z + out.1 / far * q - self.v.1 * u * 0.25,
                ]
            })
            .collect();
        s.stream(&path, |u| wide * (1. - 0.35 * u) * (0.4 + 0.6 * full), 0., (i * 5) as f32, 0.12, full * 0.9);
        if full > 0.25 {
            let u = (self.t * 2.3 + i as f32 * 0.31).fract();
            let [fx, fy, fz] = path[6];
            s.gout(fx, fy, fz, 0.35 + wide * 2., 0.3 + wide * 2., i + (self.t * 2.3 + i as f32 * 0.31) as i32 * 3, u)
        }
    }
    /// Single drops off the body, from `high` metres and `r` metres off the middle.
    fn drip(&self, s: &mut Ink, n: i32, high: f32, r: f32, tint: Hue) {
        for i in 0..n {
            let run = self.t * (0.7 + 0.25 * dice(i, 73)) + i as f32 * 0.37 + self.k as f32 * 0.13;
            let seed = i * 11 + run.floor() as i32 * 5 + self.k;
            let a = run.fract() * 1.3;
            let (b, c) = (dice(seed, 74) * TAU).sin_cos();
            let h = high * (0.45 + 0.55 * dice(seed, 75));
            let y = h - 8.5 * a * a;
            if y > 0. {
                s.bead([self.p.0 + c * r, self.y + y, self.p.1 + b * r], [0., -17. * a - 0.5, 0.], 0.13, 0.85, tint)
            }
        }
    }
    fn pool(&self, s: &mut Ink, r: f32, foam: f32, film: f32) {
        // Three lobes that wander: the puddle never lies there as a circle.
        for i in 0..3 {
            let (b, c) = (i as f32 * 2.1 + self.k as f32 + sway(self.t * 0.4, i as f32) * 0.8).sin_cos();
            let (x, z) = (self.p.0 + c * r * 0.4, self.p.1 + b * r * 0.4);
            s.soak(x, z, [0., r * (0.7 + 0.12 * sway(self.t * 0.6, i as f32 * 2.))], foam, film, 0.5)
        }
    }
}
fn empress(s: &mut Ink, o: &Spot) {
    o.pool(s, 2.5, 0.3, 0.62);
    for i in 0..3 {
        o.climb(s, i, [2., 0.95], 3.3, 0.62, 0.15, 5.2, 1.25)
    }
    for i in 0..2 {
        o.climb(s, 5 + i, [1.5, 1.3], 1.5, 0.8, 0.085, 3.9, -1.)
    }
    // Drops that leave the pool upwards, against all sense.
    for i in 0..14 {
        let run = o.t * (0.16 + 0.07 * dice(i, 76)) + i as f32 * 0.29;
        let (u, seed) = (run.fract(), i * 3 + run.floor() as i32 * 17 + o.k);
        let (b, c) = (dice(seed, 77) * TAU + u * 1.4).sin_cos();
        let r = 0.9 + 1.5 * dice(seed, 78);
        let size = (0.07 + 0.11 * dice(seed, 79)) * (u * 6.).min(1.) * (1. - u).sqrt();
        s.gob([o.p.0 + c * r, o.y + 0.05 + u * u * 3.4, o.p.1 + b * r], [0., 0.6, 0.], size, 0.85)
    }
    for i in 0..4 {
        let run = o.t * 0.19 + i as f32 / 4.;
        let (b, c) = (i as f32 * 1.7 + run.floor() * 2.4).sin_cos();
        let (x, z) = (o.p.0 + c * 1.7, o.p.1 + b * 1.7);
        s.mist(x, o.y + 0.45, z, 2.2, (i * 7) as f32, run.fract())
    }
    o.drip(s, 5, 3.6, 0.9, SPUME)
}
fn guard(s: &mut Ink, o: &Spot) {
    o.pool(s, 1.7, 0.14, 0.5);
    for (i, at) in [[0.1, 2.7, 1.05], [0.25, 2.55, -1.05], [0.55, 1.75, 0.2], [-0.5, 2.3, 0.35], [0.2, 1.2, -0.6]]
        .into_iter()
        .enumerate()
    {
        o.leak(s, i as i32, at, 0.055)
    }
    o.drip(s, 5, 2.8, 0.95, SPUME)
}
fn priest(s: &mut Ink, o: &Spot) {
    o.pool(s, 0.95, 0.1, 0.45);
    for i in 0..2 {
        o.climb(s, i, [0.75, 0.55], 1.9, 0.75, 0.05, 4.4, 1.1)
    }
    o.drip(s, 2, 1.1, 0.4, SPUME)
}
fn hunter(s: &mut Ink, o: &Spot) {
    o.pool(s, 0.7, 0.05, 0.35);
    o.drip(s, 4, 1.5, 0.42, SPUME)
}
/// Froth wells out between the jaws, piles up and falls off.
fn pincer(s: &mut Ink, o: &Spot) {
    o.pool(s, 1.3, 0.12, 0.42);
    for i in 0..10 {
        let run = o.t * 0.55 + i as f32 * 0.1;
        let (u, seed) = (run.fract(), i + run.floor() as i32 * 7 + o.k);
        let grown = (u * 3.).min(1.);
        let fall = (u - 0.6).max(0.) * 2.2;
        let p = o.at(1.15 + 0.2 * u, 0.62 - fall * fall, (dice(seed, 80) - 0.5) * 0.5);
        if p[1] > o.y {
            s.gob(p, [0., 0.05 - fall, 0.], (0.09 + 0.1 * dice(seed, 81)) * grown, 0.12)
        }
    }
    o.drip(s, 4, 0.9, 0.8, SPUME)
}
/// A current wanders down between her arms. It swells and dies away, it does not flash.
fn mother(s: &mut Ink, o: &Spot) {
    o.pool(s, 1.1, 0.06, 0.4);
    o.drip(s, 6, 2.2, 0.55, [0.3, 0.09, 0.1]);
    for i in 0..4 {
        let k = i as f32 * 1.9 + o.k as f32;
        let force = sat(sway(o.t * 1.5, k) * 1.6 + 0.1);
        if force < 0.03 {
            continue;
        }
        let turn = k * 1.3 + o.t * 0.25;
        let path: Vec<_> = (0..=12)
            .map(|j| {
                let u = j as f32 / 12.;
                let bend = u * PI;
                let a = turn + 0.5 * sway(o.t * 2.6 + u * 7., k) * bend.sin() + u * 0.9;
                let r = 0.34 + 0.3 * bend.sin() + 0.09 * (u * 31. + o.t * 5. + k).sin();
                let (b, c) = a.sin_cos();
                let lag = 0.14 * u;
                [o.p.0 + c * r - o.v.0 * lag, o.y + 2.5 - 1.7 * u, o.p.1 + b * r - o.v.1 * lag]
            })
            .collect();
        s.thread(&path, 0.075, [0.8, 0.08, 0.13], force * 0.85, 0.2)
    }
}
pub fn rest(s: &mut Ink, scene: &Scene, back: f32) {
    for d in &scene.wet {
        let p = P(d.p.0 + (d.prev.0 - d.p.0) * back, d.p.1 + (d.prev.1 - d.p.1) * back);
        let v = P((d.p.0 - d.prev.0) / DT, (d.p.1 - d.prev.1) / DT);
        let o = Spot { d, p, y: s.floor(p.0, p.1), t: s.time, k: (d.id % 97) as i32, v };
        match d.key {
            Move::Depths => empress(s, &o),
            Move::Slam => guard(s, &o),
            Move::Mend => priest(s, &o),
            Move::Pierce => hunter(s, &o),
            Move::Shear => pincer(s, &o),
            _ => mother(s, &o),
        }
    }
}
