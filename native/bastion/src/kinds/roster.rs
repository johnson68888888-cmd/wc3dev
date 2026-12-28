//! Rows of a book with a direct way from a kind to its row. The rules and the picture ask for every body in every
//! step whether it has a book of its own, so walking the rows costs more than all that follows from the answer.
use super::UnitKind;
use serde::Deserialize;
use std::ops::Deref;

/// A row says whom it stands for. Where two name the same kind the first one counts.
pub trait Plays {
    fn kinds(&self) -> impl Iterator<Item = UnitKind>;
}
const NOBODY: u8 = u8::MAX;
#[derive(Clone, Deserialize)]
#[serde(from = "Vec<T>", bound = "T: Plays + Deserialize<'de>")]
pub struct Roster<T> {
    rows: Vec<T>,
    /// By kind. It ends with the last kind that has a row.
    places: Vec<u8>,
}
impl<T: Plays> From<Vec<T>> for Roster<T> {
    fn from(rows: Vec<T>) -> Self {
        assert!(rows.len() < NOBODY as usize, "a book of {} rows", rows.len());
        let mut places = vec![];
        for (i, row) in rows.iter().enumerate() {
            for k in row.kinds().map(UnitKind::index) {
                if places.len() <= k {
                    places.resize(k + 1, NOBODY)
                }
                if places[k] == NOBODY {
                    places[k] = i as u8
                }
            }
        }
        Self { rows, places }
    }
}
impl<T> Roster<T> {
    #[inline]
    pub fn place(&self, k: UnitKind) -> Option<usize> {
        self.places.get(k.index()).filter(|&&i| i != NOBODY).map(|&i| i as usize)
    }
    #[inline]
    pub fn of(&self, k: UnitKind) -> Option<&T> {
        self.place(k).map(|i| &self.rows[i])
    }
}
#[cfg(test)]
impl<T: Plays> Roster<T> {
    pub fn retain(&mut self, keep: impl FnMut(&T) -> bool) {
        let mut rows = std::mem::take(&mut self.rows);
        rows.retain(keep);
        *self = rows.into()
    }
}
impl<T> Deref for Roster<T> {
    type Target = [T];
    fn deref(&self) -> &[T] {
        &self.rows
    }
}
impl<'a, T> IntoIterator for &'a Roster<T> {
    type Item = &'a T;
    type IntoIter = std::slice::Iter<'a, T>;
    fn into_iter(self) -> Self::IntoIter {
        self.rows.iter()
    }
}
#[test]
fn every_book_finds_the_first_row_of_a_kind() {
    fn check<T: Plays>(r: &crate::model::Rules, book: &Roster<T>) {
        for k in (0..r.units.len()).map(UnitKind::at) {
            assert_eq!(book.place(k), book.iter().position(|row| row.kinds().any(|own| own == k)), "{k:?}")
        }
    }
    let (mut r, _) = crate::tests::setup();
    check(&r, &r.legion.kin);
    check(&r, &r.arcane.kin);
    check(&r, &r.sky.machines);
    check(&r, &r.tide.fighters);
    check(&r, &r.doom.servants);
    r.legion.kin.retain(|kin| kin.also.is_empty());
    check(&r, &r.legion.kin);
}
