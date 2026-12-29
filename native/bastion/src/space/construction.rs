//! Each newly occupied lot is also a new source for the horde. Old paths crossing
//! that lot are now strictly shorter from the lot itself. Only relax these cuts.
//! Equal distances keep the earlier town, matching the stable order of a full flood.
use super::*;
impl Field {
    pub(crate) fn extend_towns(&mut self, s: &State, r: &Rules, from: usize) -> bool {
        if !s.combined() || self.owners.len() != from || from >= s.sites.len() {
            return false;
        }
        let additions = &s.sites[from..];
        if additions.iter().any(|b| {
            b.hp <= 0.
                || b.k == crate::research::GATE
                || !s.mode.waves.is_empty() && !s.mode.waves.iter().any(|w| s.teams.hostile(w.seat, b.seat))
        }) {
            return false;
        }
        self.revision += 1;
        self.spare.append(&mut self.routes);
        self.work.clear();
        for &(i, _) in &self.gates {
            self.passable[i] = self.cells[i];
        }
        let divide = !self.destinations.is_empty();
        for b in additions {
            self.owners.insert(b.id, b.seat);
            for i in footprint(b.p, r.buildings[b.k].dims(b.vertical)) {
                debug_assert_eq!(self.cells[i], b.id);
                self.passable[i] = b.id;
                self.forts.push((i, b.seat));
                self.dist[i] = 0;
                if divide {
                    self.destinations[i] = b.seat
                }
                self.work.push(i as u32);
            }
        }
        self.relax_lots(divide);
        self.lanes.route(s, r, &self.cells, &self.dist);
        true
    }
    fn relax_lots(&mut self, divide: bool) {
        let mut cursor = 0;
        while cursor < self.work.len() {
            let i = self.work[cursor] as usize;
            cursor += 1;
            let next = self.dist[i].saturating_add(1);
            for &offset in &OFF[..4] {
                let j = i.wrapping_add_signed(offset);
                if j < N && self.cells[j] == 0 && self.dist[j] > next {
                    self.dist[j] = next;
                    if divide {
                        self.destinations[j] = self.destinations[i]
                    }
                    self.work.push(j as u32);
                }
            }
        }
    }
}
