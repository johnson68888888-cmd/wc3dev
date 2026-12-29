//! Share a command field between commanders with identical passage rights.
//! A route expands only as far as needed. Only somebody whom no open way reaches makes it break into forts.
use super::*;
use std::collections::VecDeque;
const ROUTES: usize = 16;
#[derive(Clone, Copy, PartialEq)]
enum Way {
    /// Over open cells only.
    Open,
    /// Through the gates of friends, then through hostile forts.
    Siege,
    /// Nothing is left to find.
    Whole,
}
pub struct Route {
    goal: usize,
    seat: SeatId,
    way: Way,
    pub(super) distance: Vec<u16>,
    queue: VecDeque<usize>,
}
impl Route {
    fn empty(seat: SeatId) -> Self {
        Self { goal: 0, seat, way: Way::Open, distance: vec![u16::MAX; N], queue: VecDeque::new() }
    }
    fn expand(&mut self, cells: &[u32], here: usize) {
        // On discovery of depth d, all cells at depth < d are already known.
        // The walker only descends. Leave the queue intact for the next, more distant unit.
        let (cells, distance) = (&cells[..N], &mut self.distance[..N]);
        while distance[here] == u16::MAX {
            let Some(i) = self.queue.pop_front() else { break };
            for &off in &OFF[..4] {
                let j = i.wrapping_add_signed(off);
                if j < N && cells[j] == 0 && distance[j] == u16::MAX {
                    distance[j] = distance[i] + 1;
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
        let index = existing.unwrap_or_else(|| {
            let mut r = if self.routes.len() == ROUTES {
                self.routes.remove(0)
            } else {
                self.spare.pop().unwrap_or_else(|| Route::empty(seat))
            };
            r.goal = goal;
            r.seat = seat;
            r.queue.clear();
            r.queue.extend(self.ends(goal, seat));
            r.distance.fill(u16::MAX);
            for &i in &r.queue {
                r.distance[i] = 0
            }
            let hostile = self.owners.get(&self.cells[goal]).is_some_and(|&o| self.teams.hostile(seat, o));
            let forts = self.teams.foes(seat) & self.teams.bases != 0;
            r.way = if self.gates.is_empty() && !forts && !hostile { Way::Open } else { Way::Siege };
            self.routes.push(r);
            self.routes.len() - 1
        });
        if self.routes[index].distance[here] == u16::MAX && self.routes[index].way != Way::Whole {
            self.reach(index, here)
        }
        index
    }
    fn reach(&mut self, index: usize, here: usize) {
        if self.routes[index].way == Way::Open {
            self.routes[index].expand(&self.cells, here);
            return;
        }
        let seat = self.routes[index].seat;
        self.open_gates(seat);
        self.routes[index].expand(&self.passable, here);
        if self.routes[index].distance[here] == u16::MAX {
            if self.teams.foes(seat) & self.teams.bases != 0 {
                let mut distance = std::mem::take(&mut self.routes[index].distance);
                self.breach(seat, &mut distance);
                self.routes[index].distance = distance
            }
            self.routes[index].way = Way::Whole
        }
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
/// Everybody walks as he would with the whole field in hand, whoever asks first, with gates and with walls to break.
#[test]
fn a_growing_siege_route_matches_the_complete_one() {
    let (r, mut g) = crate::tests::setup();
    let lobby = crate::seats::lobby_tests::lobby(&r, 0, 2, true, false);
    lobby.open(&mut g, &r).unwrap();
    let bases: Vec<SeatId> = crate::seats::members(g.s.teams.bases).collect();
    let foe = *bases.iter().find(|&&b| g.s.teams.hostile(bases[0], b)).unwrap();
    let home = g.s.base(foe).unwrap().p;
    let ring = (-9..=9).flat_map(|k| [(k, -9), (k, 9), (-9, k), (9, k)]).filter(|&(x, z)| (x, z) != (9, 4));
    let mut walls: Vec<(i32, i32)> = ring.collect();
    walls.sort_unstable();
    walls.dedup();
    for (n, open) in [false, true].into_iter().enumerate() {
        g.s.sites.retain(|b| b.k != Building::WOOD && b.k != crate::research::GATE);
        let gap = (!open).then_some((9, 4));
        for &(x, z) in walls.iter().chain(gap.iter()) {
            let k = if (x, z) == (-9, 0) { crate::research::GATE } else { Building::WOOD };
            let id = g.s.next();
            g.s.sites.push(Site { seat: foe, id, k, p: home.offset(x as f32, z as f32), hp: 9., ..Site::default() })
        }
        g.field.rebuild(&g.s, &r);
        let mut walked = 0;
        for (seat, goal) in [(bases[0], home), (foe, g.s.base(bases[0]).unwrap().p), (bases[0], home.offset(5., 5.))] {
            let mut whole = vec![0; N];
            g.field.route(goal.cell(), seat, &mut whole);
            for i in 0..N {
                let here = P::center(i * 7919 % N);
                if !here.in_grid(g.board.as_ref().unwrap().n - 4) || here.dist2(goal) < 1.6 {
                    continue;
                }
                let grown = g.field.walk(seat, here, Some(goal));
                let index = g.field.route_index(goal.cell(), seat, here.cell());
                let part = std::mem::replace(&mut g.field.routes[index].distance, whole.clone());
                assert_eq!(grown, g.field.walk(seat, here, Some(goal)), "{n} {seat:?} {here:?}");
                g.field.routes[index].distance = part;
                walked += 1;
                if i > 40_000 {
                    break;
                }
            }
        }
        assert!(walked > 1000)
    }
}
