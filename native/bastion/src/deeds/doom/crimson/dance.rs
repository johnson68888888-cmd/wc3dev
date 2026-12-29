//! The awakened widow's attack dimensions and path through the dance.
use super::*;
pub mod rip {
    pub const REACH: f32 = 17.;
    pub const FAN: f32 = 1.;
    pub const SHARE: f32 = 0.45;
    pub const RUNS: f32 = 10.;
    pub const LEAVES: f32 = 9.;
    pub const LONG: f32 = 26.;
    pub const HALF: f32 = 4.6;
    pub const CROSS: f32 = 0.9;
    pub const WAIT: f32 = 0.24;
    pub const ERUPTS: f32 = 0.7;
}
pub mod lance {
    pub const FAR: f32 = 38.;
    pub const FLIGHT: f32 = 0.13;
    pub const HALF: f32 = 2.6;
    pub const SHARE: f32 = 1.5;
    pub const R: f32 = 8.5;
    pub const BLOOMS: f32 = 0.34;
    pub const FOREST: f32 = 1.;
}
pub mod swarm {
    pub const FROM: f32 = 0.32;
    pub const TO: f32 = 1.38;
    pub const LONG: f32 = 33.;
    pub const HALF: f32 = 5.;
    pub const SHARE: f32 = 0.75;
    pub const HEALS: f32 = 0.5;
    pub const R: f32 = 8.;
    pub const BURST: f32 = 0.9;
}
pub mod puppets {
    pub const REACH: f32 = 25.;
    pub const FAN: f32 = 1.2;
    pub const MOST: usize = 18;
    pub const HIGH: f32 = 2.6;
    pub const SIPS: i32 = 5;
    pub const SHARE: f32 = 0.2;
    pub const HEALS: f32 = 0.5;
    pub const HEAP: f32 = 12.;
    pub const DRAWS: [f32; 2] = [0.85, 1.76];
    pub const R: f32 = 6.5;
    pub const CRUSH: f32 = 1.5;
}
/// Where she is in the dance is a function of the time alone, so the fight, her body and the ribbon behind her sword
/// always agree.
pub mod waltz {
    use super::*;
    use std::f32::consts::{PI, TAU};
    pub const R: f32 = 26.;
    /// Seconds of the clip: the floor is shown, time stands, she dances and ends, time runs on.
    pub const LAYS: f32 = 0.4;
    pub const STOPS: f32 = 0.8;
    pub const DANCES: f32 = 0.9;
    pub const ENDS: f32 = 1.55;
    pub const RUNS: f32 = 3.16;
    /// She snaps her fingers, and the cuts that go through all of them after it: `CUT` of a blow, but never the last of
    /// a life, which is for the end.
    pub const SNAP: f32 = 2.72;
    pub const STRIKES: [f32; 6] = [0.02, 0.11, 0.19, 0.26, 0.32, 0.37];
    pub const CUT: f32 = 0.35;
    pub const SPARES: f32 = 0.2;
    pub const SHARE: f32 = 2.5;
    /// Where the sword's point is while she dances: metres ahead of her, up, and to her right.
    pub const TIP: P3 = [-5.4, 10., 13.9];
    type P3 = [f32; 3];
    /// Second, turn about the middle, metres from it (the first two are shares of the way she has to come), and how far
    /// she has turned herself.
    const STEPS: [[f32; 4]; 6] = [
        [0.9, PI, 1., 0.],
        [1.05, PI - 0.22, 0.45, -0.3],
        [1.17, PI - 1.1, 9., -1.7],
        [1.29, PI - 2.2, 10., -4.2],
        [1.41, 0.12, 20., -5.9],
        [1.55, 0., 30., -TAU],
    ];
    /// The dance about (x, z), begun at (fx, fz).
    #[derive(Clone, Copy)]
    pub struct Floor {
        pub x: f32,
        pub z: f32,
        pub fx: f32,
        pub fz: f32,
    }
    /// A smooth way through the steps; it stands still at both ends.
    fn between(t: f32, of: impl Fn(usize) -> f32) -> f32 {
        let last = STEPS.len() - 1;
        let at = t.clamp(STEPS[0][0], STEPS[last][0]);
        let k = (0..last).rev().find(|&k| STEPS[k][0] <= at).unwrap_or(0);
        let span = STEPS[k + 1][0] - STEPS[k][0];
        let u = (at - STEPS[k][0]) / span;
        let slope = |i: usize| {
            if i == 0 || i == last { 0. } else { (of(i + 1) - of(i - 1)) / (STEPS[i + 1][0] - STEPS[i - 1][0]) }
        };
        let (a, b, p, q) = (of(k), of(k + 1), slope(k) * span, slope(k + 1) * span);
        a + u * (p + u * (3. * (b - a) - 2. * p - q + u * (2. * (a - b) + p + q)))
    }
    impl Floor {
        /// Her place and turn at second `t`.
        pub fn dance(&self, t: f32) -> (f32, f32, f32) {
            let (dx, dz) = (self.x - self.fx, self.z - self.fz);
            let (yaw, begins) = (math::atan2(dx, dz), math::hypot(dx, dz));
            let r = between(t, |k| if k < 2 { STEPS[k][2] * begins } else { STEPS[k][2] });
            let (s, c) = math::sin_cos(yaw + between(t, |k| STEPS[k][1]));
            (self.x + s * r, self.z + c * r, yaw + between(t, |k| STEPS[k][3]))
        }
        /// The sword's point, its height above the ground.
        pub fn tip(&self, t: f32) -> P3 {
            let (x, z, yaw) = self.dance(t);
            let (s, c) = math::sin_cos(yaw);
            let [ahead, up, right] = TIP;
            [x + s * ahead - c * right, up, z + c * ahead + s * right]
        }
        /// The second at which the ribbon comes closest to (px, pz).
        pub fn slice(&self, px: f32, pz: f32) -> f32 {
            let mut best = (f32::MAX, ENDS);
            for i in 0..53 {
                let t = DANCES + 0.12 + i as f32 * 0.01;
                let [x, _, z] = self.tip(t);
                let (hx, hz, _) = self.dance(t);
                let d = math::hypot(x - px, z - pz).min(math::hypot(hx - px, hz - pz));
                if d < best.0 {
                    best = (d, t)
                }
            }
            best.1
        }
    }
}
