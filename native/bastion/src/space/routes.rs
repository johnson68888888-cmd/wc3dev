//! Share a command field between commanders with identical passage rights.
//! A simple route expands only as far as needed. Fort breaches still use the full two-pass solver.
use super::*;
use std::collections::VecDeque;
const ROUTES: usize = 16;
pub struct Route {
    goal: usize,
    seat: SeatId,
    pub(super) distance: Vec<u16>,
    queue: VecDeque<usize>,
}
impl Route {
    fn empty(seat: SeatId) -> Self {
        Self { goal: 0, seat, distance: vec![u16::MAX; N], queue: VecDeque::new() }
    }
    fn expand(&mut self, cells: &[u32], here: usize) {
        // On discovery of depth d, all cells at depth < d are already known.
        // The walker only descends. Leave the queue intact for the next, more distant unit.
        while self.distance[here] == u16::MAX {
            let Some(i) = self.queue.pop_front() else { break };
            for &off in &OFF[..4] {
                let j = i.wrapping_add_signed(off);
                if j < N && cells[j] == 0 && self.distance[j] == u16::MAX {
                    self.distance[j] = self.distance[i] + 1;
                    self.queue.push_back(j)
                }
            }
        }
    }
}
impl Field {
    fn same_passage(&self, a: SeatId, b: SeatId) -> bool {
        a == b
            || (self.teams.foes(a) == self.teams.foes(b)
                && self.gates.iter().all(|&(_, id)| self.teams.friendly(a, id) == self.teams.friendly(b, id)))
    }
    pub(super) fn route_index(&mut self, goal: usize, seat: SeatId, here: usize) -> usize {
        let existing = self.routes.iter().position(|r| r.goal == goal && self.same_passage(r.seat, seat));
        let index = if let Some(i) = existing {
            i
        } else {
            let mut r = if self.routes.len() == ROUTES {
                self.routes.remove(0)
            } else {
                self.spare.pop().unwrap_or_else(|| Route::empty(seat))
            };
            r.goal = goal;
            r.seat = seat;
            r.queue.clear();
            if self.gates.is_empty()
                && self.teams.foes(seat) & self.teams.bases == 0
                && !self.owners.get(&self.cells[goal]).is_some_and(|&o| self.teams.hostile(seat, o))
            {
                r.distance.fill(u16::MAX);
                r.distance[goal] = 0;
                r.queue.push_back(goal);
            } else {
                self.route(goal, seat, &mut r.distance)
            }
            self.routes.push(r);
            self.routes.len() - 1
        };
        self.routes[index].expand(&self.cells, here);
        index
    }
}

#[test]
fn incremental_search_matches_every_descent_of_a_complete_flood() {
    let (r, mut g) = crate::tests::setup();
    let f = &mut g.field;
    let seat = g.s.acting;
    let goal = P(7.5, 6.5);
    for k in -34..32 {
        if k != 10 {
            f.ground[P(-5.5, k as f32 + 0.5).cell()] = BLOCK
        }
    }
    f.rebuild(&g.s, &r);
    let mut oracle = vec![0; N];
    f.route(goal.cell(), seat, &mut oracle);
    for z in -38..=38 {
        for x in -45..=45 {
            let p = P(x as f32 + 0.5, z as f32 + 0.5);
            if !f.pass(p, seat) || p.dist2(goal) < 1.6 {
                continue;
            }
            let c = p.cell();
            let mut best = oracle[c] as i32 * 10;
            let mut expected = p;
            for (k, dir) in OFF.iter().enumerate() {
                let j = c.wrapping_add_signed(*dir);
                let cost = oracle[j] as i32 * 10 + if k > 3 { 4 } else { 0 };
                if f.cells[j] != BLOCK && cost < best {
                    best = cost;
                    expected = P::center(j);
                }
            }
            assert_eq!(f.walk(seat, p, Some(goal)), expected);
        }
    }
    assert_eq!(f.routes.len(), 1);
}
