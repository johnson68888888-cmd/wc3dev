//! The troops of the wider camp: which works to raise for them, whom to train against the defence that scouts saw, and
//! how they gather. The recipes are core:colony.factories, the training itself is `reinforce`.
use super::*;

/// What the musters remember between steps.
#[derive(Clone, Default, PartialEq, Serialize, Deserialize)]
pub(super) struct Muster {}
impl Growth<'_> {
    /// The next works to raise.
    pub(super) fn muster_site(&self) -> Option<Action> {
        None
    }
}
impl Sim {
    pub(super) fn muster_step(&mut self, _r: &Rules, _id: SeatId, _c: &mut Colony) {}
    pub(super) fn muster_orders(&mut self, _r: &Rules, _i: usize) {}
}
