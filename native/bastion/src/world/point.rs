//! World coordinates, grid conversion and distances.
use super::*;
use crate::math;
use serde::{Deserialize, Serialize};
#[derive(Clone, Copy, Debug, Default, Serialize, Deserialize, PartialEq)]
pub struct P(pub f32, pub f32);
impl P {
    #[inline]
    pub fn dist2(self, v: P) -> f32 {
        math::square(self.0 - v.0) + math::square(self.1 - v.1)
    }
    #[inline]
    pub fn offset(self, x: f32, z: f32) -> Self {
        Self(self.0 + x, self.1 + z)
    }
    #[inline]
    pub fn inside(self) -> bool {
        self.0.abs() < EDGE && self.1.abs() < EDGE
    }
    #[inline]
    pub fn cell(self) -> usize {
        let index = |a: f32| ((a + EDGE) as u32 as usize).min(SIDE - 1);
        index(self.0) + index(self.1) * SIDE
    }
    #[inline]
    pub fn center(i: usize) -> Self {
        P((i % SIDE) as f32 - EDGE + 0.5, (i / SIDE) as f32 - EDGE + 0.5)
    }
    pub fn along(self, yaw: f32, d: f32) -> Self {
        self.offset(math::sin(yaw) * d, math::cos(yaw) * d)
    }
    /// How far `q` lies from the straight way to `p`.
    pub fn to_segment(self, p: P, q: P) -> f32 {
        let (dx, dz) = (p.0 - self.0, p.1 - self.1);
        let t = ((q.0 - self.0) * dx + (q.1 - self.1) * dz) / (dx * dx + dz * dz).max(0.001);
        let t = t.clamp(0., 1.);
        math::sqrt(q.dist2(self.offset(dx * t, dz * t)))
    }
    pub fn aim(self, p: P) -> f32 {
        math::atan2(p.0 - self.0, p.1 - self.1)
    }
}
