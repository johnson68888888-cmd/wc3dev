//! Grid flow for large crowds, bucket lookup for targets and local separation.
use crate::math;
use crate::model::*;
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
    pub lanes: crate::world::spawn::Lanes,
    pub trees: Vec<Option<usize>>,
    pub cells: Vec<u32>,
    passable: Vec<u32>,
    forts: Vec<(usize, SeatId)>,
    owners: std::collections::BTreeMap<u32, SeatId>,
    gates: Vec<(usize, SeatId)>,
    teams: crate::seats::Teams,
    pub dist: Vec<u16>,
    pub destinations: Vec<SeatId>,
    pub routes: Vec<routes::Route>,
    spare: Vec<routes::Route>,
    work: Vec<usize>,
}
fn terrain(board: Option<&crate::world::Board>) -> Vec<u32> {
    let w = board.map_or(crate::world::ARENA, |b| b.n);
    let offset = (SIDE - w) / 2;
    let mut data = vec![BLOCK; N];
    for y in 1..w - 1 {
        for x in 1..w - 1 {
            if board.is_none_or(|b| !matches!(b.tiles[x + w * y][0], crate::world::LAKE | crate::world::CLIFF)) {
                data[x + offset + (y + offset) * SIDE] = 0;
            }
        }
    }
    data
}
impl Default for Field {
    fn default() -> Self {
        Self {
            revision: 0,
            ground: terrain(None),
            lanes: Default::default(),
            trees: vec![None; N],
            passable: vec![0; N],
            forts: vec![],
            owners: Default::default(),
            gates: vec![],
            teams: Default::default(),
            cells: vec![0; N],
            dist: vec![0; N],
            destinations: vec![],
            routes: vec![],
            spare: vec![],
            work: Vec::with_capacity(N),
        }
    }
}
fn flood(cells: &[u32], work: &mut Vec<usize>, d: &mut [u16], city: &mut [SeatId]) {
    d.fill(u16::MAX);
    for &i in work.iter() {
        d[i] = 0;
    }
    let mut pos = 0;
    while pos < work.len() {
        let p = work[pos];
        pos += 1;
        for delta in &OFF[..4] {
            let j = p.wrapping_add_signed(*delta);
            if j >= N || cells[j] != 0 || d[j] != u16::MAX {
                continue;
            }
            d[j] = d[p] + 1;
            if !city.is_empty() {
                city[j] = city[p]
            }
            work.push(j);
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
    pub fn load(&mut self, b: Option<&crate::world::Board>) {
        self.ground = terrain(b);
        self.lanes.reset(b);
    }
    pub fn rebuild(&mut self, s: &State, r: &Rules) {
        self.revision += 1;
        self.spare.append(&mut self.routes);
        self.teams = s.teams;
        self.owners.clear();
        self.forts.clear();
        self.gates.clear();
        self.cells.copy_from_slice(&self.ground);
        self.trees.fill(None);
        for (i, t) in s.trees.iter().enumerate() {
            if t.stock > 0 {
                self.trees[t.p.cell()] = Some(i);
                self.cells[t.p.cell()] = BLOCK
            }
        }
        s.barriers(r, |i| self.cells[i] = BLOCK);
        self.work.clear();
        let divide = s.combined() && !s.mode.waves.is_empty();
        self.destinations.resize(if divide { N } else { 0 }, SeatId::default());
        for b in &s.sites {
            if b.hp <= 0. {
                continue;
            }
            self.owners.insert(b.id, b.seat);
            for c in footprint(b.p, r.buildings[b.k].dims(b.vertical)) {
                self.cells[c] = b.id;
                self.forts.push((c, b.seat));
                if s.mode.waves.is_empty()
                    || s.teams.guided(b.seat) && s.mode.waves.iter().any(|c| s.teams.hostile(c.seat, b.seat))
                {
                    if divide {
                        self.destinations[c] = b.seat
                    }
                    self.work.push(c);
                }
            }
        }
        self.passable.copy_from_slice(&self.cells);
        for b in &s.sites {
            if b.k == crate::research::GATE && b.ready() {
                for cell in footprint(b.p, r.buildings[b.k].dims(b.vertical)) {
                    self.gates.push((cell, b.seat));
                }
            }
        }
        flood(&self.cells, &mut self.work, &mut self.dist, &mut self.destinations);
        self.lanes.route(s, r, &self.cells, &self.dist);
    }
    pub fn pass(&self, p: P, seat: SeatId) -> bool {
        if !p.inside() {
            return false;
        }
        let cell = p.cell();
        self.cells[cell] == 0
            || (!self.gates.is_empty()
                && self.gates.iter().any(|&(i, owner)| cell == i && self.teams.friendly(seat, owner)))
    }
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
            if n > 3 && goal.is_some() && self.teams.foes(seat) & self.teams.bases != 0 {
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
mod breach;
mod construction;
mod near;
mod routes;
pub use near::Nearby;
