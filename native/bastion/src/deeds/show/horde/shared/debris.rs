//! Rising plates, flying rocks and solid relics that keep their ground colours.
use super::*;

use crate::deeds::show::{doom, glide};
impl Storm {
    /// A plate of the world's crust at (x, z), its broad side towards `turn`: it stands, topples outwards, goes under.
    #[allow(clippy::too_many_arguments)]
    pub fn crust(&mut self, x: f32, z: f32, turn: f32, a: f32, size: f32, seed: i32, stands: f32) {
        self.shard(x, z, turn, [a, size, stands, 0.35], seed)
    }
    /// The same with no fire under it.
    #[allow(clippy::too_many_arguments)]
    pub fn crust_cold(&mut self, x: f32, z: f32, turn: f32, a: f32, size: f32, seed: i32, stands: f32) {
        self.shard(x, z, turn, [a, size, stands, 0.], seed)
    }
    pub fn shard(&mut self, x: f32, z: f32, turn: f32, [a, size, stands, hot]: [f32; 4], seed: i32) {
        if a <= 0. || a > stands + 1.9 {
            return;
        }
        let up = out3(a * 15.);
        let hop = 0.35 * size * (std::f32::consts::PI * way(a, 0., 0.32)).sin();
        let fall = way(a, stands, stands + 0.34).powi(2);
        let tip = 0.12 + 0.3 * dice(seed, 1) + (1.25 - 0.2 * dice(seed, 2)) * fall;
        let ((d, c), (sn, cs)) = (turn.sin_cos(), tip.sin_cos());
        let top = [c * sn, cs, d * sn];
        let under = size * (0.55 * (1. - up) + 0.6 * way(a, stands + 0.7, stands + 1.9).powi(2));
        let p = [x, self.floor(x, z) + hop * (1. - fall) - under, z];
        let heat = hot * (-a * 1.2).exp();
        self.from(x, z, seed);
        self.pose(Relic::Slab, add(p, mul(top, size * 0.17)), [c * cs, -sn, d * cs], top, size, heat);
        self.shed(x, z, a, size, seed)
    }
    /// What runs off a slab as it stands up: crumbs of the same ground and the dry dust of it.
    fn shed(&mut self, x: f32, z: f32, a: f32, size: f32, seed: i32) {
        if a > 1. || size < 1.2 {
            return;
        }
        for i in 0..3 {
            let j = seed + i * 53;
            let (d, c) = (dice(j, 61) * TAU).sin_cos();
            let far = size * 0.3 * dice(j, 62) + (0.8 + 1.8 * dice(j, 63)) * a;
            let (px, pz) = (x + c * far, z + d * far);
            let up = size * (0.45 + 0.4 * dice(j, 64)) + (3. + 3. * dice(j, 65)) * a - 0.5 * PULL * a * a;
            let big = size * (0.07 + 0.11 * dice(j, 66).powi(2)) * (1. - way(a, 0.8, 1.));
            let p = [px, self.floor(px, pz) + up.max(big * 0.2), pz];
            let turn = a.min(0.7) * (4. + 6. * dice(j, 67));
            self.from(x + c, z + d, j);
            self.rubble(Relic::Rock, p, [big; 3], turn + d, turn, c, 0.)
        }
        if a < 0.8 && seed % 2 == 0 {
            let p = [x, self.floor(x, z) + size * (0.55 - 0.5 * a), z];
            self.puff(p, size * (0.5 + 0.7 * a), seed, 0.2 + a, DUST)
        }
    }
    /// What it leaves on the ground between two radii: current, melt, and soot.
    #[allow(clippy::too_many_arguments)]
    pub fn scorch(&mut self, x: f32, z: f32, r: f32, volt: f32, melt: f32, gain: f32, soot: f32) {
        self.field.mark(x, z, [0., r], [volt, soot, melt], gain)
    }
    /// The next solid piece came out of the ground at (x, z). It keeps that paint and its own shape wherever it flies.
    pub fn from(&mut self, x: f32, z: f32, seed: i32) {
        self.torn = Some([x * self.lens, z * self.lens, seed.rem_euclid(997) as f32])
    }
    fn piece(&mut self, kind: Relic, mut row: [f32; 16]) {
        if self.loam && matches!(kind, Relic::Rock | Relic::Crust | Relic::Slab | Relic::Block) {
            self.torn = None;
            return doom::torn_ground(self, kind, &row);
        }
        if !matches!(kind, Relic::Feather | Relic::Blade | Relic::Ring | Relic::Sword | Relic::Claw) {
            let [x, z, seed] = self.torn.take().unwrap_or([row[3] * self.lens, row[11] * self.lens, 0.]);
            row[13..].copy_from_slice(&[x, z, seed])
        }
        let list = &mut self.relics[kind as usize];
        if list.len() < ROOM[kind as usize] {
            list.push(row)
        }
    }
    /// A loose rock or a slab of the floor: size along its own axes, turned, pitched and rolled.
    #[allow(clippy::too_many_arguments)]
    pub fn rubble(&mut self, kind: Relic, p: P3, size: P3, yaw: f32, pitch: f32, roll: f32, heat: f32) {
        if size[0] <= 0.01 {
            return self.torn = None;
        }
        self.piece(kind, spun_row(p, size, yaw, pitch, roll, [heat, 0., 0., 0.]))
    }
    /// A solid piece with its middle at `p`, its length along `dir`, turned `spin` about it.
    #[allow(clippy::too_many_arguments)]
    pub fn put(&mut self, kind: Relic, p: P3, dir: P3, spin: f32, long: f32, wide: f32, heat: f32) {
        if long < 0.02 || wide < 0.02 {
            return self.torn = None;
        }
        self.piece(kind, aligned(p, dir, spin, long, wide, [heat, 0., 0., 0.]))
    }
    /// A solid piece looking along `fwd` with its top towards `up`.
    pub fn pose(&mut self, kind: Relic, p: P3, fwd: P3, up: P3, size: f32, heat: f32) {
        self.mirror(kind, p, fwd, up, size, heat, 1.)
    }
    /// The same for the left hand when `hand` is -1.
    #[allow(clippy::too_many_arguments)]
    pub fn mirror(&mut self, kind: Relic, p: P3, fwd: P3, up: P3, size: f32, heat: f32, hand: f32) {
        if size < 0.02 {
            self.torn = None
        } else {
            let x = mul(cross(up, fwd), hand);
            self.piece(kind, place(p, mul(x, size), mul(up, size), mul(fwd, size), [heat, 0., 0., 0.]))
        }
    }
    /// Loose rock thrown from (x, z), up to `out` m/s. It lands, rolls out and sinks.
    #[allow(clippy::too_many_arguments)]
    pub fn throw_rock(&mut self, x: f32, z: f32, a: f32, n: i32, size: f32, out: f32, k: i32, heat: f32) {
        if a <= 0. || a > 1.7 {
            return;
        }
        for i in 0..n {
            let j = i + k * 31;
            let turn = i as f32 * 2.4 + k as f32;
            let speed = out * (0.35 + 0.65 * dice(j, 11));
            let lift = 4.6 + 5.4 * dice(j, 12);
            let air = 2. * lift / PULL;
            let t = a.min(air);
            let far = speed * (t + (a - air).clamp(0., 0.3) * 0.5);
            let (c, d) = (turn.cos(), turn.sin());
            let (wx, wz) = (x + c * far, z + d * far);
            let gone = glide((a - 1.15) / 0.5);
            let s = size * (0.3 + 0.7 * dice(j, 13).powi(2)) * (1. - gone);
            let spin = t * (5. + 6. * dice(i, 14));
            let y = self.floor(wx, wz) + lift * t - 0.5 * PULL * t * t;
            self.from(x + c * 0.5, z + d * 0.5, j);
            self.rubble(Relic::Rock, [wx, y, wz], [s; 3], turn, spin, spin * 0.7, heat * (1. - a * 0.8))
        }
    }
    /// Sparks from the same place, faster and lighter than the rock.
    pub fn throw_sparks(&mut self, x: f32, z: f32, a: f32, n: i32, out: f32, k: i32) {
        if a <= 0. || a > 1.1 {
            return;
        }
        for i in 0..n {
            let j = i + k * 17;
            let turn = i as f32 * 2.4 + k as f32;
            let life = 0.45 + 0.6 * dice(j, 21);
            if a > life {
                continue;
            }
            let r = out * (0.3 + 0.7 * dice(j, 22)) * a * (1. - 0.35 * a);
            let h = (5. + 8. * dice(j, 23)) * a - 0.5 * PULL * a * a;
            let (wx, wz) = (x + turn.cos() * r, z + turn.sin() * r);
            self.spark([wx, self.floor(wx, wz) + h.max(0.05), wz], 0.1, 4. * (1. - a / life), 0.75 - a * 0.5, 1.6)
        }
    }
    /// A plate of ground heaved up on edge at (x, z), leaning away along `turn`. It drops back and sinks.
    #[allow(clippy::too_many_arguments)]
    pub fn plate(&mut self, x: f32, z: f32, turn: f32, a: f32, big: f32, seed: i32, heat: f32) {
        if a <= 0. || a > 2.2 {
            return;
        }
        let up = (a / 0.07).min(1.);
        let sink = (a - 1.2).max(0.) * 1.4;
        let tip = 0.25 + 0.95 * (-a * 2.1).exp() + 0.25 * dice(seed, 9);
        let hop = (0.16 * ((a / 0.34).min(1.) * std::f32::consts::PI).sin()).max(0.) * big;
        let y = self.floor(x, z) + 0.02 * up + hop - sink;
        let size = [big * up, 1.1, big * 1.25];
        self.from(x, z, seed);
        self.rubble(Relic::Crust, [x, y, z], size, -turn, 0., tip, heat * (-a * 1.6).exp())
    }
}
