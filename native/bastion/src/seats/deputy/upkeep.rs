//! Only a building lost to damage is rebuilt. Dismantling or replacing it is a player's choice.
use super::*;
impl Sim {
    pub(crate) fn remember_ruin(&mut self, r: &Rules, b: &Site) {
        let m = &mut self.s.seats[b.seat].ai;
        let level = m.level();
        if b.k == CC
            || !m.deputy.enabled(Domain::Economy)
            || m.held(b.id)
            || r.colony.camp(b.k).is_some()
            || level >= 3 && b.k == Building::MILL
            || level == 4 && matches!(b.k, Building::BARRACKS | Building::WAREHOUSE | Building::HOUSE)
        {
            return;
        }
        let q = Plot { k: b.k, p: b.p, vertical: b.vertical };
        if q.valid(&self.s, r) {
            self.s.seats[b.seat].ai.control().ruins.push((self.s.step, q));
        }
    }
}
