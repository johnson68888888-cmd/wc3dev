//! Surfaces only the leaders' great moves need. Each has its own shader in client/deeds/lords.gd, in this order.
use super::kit::{Kit, Pool};
use crate::deeds::show::{
    ink::place,
    storm::{Figure, P3, card, mul, spun, unit},
};

#[derive(Clone, Copy)]
pub enum Vision {
    /// Dusk over the ground between a leader and his mark.
    Veil,
    Sky,
    Floor,
    Shell,
    /// Silk, and the ground it soaks.
    Silk,
    Stain,
    /// The dragon's vortex: burnt ground, the cut in the air, the heart, its end, souls and the bent light round it.
    Scar,
    Rift,
    Orb,
    Rupture,
    Ghost,
    Lens,
    /// Clock face, rim, weights and the field where time stops.
    Dial,
    Hours,
    Gem,
    Still,
    /// Blood thrown up in a ring, blood in flight, ribs, and the bell of the last night.
    Crown,
    Clot,
    Rib,
    Bell,
    /// The eye over a dying king.
    Doom,
    /// Sheaves of flame out of the ground: rows of `card`.
    Flame,
}
pub const VISIONS: usize = 22;
const ROOM: [usize; VISIONS] = [3, 3, 3, 3, 8800, 3, 3, 3, 3, 3, 23, 1, 6, 3, 220, 1, 14, 640, 80, 2, 3, 200];
/// Height of the baked wraith, and its pose at the start of her cast and how many follow.
const WRAITH: f32 = 0.9767;
const CAST: (f32, f32) = (112., 31.);
/// The colours the dusk leaves.
#[derive(Clone, Copy)]
pub enum Veil {
    Sun,
    Soul,
    Blood,
}
pub fn pools() -> [Pool; VISIONS] {
    ROOM.map(Pool::new)
}
impl Kit {
    pub fn vision(&mut self, of: Vision, row: [f32; 8]) {
        let [a, b, c, d, e, f, g, h] = row;
        self.visions[of as usize].push([a, b, c, d, e, f, g, h, 0., 0., 0., 0., 0., 0., 0., 0.])
    }
    pub fn veil(&mut self, of: Veil, from: P3, to: P3, r: f32, clock: f32, power: f32) {
        if power > 0.0001 {
            self.vision(Vision::Veil, [from[0], from[2], to[0], to[2], r, clock, power, of as i32 as f32])
        }
    }
    /// The eye of doom, `r` wide and `open` of the way open.
    pub fn doom(&mut self, p: P3, r: f32, open: f32) {
        if r > 0.05 {
            self.vision(Vision::Doom, [p[0], p[1], p[2], r, open, 0., 0., 0.])
        }
    }
    /// A soul in the shape of a wraith, `high` metres tall and drawn out `long` times, at share `t` of her cry.
    pub fn ghost(&mut self, p: P3, high: f32, long: f32, turned: P3, t: f32) {
        if high >= 0.03 {
            let s = high / WRAITH;
            let [x, y, z] = spun([s, s * long, s], turned[0], turned[1], turned[2]);
            // Bodies are baked looking along x.
            let row = place(p, z, y, mul(x, -1.), [CAST.0 + CAST.1 * t.clamp(0., 0.999), 0., 0., 0.]);
            self.visions[Vision::Ghost as usize].push(row)
        }
    }
    /// A sheaf of flame standing on `p` along `way`, `heat` 0..1.
    pub fn sheaf(&mut self, p: P3, [high, wide]: [f32; 2], way: P3, seed: f32, heat: f32) {
        if high > 0.06 && heat > 0.02 {
            self.visions[Vision::Flame as usize].push(card(p, wide, unit(way), high, seed, [0.; 3], heat))
        }
    }
    /// The strongest shake of the frame: where, and how hard.
    pub fn jolt(&mut self, hit: P3) {
        if hit[2] > self.shake[2] {
            self.shake = hit
        }
    }
    /// The weapon of `fig` once more as fire, grown about `head`.
    pub fn shell(&mut self, fig: &Figure, head: P3, power: f32) {
        let k = 1. + power * 0.91;
        let mut row = fig.frame();
        for (i, (v, p)) in head.iter().zip(fig.p).enumerate() {
            for j in 0..3 {
                row[i * 4 + j] *= k
            }
            row[i * 4 + 3] = k * p + (1. - k) * v
        }
        // Its head seen from the body, in steps of 1/128 m.
        let part = |i: usize| ((head[i] - fig.p[i] + 16.) * 128.).round().clamp(0., 4095.);
        (row[12], row[13], row[14], row[15]) = (fig.key(), power, part(0) * 4096. + part(1), part(2));
        self.visions[Vision::Shell as usize].push(row)
    }
}
