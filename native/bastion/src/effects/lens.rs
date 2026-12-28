//! Borrow the same height and sight samples the frame displays, without looking up a live unit.
use super::*;
use crate::world::{ARENA, Board};
pub(crate) struct Lens<'a> {
    pub board: Option<&'a Board>,
    pub heights: &'a [f32],
    pub fog: &'a [u8],
    pub bins: usize,
    /// Seats the viewer fights, one bit each.
    pub foes: u32,
    pub seat: crate::model::SeatId,
}
impl Lens<'_> {
    pub fn lit(&self, p: P) -> bool {
        crate::world::vision::shade(p, self.board.map_or(ARENA, |b| b.n), self.bins, self.fog) == 255
    }
    pub fn height(&self, p: P) -> f32 {
        self.board.map_or_else(|| crate::world::flat_height(self.heights, p), |b| b.sample(p))
    }
}
impl<'a> From<&'a crate::game::Sim> for Lens<'a> {
    fn from(g: &'a crate::game::Sim) -> Self {
        let eyes = &g.s.seats[g.s.acting].eyes;
        Self {
            board: g.board.as_deref(),
            heights: &g.terrain,
            fog: &eyes.mask,
            bins: eyes.n,
            foes: g.s.foes(),
            seat: g.s.acting,
        }
    }
}
