//! A building sees the same from its spot until something is built, falls or burns nearby. Remember the bins.
//! Never saved: everything here can be found again from the board and the field.
use crate::model::P;
use std::collections::BTreeMap;

/// More spots than any match watches from. Night and weather change the reach of each, so old entries do pile up.
const ROOM: usize = 8192;
#[derive(Default)]
pub struct Glances {
    revision: u64,
    seen: BTreeMap<[u32; 4], Box<[u16]>>,
}
impl Glances {
    /// Whoever changes a cell without a new revision of the field calls this.
    pub fn forget(&mut self) {
        self.seen.clear()
    }
    /// Whether there is space for bodies too.
    pub(super) fn room(&self) -> bool {
        self.seen.len() < ROOM / 2
    }
    /// The bins lit from `p` as far as `radius`, looking out of the building `own`.
    pub(super) fn from(
        &mut self,
        revision: u64,
        (p, radius, own): (P, f32, u32),
        look: impl FnOnce() -> Vec<u16>,
    ) -> &[u16] {
        if self.revision != revision || self.seen.len() >= ROOM {
            self.revision = revision;
            self.seen.clear()
        }
        self.seen
            .entry([p.0.to_bits(), p.1.to_bits(), radius.to_bits(), own])
            .or_insert_with(|| look().into_boxed_slice())
    }
}
