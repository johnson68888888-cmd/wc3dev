//! The last scheduled wave wakes wandering groups and lifts ordinary camp leashes.
//! The guard keeps its camp and owner for clear rewards, diplomacy and saves.
use crate::{frontier::defs::Camp, model::*};

#[derive(Default)]
pub(crate) struct Assault<'a> {
    camps: &'a [Camp],
    column: Option<SeatId>,
}

impl Assault<'_> {
    /// Named hall parties, wild animals and domain bosses keep their posts.
    pub(crate) fn column(&self, u: &Body) -> Option<SeatId> {
        if u.camp == 0 {
            return Some(u.seat);
        }
        let camp = self.camps.get(u.camp as usize - 1)?;
        if camp.members.is_empty() && camp.hall.is_none() && camp.wild.is_none() { self.column } else { None }
    }
}

impl State {
    pub(crate) fn assault<'a>(&self, r: &'a Rules) -> Assault<'a> {
        if let Some(t) = self.trip
            && let Some((src, _)) = self
                .mode
                .waves
                .iter()
                .zip(&self.waves)
                .filter(|(_, w)| self.last_wave(r, w.number))
                .min_by_key(|(_, w)| w.start)
        {
            return Assault { camps: &r.maps[t.key].layer.camps, column: Some(src.seat) };
        }
        Assault::default()
    }
    /// Each wave source calls its own sleepers. The first to finish also calls the shared zombie camps.
    pub(crate) fn final_assault(&mut self, r: &Rules, id: SeatId) {
        let assault = self.assault(r);
        for u in &mut self.units {
            if u.asleep && u.alive() && assault.column(u) == Some(id) {
                u.asleep = false;
                u.due = 0;
            }
        }
    }
}

#[cfg(test)]
mod tests;
