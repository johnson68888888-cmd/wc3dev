//! Only extend into destructible forts when the regular field cannot reach a region.
//! Distances on the open side stay unchanged, so a gap always beats forcing a breach.
use super::*;
const CLOSED: u16 = 1 << 14;
impl Field {
    pub(super) fn route(&mut self, goal: usize, seat: SeatId, dist: &mut [u16]) {
        self.work.clear();
        let mark = self.cells[goal];
        if self.owners.get(&mark).is_some_and(|&id| self.teams.hostile(seat, id)) {
            self.work.extend(self.forts.iter().filter(|(i, _)| self.cells[*i] == mark).map(|(i, _)| *i));
        } else {
            self.work.push(goal);
        }
        for &(i, id) in &self.gates {
            self.passable[i] = if self.teams.friendly(seat, id) { 0 } else { self.cells[i] }
        }
        flood(&self.passable, &mut self.work, dist, &mut []);
        if self.teams.foes(seat) & self.teams.bases == 0 {
            return;
        }
        self.work.clear();
        for &(i, id) in &self.forts {
            if !self.teams.hostile(seat, id) {
                continue;
            }
            self.passable[i] = 0;
            if dist[i] != u16::MAX {
                continue;
            }
            if OFF[..4].iter().any(|&a| dist.get(i.wrapping_add_signed(a)).is_some_and(|&d| d < CLOSED)) {
                dist[i] = CLOSED;
                self.work.push(i);
            }
        }
        let mut next = 0;
        while next < self.work.len() {
            let i = self.work[next];
            next += 1;
            for &a in &OFF[..4] {
                let j = i.wrapping_add_signed(a);
                if j < N && self.passable[j] == 0 && dist[j] == u16::MAX {
                    dist[j] = dist[i].saturating_add(1);
                    if dist[j] != u16::MAX {
                        self.work.push(j)
                    }
                }
            }
        }
        for &(i, id) in &self.forts {
            if self.teams.hostile(seat, id) {
                self.passable[i] = self.cells[i]
            }
        }
    }
}
