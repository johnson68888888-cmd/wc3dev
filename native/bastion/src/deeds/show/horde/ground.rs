//! The ground itself under the horde's great blows: plates that open and sink back flush, and lumps torn out of it.
use super::{
    super::{
        dice, sod,
        storm::{P3, TAU, add, mul, spun},
    },
    kit::*,
};

/// How a wave of opening plates runs: seconds from now, metres a second, seconds they stand, fire under them, blood on
/// them, and radians the greatest opens.
#[derive(Clone, Copy)]
pub struct Wave {
    pub age: f32,
    pub pace: f32,
    pub hold: f32,
    pub heat: f32,
    pub wet: f32,
    pub tip: f32,
}
/// How far a piece stands open `own` seconds after the wave reached it: thrown up, rocking, resting, sinking back.
pub fn swing(own: f32, hold: f32) -> f32 {
    if own <= 0. {
        return 0.;
    }
    let up = 1. - (1. - (own / 0.13).min(1.)).powi(2);
    let rock = 0.24 * (-6.5 * own).exp() * (own * 19.).cos();
    (up * (0.84 + rock) * (1. - ease((own - hold) / 0.8))).max(0.)
}

pub struct Chunks {
    pub count: i32,
    pub power: f32,
    pub size: f32,
    pub seed: i32,
    pub wet: f32,
}
pub struct DustRing {
    pub count: i32,
    pub size: f32,
    pub tint: Hue,
    pub seed: i32,
}
impl Kit {
    /// One plate at (x, z) opened by `tip` about its edge on the side `away`.
    pub fn plate(
        &mut self,
        [x, z]: [f32; 2],
        away: f32,
        size: [f32; 2],
        [tip, hop]: [f32; 2],
        seed: i32,
        [heat, wet]: [f32; 2],
    ) {
        if tip.abs() < 0.012 {
            return;
        }
        let land = self.heights.clone();
        let piece = sod::Piece { seed, heat, wet, ..Default::default() };
        let thick = 0.12 + 0.2 * size[1];
        let floor = |x: f32, z: f32| land.floor(x, z);
        sod::lift(&mut self.sods, &floor, [x, z], away, size, thick, tip, hop - 0.012, piece)
    }
    /// `n` plates between `from` and `r` metres round `p` that open as the wave reaches them. The great ones lie near.
    pub fn heave(&mut self, p: P3, [from, r]: [f32; 2], n: i32, size: f32, w: Wave, seed: i32) {
        for i in 0..self.many(n, n / 2) {
            let id = i + seed * 61;
            let share = (i as f32 + 0.6 * dice(id, 1)) / n as f32;
            let far = (from * from + (r * r - from * from) * share).sqrt();
            let turn = i as f32 * 2.39996 + 0.5 * dice(id, 2);
            let own = w.age - far / w.pace - 0.05 * dice(id, 3);
            let open = swing(own, w.hold * (0.75 + 0.5 * dice(id, 4)));
            if open <= 0. {
                continue;
            }
            let big = size * (1.15 - 0.5 * far / r) * (0.6 + 0.7 * dice(id, 5).powi(2));
            let shape = [big * (0.95 + 0.4 * dice(id, 6)), big * (0.75 + 0.3 * dice(id, 7))];
            let hop = if own < 0.22 { 1.1 * own * (1. - own / 0.22) * big } else { 0. };
            let tip = w.tip * (0.45 + 0.6 * dice(id, 8)) * open;
            let away = turn + (dice(id, 9) - 0.5) * 0.9;
            let heat = w.heat * (-2.2 * own).exp();
            self.plate([p[0] + turn.sin() * far, p[2] + turn.cos() * far], away, shape, [tip, hop], id, [heat, w.wet])
        }
    }
    /// A lump that lay at `rest` and is at `p` now.
    pub fn lump(&mut self, p: P3, rest: P3, size: f32, turned: P3, seed: i32, [heat, wet]: [f32; 2]) {
        if size > 0.02 {
            let [x, y, z] = spun([size, size * 0.85, size * 0.8], turned[0], turned[1], turned[2]);
            let o = sod::Piece { rest: [rest[0], rest[2]], yaw: 0., seed, heat, wet };
            sod::put(&mut self.sods, p, [x, y, z], o, 1.)
        }
    }
    /// Lumps thrown out of a place: many crumbs and a few great ones, which land, roll and go under.
    pub fn hurl(&mut self, p: P3, r: f32, age: f32, chunks: Chunks) {
        let Chunks { count: n, power, size, seed, wet } = chunks;
        const PULL: f32 = 13.;
        if !(0. ..3.4).contains(&age) {
            return;
        }
        for i in 0..self.many(n, n / 2) {
            let id = i + seed * 37;
            let turn = i as f32 * 2.39996 + dice(id, 11);
            let from = add(p, mul([turn.sin(), 0., turn.cos()], r * dice(id, 12).sqrt()));
            let lift = power * (0.45 + 0.75 * dice(id, 13));
            let far = power * (0.12 + 0.5 * dice(id, 14));
            let air = 2. * lift / PULL;
            let t = age.min(air);
            let roll = (age - air).clamp(0., 0.3) * (1.6 - (age - air).clamp(0., 0.3) * 2.6);
            let run = far * (t + roll * 0.5);
            let (x, z) = (from[0] + turn.sin() * run, from[2] + turn.cos() * run);
            let big = size * (0.16 + 0.84 * dice(id, 15).powi(4));
            let left = 1. - ease((age - air - 0.9 - 0.7 * dice(id, 16)) / 0.6);
            let y = self.floor(x, z) + lift * t - 0.5 * PULL * t * t + big * 0.35 * left;
            let spin = (t + roll) * (4. + 7. * dice(id, 17));
            self.lump([x, y, z], from, big * left, [turn, spin, spin * 0.6], id, [0., wet])
        }
    }
    /// Dust that keeps low, runs out from `from` to `to` metres and stays behind, no two banks alike.
    pub fn skirt(&mut self, p: P3, [from, to]: [f32; 2], age: f32, dust: DustRing) {
        let DustRing { count: n, size, tint: c, seed } = dust;
        for i in 0..self.many(n, n / 2) {
            let id = i + seed * 41;
            let own = age - 0.09 * dice(id, 21);
            let life = 0.9 + 0.8 * dice(id, 22);
            if own <= 0. || own >= life {
                continue;
            }
            let turn = (i as f32 + 1.2 * dice(id, 23)) / n as f32 * TAU;
            let far = from + (to - from) * (0.35 + 0.65 * dice(id, 24)) * (1. - (-6. * own).exp());
            let u = own / life;
            let q = self.around(p, turn, far, size * 0.22 + 0.5 * u * dice(id, 25));
            self.dust(q, size * (0.55 + 0.6 * dice(id, 26) + 0.9 * u), id as f32, 0.05 + 0.95 * u, c)
        }
    }
}
