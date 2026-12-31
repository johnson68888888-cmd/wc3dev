//! Grid flow for large crowds, bucket lookup for targets and local separation.
use crate::math;
use crate::model::*;
use std::ops::Range;
const N: usize = SIDE * SIDE;
const BLOCK: u32 = u32::MAX;
const OFF: [isize; 8] = [
    1,
    -1,
    SIDE as isize,
    -(SIDE as isize),
    SIDE as isize + 1,
    SIDE as isize - 1,
    -(SIDE as isize + 1),
    1 - SIDE as isize,
];
pub struct Field {
    pub revision: u64,
    ground: Vec<u32>,
    /// The rows of the map. Around it everything is blocked.
    map: Range<usize>,
    /// The rows the last rebuild wrote to.
    span: Range<usize>,
    pub lanes: crate::world::spawn::Lanes,
    pub trees: Vec<Option<usize>>,
    /// The cells of `trees` that the last rebuild filled.
    planted: Vec<usize>,
    pub cells: Vec<u32>,
    passable: Vec<u32>,
    forts: Vec<(usize, SeatId)>,
    owners: std::collections::BTreeMap<u32, SeatId>,
    gates: Vec<(usize, SeatId)>,
    /// Seats without a city that have walls.
    walled: u16,
    teams: crate::seats::Teams,
    pub dist: Vec<u16>,
    pub destinations: Vec<SeatId>,
    pub routes: Vec<routes::Route>,
    spare: Vec<routes::Route>,
    work: Vec<u32>,
    pub glances: crate::world::Glances,
}
impl Default for Field {
    fn default() -> Self {
        Self {
            revision: 0,
            ground: terrain(None),
            map: rows(crate::world::ARENA),
            span: 0..N,
            lanes: Default::default(),
            trees: vec![None; N],
            planted: vec![],
            passable: vec![0; N],
            forts: vec![],
            owners: Default::default(),
            gates: vec![],
            walled: 0,
            teams: Default::default(),
            cells: vec![0; N],
            dist: vec![0; N],
            destinations: vec![],
            routes: vec![],
            spare: vec![],
            work: Vec::with_capacity(N),
            glances: Default::default(),
        }
    }
}
pub fn footprint(center: P, dim: (i32, i32)) -> impl Iterator<Item = usize> {
    let (w, d) = dim;
    let x = (w - 1) as f32 * 0.5;
    let z = (d - 1) as f32 * 0.5;
    (0..w).flat_map(move |i| (0..d).map(move |j| center.offset(i as f32 - x, j as f32 - z).cell()))
}
impl Spec {
    pub fn dims(&self, vertical: bool) -> (i32, i32) {
        if vertical { (self.depth, self.width) } else { (self.width, self.depth) }
    }
}
impl Field {
    #[inline]
    pub fn pass(&self, p: P, seat: SeatId) -> bool {
        if !p.inside() {
            return false;
        }
        let cell = p.cell();
        self.cells[cell] == 0
            || (!self.gates.is_empty()
                && self.gates.iter().any(|&(i, owner)| cell == i && self.teams.friendly(seat, owner)))
    }
    /// Whether anybody has walls or a city that `seat` may have to break into.
    fn besieges(&self, seat: SeatId) -> bool {
        self.teams.foes(seat) & (self.teams.bases | self.walled) != 0
    }
    /// No building ever stands here, unless the trees are felled.
    pub fn wild(&self, i: usize) -> bool {
        self.ground[i] == BLOCK || self.trees[i].is_some()
    }
    #[inline]
    pub fn free(&self, p: P) -> bool {
        p.inside() && self.cells[p.cell()] == 0
    }
    pub fn opening(&self, p: P) -> Option<P> {
        self.opening_if(p, |_| true)
    }
    pub fn opening_if(&self, p: P, visible: impl Fn(P) -> bool) -> Option<P> {
        if visible(p) && self.free(p) {
            return Some(p);
        }
        for d in 1..=14 {
            for j in -d..=d {
                for (x, z) in [(d, j), (-d, j), (j, -d), (j, d)] {
                    let q = p.offset(x as f32, z as f32);
                    if visible(q) && self.free(q) {
                        return Some(q);
                    }
                }
            }
        }
        None
    }
    pub fn site_near(&self, seat: SeatId, p: P, reach: f32) -> u32 {
        let mut id = 0;
        let mut best = reach * reach;
        let radius = math::ceil(reach) as i32 + 1;
        for x in -radius..=radius {
            for z in -radius..=radius {
                let c = p.offset(x as f32, z as f32).cell();
                let b = self.cells[c];
                if b == 0 || b == BLOCK || !self.owners.get(&b).is_some_and(|&o| self.teams.hostile(seat, o)) {
                    continue;
                }
                let q = P::center(c);
                let d =
                    math::square(((q.0 - p.0).abs() - 0.5).max(0.)) + math::square(((q.1 - p.1).abs() - 0.5).max(0.));
                if d <= best {
                    best = d;
                    id = b
                }
            }
        }
        id
    }
    /// A cardinal descent always has support along the entire step. Never cut across two solid corners.
    pub fn next_open(&self, p: P) -> Option<P> {
        let here = p.cell();
        let depth = self.dist[here];
        if depth == u16::MAX {
            return None;
        }
        OFF[..4]
            .iter()
            .map(|d| here.wrapping_add_signed(*d))
            .find(|&i| {
                i < N
                    && self.cells[i] == 0
                    && self.dist[i] < depth
                    && (self.destinations.is_empty() || self.destinations[i] == self.destinations[here])
            })
            .map(P::center)
    }
    pub fn walk(&mut self, seat: SeatId, p: P, goal: Option<P>) -> P {
        let dist = if let Some(goal) = goal {
            if p.dist2(goal) < 1.6 {
                return goal;
            }
            let index = self.route_index(goal.cell(), seat, p.cell());
            &self.routes[index].distance
        } else {
            &self.dist
        };
        let here = p.cell();
        let mut best = dist[here] as i32 * 10;
        let mut target = p;
        for (n, delta) in OFF.iter().enumerate() {
            let c = here.wrapping_add_signed(*delta);
            if c >= N
                || self.cells[c] == BLOCK
                || (goal.is_none()
                    && !self.destinations.is_empty()
                    && dist[here] != u16::MAX
                    && self.destinations[c] != self.destinations[here])
            {
                continue;
            }
            if n > 3 && goal.is_some() && self.besieges(seat) {
                // An attack path through a fort must enter the first obstacle, not jitter
                // against the outside corner of two solid cells.
                let horizontal = if c % SIDE > here % SIDE { 1 } else { -1 };
                let vertical = if c > here { SIDE as isize } else { -(SIDE as isize) };
                if !self.pass(P::center(here.wrapping_add_signed(horizontal)), seat)
                    && !self.pass(P::center(here.wrapping_add_signed(vertical)), seat)
                {
                    continue;
                }
            }
            let score = dist[c] as i32 * 10 + if n > 3 { 4 } else { 0 };
            if score < best {
                best = score;
                target = P::center(c)
            }
        }
        target
    }
}
#[cfg(test)]
mod bottleneck_tests;
pub(crate) mod breach;
mod construction;
mod near;
pub mod reach;
mod rebuild;
mod routes;
pub use near::{Hunt, Nearby};
use rebuild::{rows, terrain};
