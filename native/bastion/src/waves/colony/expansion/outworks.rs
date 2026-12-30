//! Walls, gates and guns round the nests, and the works that salvage, spread the rot, command and move troops. The
//! numbers of the guns are in the rows of their buildings.
use super::*;

/// What the outworks remember between steps.
#[derive(Clone, Default, PartialEq, Serialize, Deserialize)]
pub(super) struct Outworks {}
impl Growth<'_> {
    /// The next of the outworks to raise.
    pub(super) fn outworks_site(&self) -> Option<Action> {
        None
    }
}
impl Sim {
    pub(super) fn outworks_step(&mut self, _r: &Rules, _id: SeatId, _c: &mut Colony) {}
    pub(super) fn outworks_orders(&mut self, _r: &Rules, _i: usize) {}
}
