//! The runaway god: steel that cracks the ground cleanly and bone that tears it up, spikes with red sinews between
//! them, three passes, a storm of his own plates. Transcribed from engine-show, spikes-show, plates-show, engine-view.
use crate::deeds::show::forms::{Life, Spray, Stamp};
mod plates;
mod spikes;
use super::super::super::doom::{Stunt, pass_at, plates as armor, spikes as stakes, spots};
use super::*;
pub(super) use plates::{blowoff, breathe, homing, rearmed, uproar};
pub(super) use spikes::{nailed, noose};

const COLD: [f32; 3] = [0.22, 0.6, 1.];
/// The same cold, dimmer: many jets lie over each other.
const FLAME: [f32; 3] = [0.06, 0.2, 0.42];
pub(super) const HOT: [f32; 3] = [1., 0.3, 0.05];
const STEAM: [f32; 3] = [0.36, 0.37, 0.4];

/// What a shower of sparks is made of: how many, how fast, how big, how hot, which way and how far up.
pub struct Shower {
    pub n: i32,
    pub speed: f32,
    pub size: f32,
    pub hot: f32,
    pub yaw: Option<f32>,
    pub up: f32,
}
const fn shower(n: i32, speed: f32) -> Shower {
    Shower { n, speed, size: 0.3, hot: 0.75, yaw: None, up: 0.8 }
}
impl Storm {
    pub fn sparkle(&mut self, [x, y, z]: P3, b: f32, w: Shower, seed: i32) {
        if b <= 0. || b > 1.5 {
            return;
        }
        for i in 0..w.n {
            let j = seed + i * 11;
            let life = 0.45 + 1.05 * dice(j, 1);
            if b > life {
                continue;
            }
            let turn = w.yaw.map_or(dice(j, 2) * TAU, |yaw| yaw + (dice(j, 2) - 0.5) * 1.3);
            let (vx, vz) = turned(turn, w.speed * (0.25 + 0.75 * dice(j, 3).powf(1.5)));
            let lift = w.speed * w.up * (dice(j, 4) - 0.12);
            let p = [x + vx * b, y + lift * b - 11. * b * b, z + vz * b];
            if p[1] < self.floor(p[0], p[2]) {
                continue;
            }
            let left = 1. - b / life;
            let tail = less(p, mul([vx, lift - 22. * b, vz], 0.035));
            let tint = [1., 0.28 + 0.5 * w.hot * left, 0.05 + 0.4 * w.hot * left];
            self.streak(tail, p, w.size * (0.4 + 0.6 * dice(j, 5)) * left, tint)
        }
    }
    /// White steam that rolls outwards and rises.
    pub fn steam(&mut self, [x, y, z]: P3, b: f32, n: i32, far: f32, size: f32, seed: i32) {
        if b <= 0. || b > 1.9 {
            return;
        }
        for (_, j, turn) in sectors(n, seed, 5) {
            let (dx, dz) = turned(turn, far * spent(b * 4.5) * (0.45 + 0.6 * dice(j, 2)));
            let up = y + (dice(j, 3) - 0.4) * 3. + b * 2.4;
            let p = [x + dx, up.max(self.floor(x + dx, z + dz) + 0.5), z + dz];
            self.clod(p, size * (0.6 + 0.6 * dice(j, 4)) + b * 2.3, j, 0.3 + b * 0.36, STEAM)
        }
    }
    /// A sinew from a to b, `pull` 0..1 how taut.
    fn cord(&mut self, a: P3, b: P3, wide: f32, pull: f32, seed: i32) {
        let way = less(b, a);
        let long = dot(way, way).sqrt();
        if long >= 0.1 && wide >= 0.02 {
            let own = [pull, seed as f32, 0., 0.];
            self.iron(Iron::Cord, aligned(part(a, b, 0.5), unit(way), seed as f32, long, wide, own))
        }
    }
}
fn from(o: &Mark, far: f32, left: f32) -> (f32, f32) {
    let (s, c) = o.yaw.sin_cos();
    (o.p[0] + s * far + c * left, o.p[2] + c * far - s * left)
}
const QUARTER: f32 = TAU * 0.25;
/// The steel foot: the ground cracks in even plates and hardly any dust.
pub fn stamp(s: &mut Storm, o: &Mark, a: f32) {
    let [x, _, z] = o.p;
    s.dust_wall([x, z], [0.8 * o.size, 1.7 * o.size], a, 9, 0.55 * o.size, o.seed);
    for i in 0..6 {
        let turn = i as f32 / 6. * TAU + o.yaw;
        let (dx, dz) = turned(turn, 1.55 * o.size);
        s.crust_cold(Stamp([x + dx, z + dz], o.size, QUARTER - turn), Life(a, 0.5), i)
    }
}
/// The other is dragged after it, with a little fire in the furrow.
pub fn drag(s: &mut Storm, o: &Mark, a: f32) {
    let [x, y, z] = o.p;
    if a < 0.1 {
        s.sear(x, z, 1., 0.5, 0.8, 0.7)
    }
    s.dust_wall([x, z], [0.5, 1.4], a, 5, 0.5, o.seed);
    s.sparkle([x, y + 0.3, z], a, Shower { size: 0.2, yaw: Some(o.yaw), ..shower(5, 5.) }, o.seed)
}
/// The fist stops dead; what it drove before it goes on down the strip and lays the grass flat.
pub fn jab(s: &mut Storm, o: &Mark, a: f32) {
    s.sparkle(o.p, a, Shower { yaw: Some(o.yaw), up: 0.35, ..shower(16, 24.) }, o.seed);
    if a > 1.2 {
        return;
    }
    let run = spent(a * 9.);
    for i in 0..46 {
        let j = o.seed + i * 3;
        let u = dice(j, 1);
        let (sn, cs) = (dice(j, 2) * TAU).sin_cos();
        let wide = (0.5 + 2.6 * u) * (0.35 + run);
        let (x, z) = from(o, 0.6 + 9. * u * run, cs * wide);
        let y = (o.p[1] - 2.6 * u + sn * wide * 0.8).max(s.floor(x, z) + 0.4);
        let tint = if i % 3 > 0 { CLOD } else { [0.34, 0.35, 0.38] };
        s.clod([x, y, z], 0.6 + 0.9 * u + a * 2.2, j, 0.24 + a * 0.6, tint)
    }
    if a <= 0.34 {
        // Air torn along the strip: pale threads that outrun the dust.
        for i in 0..16 {
            let j = o.seed + i * 5;
            let b = a - 0.09 * dice(j, 4);
            if b < 0. {
                continue;
            }
            let (sn, cs) = (dice(j, 1) * TAU).sin_cos();
            let wide = 0.7 + 1.9 * dice(j, 2);
            let head = 1. + 42. * b * (0.6 + 0.5 * dice(j, 3));
            let long = (1.5 + 5. * dice(j, 5)) * (1. - b * 3.).max(0.);
            let ((x, z), (bx, bz)) = (from(o, head, cs * wide), from(o, head - long, cs * wide * 0.7));
            let y = o.p[1] + sn * wide * 0.9 - head * 0.14;
            s.streak([bx, y + long * 0.14, bz], [x, y, z], 0.1 + 0.12 * dice(j, 6), [0.13, 0.17, 0.22])
        }
        for i in 0..5 {
            let (x, z) = from(o, 1. + i as f32 * 2.6, 0.);
            s.hurl([x, z], 1.5, a - i as f32 * 0.02, Fragments { n: 4, speed: 8., size: 1. }, o.seed + i * 40)
        }
    }
    for i in 0..18 {
        let side = if i % 2 > 0 { 1. } else { -1. };
        let (x, z) = from(o, -5.5 + (i >> 1) as f32 * 1.9, side * (1.6 + 1.5 * run));
        let turn = QUARTER - o.yaw - side * QUARTER * 2.;
        s.crust_cold(Stamp([x, z], 1.5 + 1.3 * dice(o.seed + i, 6), turn), Life(a - i as f32 * 0.01, 0.16), o.seed + i)
    }
}
/// The claw comes up out of the ground and takes the turf with it.
pub fn upheave(s: &mut Storm, o: &Mark, a: f32) {
    let (near, to) = (2., 13.);
    let (x, z) = from(o, (near + to) * 0.5, -1.2);
    s.scar(x, z, (to - near) * 1.15, TAU * 0.5 - o.yaw, o.seed, a / 6.);
    for i in 0..30 {
        let j = o.seed + i * 3;
        let u = (i / 5) as f32 / 6.;
        let b = a - 0.1 * u;
        if b <= 0. {
            continue;
        }
        let (x, z) = from(o, near + (to - near) * u + dice(j, 1) * 1.4, ((i % 5) - 2) as f32 * 1.05 - 1.);
        if i % 5 != 2 {
            let size = 2.2 + 3.6 * u * (0.6 + 0.6 * dice(j, 4));
            s.shard(Stamp([x, z], size, -QUARTER - o.yaw + dice(j, 2) - 0.5), Life(b, 0.24), 0.5, j)
        }
        if b < 1.3 {
            s.clod([x, s.floor(x, z) + 0.6 + b * 3., z], 1.2 + b * 2.3, j, 0.05 + b * 0.68, CLOD)
        }
    }
    for i in 0..4 {
        let f = i as f32;
        let (x, z) = from(o, near + 2. + f * 2.6, -1.);
        let b = a - 0.03 * f;
        s.hurl([x, z], 0.7, b, Fragments { n: 7, speed: 13. + 2.6 * f, size: 1.8 }, o.seed + i * 50);
        if b > 0. && b < 0.1 {
            s.sear(x, z, 1.5, 0.95, 0.9, 0.8)
        }
        let w = Curtain { x, z, rx: 0.7, rz: 1.9, yaw: o.yaw, high: 3. + 2.1 * f, out: 0.7, ..Curtain::default() };
        s.blaze(w, b, o.seed + i * 13)
    }
    let (x, z) = from(o, 8.2, 2.5);
    s.sparkle([x, s.floor(x, z) + 5., z], a, Shower { hot: 0.5, ..shower(34, 20.) }, o.seed)
}
/// Both fists: the ground bursts under them, with the fire that lies beneath.
pub fn hammer(s: &mut Storm, o: &Mark, a: f32) {
    let [x, y, z] = o.p;
    let k = o.size;
    if a < 0.1 {
        s.sear(x, z, 3.4 * k, 1., 0.9, 0.9)
    }
    s.hole(o, 1.5 * k, a / 5.);
    s.plates([x, z], 3. * k, a, 11, 3.7 * k, o.seed);
    s.plates([x, z], 5.4 * k, a - 0.06, 15, 2.5 * k, o.seed + 90);
    let ring =
        |r: f32, high: f32, out: f32| Curtain { x, z, rx: r * k, rz: r * k, high: high * k, out, ..Curtain::default() };
    s.blaze(ring(1.9, 7.5, 1.8), a, o.seed);
    s.blaze(ring(4.6, 3., 3.), a - 0.07, o.seed + 5);
    if a <= 0.4 {
        // The melt runs out along cracks from under the fists.
        for i in 0..7 {
            let j = o.seed + i;
            let r = k * (2.5 + 8. * sat(a / 0.3) * (0.6 + 0.5 * dice(j, 2)));
            let (dx, dz) = turned(o.yaw + i as f32 / 7. * TAU + 0.5 * dice(j, 1), r);
            s.sear(x + dx, z + dz, 0.85, 0.9, 0.9, 0.6)
        }
    }
    s.dust_wall([x, z], [2.4 * k, 6.2 * k], a, 26, 1.5, o.seed);
    s.hurl([x, z], 1.4, a, Fragments { n: 14, speed: 12. + 3. * k, size: 1.5 * k }, o.seed);
    s.throw_rock([x, z], a, Spray(22, 9. * k, 0.6, o.seed), 0.);
    s.sparkle([x, y + 1., z], a, shower(46, 22. * k), o.seed + 7)
}
/// The claw takes hold of the ground to swing him round: a trench full of sparks.
pub fn dig(s: &mut Storm, o: &Mark, a: f32) {
    // The sign lies at the claw itself, 4.4 m to his left.
    let (sn, cs) = o.yaw.sin_cos();
    let mid = (o.p[0] - sn, o.p[2] - cs);
    for i in 0..16 {
        let u = i as f32 / 15.;
        let b = a - 0.26 * u;
        if b <= 0. {
            continue;
        }
        let turn = o.yaw + TAU * 0.47 * u;
        let (x, z) = (mid.0 + turn.cos() * 4.6, mid.1 - turn.sin() * 4.6);
        if b < 0.1 {
            s.sear(x, z, 1.1, 0.9, 0.8, 0.8)
        }
        s.shard(Stamp([x, z], 1.2 + 1.5 * dice(o.seed + i, 1), -turn), Life(b, 0.2), 0.9, o.seed + i);
        let y = s.floor(x, z);
        if i % 3 == 0 {
            s.sparkle([x, y + 0.4, z], b, Shower { up: 0.9, ..shower(6, 13.) }, o.seed + i * 31)
        }
        s.clod([x, y + 0.5 + b * 1.6, z], 1.3 + b * 2.3, i, 0.05 + b * 0.6, CLOD)
    }
}
/// One pass of the ram: turf is thrown up on both sides behind him and stays torn.
pub fn dash(s: &mut Storm, o: &Mark, a: f32) {
    let (long, over) = (o.path[0], o.path[1]);
    let n = ((long * 0.8).ceil() as i32).min(24);
    for i in 0..n {
        let u = (i as f32 + 0.5) / n as f32;
        let b = a - over * u;
        if b <= 0. || b > 2.2 || o.cut.is_some_and(|t| over * u > t) {
            continue;
        }
        let j = o.seed + i * 7;
        for side in [-1, 1] {
            let f = side as f32;
            let (x, z) = from(o, long * u, f * (1.9 + 1.3 * spent(b * 7.) + 0.8 * dice(j, side + 3)));
            if i % 2 > 0 {
                let size = 2. + 1.1 * o.size * dice(j, 5);
                s.shard(Stamp([x, z], size, QUARTER - o.yaw - f * QUARTER * 2.), Life(b, 0.28), 0.4, j + side)
            }
            s.clod([x, s.floor(x, z) + 0.6 + b * 1.7, z], 1.3 + b * 2.4, j + side, 0.06 + b * 0.55, CLOD)
        }
        let (x, z) = from(o, long * u, 0.);
        if b < 0.1 {
            s.sear(x, z, 1.3 + 0.6 * dice(j, 7), 0.65, 0.8, 0.7)
        }
        if i % 3 == 0 {
            s.hurl([x, z], 1.5, b, Fragments { n: 4, speed: 7. + 2. * o.size, size: 1. }, j)
        }
    }
}
