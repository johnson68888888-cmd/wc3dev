//! Draws the field again from the map, the trees and the buildings. Only the rows of the map are cleared and copied.
use super::*;

pub(super) fn rows(width: usize) -> Range<usize> {
    let edge = (SIDE - width) / 2 * SIDE;
    edge..N - edge
}
pub(super) fn terrain(board: Option<&crate::world::Board>) -> Vec<u32> {
    let w = board.map_or(crate::world::ARENA, |b| b.n);
    let offset = (SIDE - w) / 2;
    let mut data = vec![BLOCK; N];
    for y in 1..w - 1 {
        for x in 1..w - 1 {
            if board.is_none_or(|b| !crate::world::barred(b.tiles[x + w * y][0])) {
                data[x + offset + (y + offset) * SIDE] = 0;
            }
        }
    }
    data
}
/// Fills the distances of a `d` that is blank but for the ends of the ways, which are in `work`.
pub(super) fn flood(cells: &[u32], work: &mut Vec<u32>, d: &mut [u16], city: &mut [SeatId]) {
    // One known length for both spares a bounds check at every step.
    let (cells, d) = (&cells[..N], &mut d[..N]);
    let mut pos = 0;
    while pos < work.len() {
        let p = work[pos] as usize;
        pos += 1;
        let next = d[p] + 1;
        for delta in &OFF[..4] {
            let j = p.wrapping_add_signed(*delta);
            if j >= N || cells[j] != 0 || d[j] != u16::MAX {
                continue;
            }
            d[j] = next;
            if !city.is_empty() {
                city[j] = city[p]
            }
            work.push(j as u32);
        }
    }
}
/// Widens the rows that the next rebuild has to clear by the one of cell `i`.
fn within(span: &mut Range<usize>, i: usize) {
    span.start = span.start.min(i - i % SIDE);
    span.end = span.end.max(i - i % SIDE + SIDE)
}
impl Field {
    pub fn load(&mut self, b: Option<&crate::world::Board>) {
        self.ground = terrain(b);
        self.map = rows(b.map_or(crate::world::ARENA, |b| b.n));
        self.span = 0..N;
        self.glances.forget();
        self.lanes.reset(b);
    }
    pub fn rebuild(&mut self, s: &State, r: &Rules) {
        self.revision += 1;
        self.spare.append(&mut self.routes);
        self.teams = s.teams;
        let stale = std::mem::replace(&mut self.span, self.map.clone());
        self.cells[stale.clone()].copy_from_slice(&self.ground[stale.clone()]);
        self.plant(s);
        s.barriers(r, |i| {
            self.cells[i] = BLOCK;
            within(&mut self.span, i)
        });
        self.settle(s, r);
        let dirty = stale.start.min(self.span.start)..stale.end.max(self.span.end);
        self.passable[dirty.clone()].copy_from_slice(&self.cells[dirty.clone()]);
        self.march_gates(s);
        self.dist[dirty].fill(u16::MAX);
        for &c in &self.work {
            self.dist[c as usize] = 0
        }
        flood(&self.passable, &mut self.work, &mut self.dist, &mut self.destinations);
        self.lanes.route(s, r, &self.cells, &self.dist);
    }
    /// The field that all of the horde shares leads through its own gates, not through those of a city.
    pub(super) fn march_gates(&mut self, s: &State) {
        for &(i, id) in &self.gates {
            self.passable[i] = if s.teams.guided(id) { self.cells[i] } else { 0 }
        }
    }
    fn plant(&mut self, s: &State) {
        for cell in self.planted.drain(..) {
            self.trees[cell] = None
        }
        for (i, t) in s.trees.iter().enumerate().filter(|(_, t)| t.stock > 0) {
            let cell = t.p.cell();
            self.trees[cell] = Some(i);
            self.cells[cell] = BLOCK;
            within(&mut self.span, cell);
            self.planted.push(cell)
        }
    }
    /// The lots of the buildings. The horde heads for those left in `work`.
    fn settle(&mut self, s: &State, r: &Rules) {
        self.owners.clear();
        self.forts.clear();
        self.gates.clear();
        self.walled = 0;
        self.work.clear();
        let divide = s.combined() && !s.mode.waves.is_empty();
        self.destinations.resize(if divide { N } else { 0 }, SeatId::default());
        for b in s.sites.iter().filter(|b| b.hp > 0.) {
            self.owners.insert(b.id, b.seat);
            if b.wall() && !b.seat.in_set(s.teams.bases) {
                self.walled |= b.seat.bit()
            }
            for c in footprint(b.p, r.buildings[b.k].dims(b.vertical)) {
                self.cells[c] = b.id;
                within(&mut self.span, c);
                self.forts.push((c, b.seat));
                if s.mode.waves.is_empty()
                    || s.teams.guided(b.seat) && s.mode.waves.iter().any(|c| s.teams.hostile(c.seat, b.seat))
                {
                    if divide {
                        self.destinations[c] = b.seat
                    }
                    self.work.push(c as u32);
                }
            }
        }
        for b in s.sites.iter().filter(|b| b.passage()) {
            self.gates.extend(footprint(b.p, r.buildings[b.k].dims(b.vertical)).map(|cell| (cell, b.seat)))
        }
    }
}
