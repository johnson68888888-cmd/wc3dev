//! Only extend into destructible forts when the regular field cannot reach a region.
//! Distances on the open side stay unchanged, so a gap always beats forcing a breach.
use super::*;
/// From here on a way leads through somebody's building.
pub(crate) const CLOSED: u16 = 1 << 14;
impl Field {
    /// Where a way to `goal` ends: at the cell itself, or at any side of a hostile building.
    pub(super) fn ends(&self, goal: usize, seat: SeatId) -> Vec<usize> {
        let mark = self.cells[goal];
        if self.owners.get(&mark).is_some_and(|&id| self.teams.hostile(seat, id)) {
            self.forts.iter().filter(|(i, _)| self.cells[*i] == mark).map(|(i, _)| *i).collect()
        } else {
            vec![goal]
        }
    }
    pub(super) fn open_gates(&mut self, seat: SeatId) {
        for &(i, id) in &self.gates {
            self.passable[i] = if self.teams.friendly(seat, id) { 0 } else { self.cells[i] }
        }
    }
    /// `dist` already holds everything that can be reached without breaking in.
    pub(super) fn breach(&mut self, seat: SeatId, dist: &mut [u16]) {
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
                self.work.push(i as u32);
            }
        }
        let mut next = 0;
        while next < self.work.len() {
            let i = self.work[next] as usize;
            next += 1;
            for &a in &OFF[..4] {
                let j = i.wrapping_add_signed(a);
                if j < N && self.passable[j] == 0 && dist[j] == u16::MAX {
                    dist[j] = dist[i].saturating_add(1);
                    if dist[j] != u16::MAX {
                        self.work.push(j as u32)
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
    /// The whole field at once, to check the one that grows as far as it is needed.
    #[cfg(test)]
    pub(crate) fn route(&mut self, goal: usize, seat: SeatId, dist: &mut [u16]) {
        dist.fill(u16::MAX);
        self.work.clear();
        for i in self.ends(goal, seat) {
            dist[i] = 0;
            self.work.push(i as u32)
        }
        self.open_gates(seat);
        rebuild::flood(&self.passable, &mut self.work, dist, &mut []);
        if self.besieges(seat) {
            self.breach(seat, dist)
        }
    }
}
