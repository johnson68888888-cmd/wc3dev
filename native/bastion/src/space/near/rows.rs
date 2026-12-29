//! Direct rows for local body IDs, with bounded storage for sparse and long-running matches.
use super::MAX_BODIES;

pub(super) struct Rows {
    direct: Vec<usize>,
    older: Vec<(u32, usize)>,
    start: u32,
}
const EMPTY: usize = usize::MAX;
impl Default for Rows {
    fn default() -> Self {
        Self { direct: Vec::with_capacity(MAX_BODIES), older: Vec::with_capacity(MAX_BODIES), start: 0 }
    }
}
impl Rows {
    pub(super) fn reset(&mut self, last: u32) {
        // IDs normally follow spawn order. A loaded game may use any part of the u32 range.
        self.start = last.saturating_sub(MAX_BODIES as u32 - 1);
        self.direct.clear();
        self.direct.resize((last - self.start) as usize + 1, EMPTY);
        self.older.clear();
    }
    pub(super) fn insert(&mut self, id: u32, row: usize) {
        if let Some(slot) = self.direct.get_mut(id.wrapping_sub(self.start) as usize) {
            *slot = row;
        } else {
            self.older.push((id, row));
        }
    }
    pub(super) fn finish(&mut self) {
        self.older.sort_unstable_by_key(|pair| pair.0)
    }
    #[inline]
    pub(super) fn get(&self, id: u32) -> Option<&usize> {
        if let Some(row) = self.direct.get(id.wrapping_sub(self.start) as usize) {
            return (*row != EMPTY).then_some(row);
        }
        let i = self.older.binary_search_by_key(&id, |pair| pair.0).ok()?;
        Some(&self.older[i].1)
    }
}

#[test]
fn lookup_handles_gaps_reordering_and_a_high_id_after_restore() {
    let mut rows = Rows::default();
    for end in [u32::MAX - 1, 9] {
        rows.reset(end);
        rows.insert(7, 0);
        rows.insert(2, 1);
        rows.insert(end, 2);
        rows.finish();
        assert_eq!(rows.get(7), Some(&0));
        assert_eq!(rows.get(2), Some(&1));
        assert_eq!(rows.get(5), None);
        assert_eq!(rows.get(end), Some(&2));
        assert_eq!(rows.get(u32::MAX), None);
    }
    assert_eq!(rows.get(u32::MAX - 1), None);
}
