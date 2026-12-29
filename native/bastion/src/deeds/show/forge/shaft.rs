//! Layers of a single beam and evenly spaced samples along its wake.
use super::*;

pub(in crate::deeds::show) struct Shaft<'a> {
    s: &'a mut Storm,
    from: P3,
    to: P3,
}
impl Storm {
    pub(in crate::deeds::show) fn shaft(&mut self, from: P3, to: P3) -> Shaft<'_> {
        Shaft { s: self, from, to }
    }
}
impl Shaft<'_> {
    pub(in crate::deeds::show) fn layer(self, width: f32, tint: Hue, seed: f32, age: f32) -> Self {
        self.s.beam(self.from, self.to, width, tint, seed, age);
        self
    }
}
pub(super) fn midpoints(count: i32) -> impl Iterator<Item = (i32, f32)> {
    (0..count).map(move |k| (k, (k as f32 + 0.5) / count as f32))
}
