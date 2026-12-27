//! Grid flow for large crowds, bucket lookup for targets and local separation.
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
    ground: Vec<u32>,
    pub lanes: crate::world::spawn::Lanes,
    pub trees: Vec<Option<usize>>,
    pub cells: Vec<u32>,
    pub allies: Vec<u32>,
    pub dist: Vec<u16>,
    pub routes: Vec<(P, Vec<u16>)>,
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
            ground: terrain(None),
            lanes: Default::default(),
            trees: vec![None; N],
            allies: vec![0; N],
            cells: vec![0; N],
            dist: vec![0; N],
            routes: vec![],
            work: Vec::with_capacity(N),
        }
    }
}
fn flood(cells: &[u32], work: &mut Vec<usize>, d: &mut [u16]) {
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
        self.routes.clear();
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
        for b in &s.sites {
            if b.hp <= 0. {
                continue;
            }
            for c in footprint(b.p, r.buildings[b.k].dims(b.vertical)) {
                self.cells[c] = b.id;
                self.work.push(c);
            }
        }
        self.allies.copy_from_slice(&self.cells);
        for b in &s.sites {
            if b.k == crate::research::GATE && b.ready() {
                for cell in footprint(b.p, r.buildings[b.k].dims(b.vertical)) {
                    self.allies[cell] = 0;
                }
            }
        }
        flood(&self.cells, &mut self.work, &mut self.dist);
        self.lanes.route(s, r, &self.cells, &self.dist);
    }
    pub fn pass(&self, p: P, ally: bool) -> bool {
        p.inside() && if ally { self.allies[p.cell()] == 0 } else { self.cells[p.cell()] == 0 }
    }
    pub fn free(&self, p: P) -> bool {
        p.inside() && self.cells[p.cell()] == 0
    }
    pub fn opening(&self, p: P) -> Option<P> {
        if self.free(p) {
            return Some(p);
        }
        for d in 1..=14 {
            for j in -d..=d {
                for (x, z) in [(d, j), (-d, j), (j, -d), (j, d)] {
                    let q = p.offset(x as f32, z as f32);
                    if self.free(q) {
                        return Some(q);
                    }
                }
            }
        }
        None
    }
    pub fn site_near(&self, p: P, reach: f32) -> u32 {
        let mut id = 0;
        let mut best = reach * reach;
        let radius = reach.ceil() as i32 + 1;
        for x in -radius..=radius {
            for z in -radius..=radius {
                let c = p.offset(x as f32, z as f32).cell();
                let b = self.cells[c];
                if b == 0 || b == BLOCK {
                    continue;
                }
                let q = P::center(c);
                let d = ((q.0 - p.0).abs() - 0.5).max(0.).powi(2) + ((q.1 - p.1).abs() - 0.5).max(0.).powi(2);
                if d <= best {
                    best = d;
                    id = b
                }
            }
        }
        id
    }
    pub fn walk(&mut self, p: P, goal: Option<P>) -> P {
        let dist = if let Some(goal) = goal {
            if p.dist2(goal) < 1.6 {
                return goal;
            }
            let c = goal.cell();
            let index = self.routes.iter().position(|t| t.0.cell() == c).unwrap_or_else(|| {
                if self.routes.len() == 16 {
                    self.routes.remove(0);
                }
                let mut d = vec![0; N];
                self.work.clear();
                self.work.push(c);
                flood(&self.allies, &mut self.work, &mut d);
                self.routes.push((goal, d));
                self.routes.len() - 1
            });
            &self.routes[index].1
        } else {
            &self.dist
        };
        let here = p.cell();
        let mut best = dist[here] as i32 * 10;
        let mut target = p;
        for (n, delta) in OFF.iter().enumerate() {
            let c = here.wrapping_add_signed(*delta);
            if c >= N || self.cells[c] == BLOCK {
                continue;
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
const BIN: usize = SIDE / 4;
pub struct Nearby {
    pub cloaked: u32,
    pub sleeping: bool,
    head: Vec<usize>,
    next: Vec<usize>,
    pub ids: std::collections::HashMap<u32, usize>,
}
fn bucket(x: f32) -> usize {
    (((x + EDGE) * 0.25) as usize).min(BIN - 1)
}
impl Default for Nearby {
    fn default() -> Self {
        Self { sleeping: false, cloaked: 0, head: vec![usize::MAX; BIN * BIN], next: vec![], ids: Default::default() }
    }
}
impl Nearby {
    pub fn rebuild(&mut self, units: &[Body]) {
        self.head.fill(usize::MAX);
        self.sleeping = false;
        self.next.resize(units.len(), usize::MAX);
        self.ids.clear();
        for (i, u) in units.iter().enumerate() {
            if !u.alive() {
                continue;
            }
            self.ids.insert(u.id, i);
            self.sleeping |= u.asleep;
            let b = bucket(u.pos.0) + BIN * bucket(u.pos.1);
            self.next[i] = self.head[b];
            self.head[b] = i;
        }
    }
    pub fn visit(&self, p: P, r: f32, mut f: impl FnMut(usize) -> bool) {
        for z in bucket(p.1 - r)..=bucket(p.1 + r) {
            for x in bucket(p.0 - r)..=bucket(p.0 + r) {
                let mut i = self.head[x + z * BIN];
                while i != usize::MAX {
                    if !f(i) {
                        return;
                    }
                    i = self.next[i];
                }
            }
        }
    }
    pub fn nearest(&self, units: &[Body], p: P, range: f32, min: f32, ally: bool) -> Option<usize> {
        let mut best = range * range;
        let mut out = None;
        self.visit(p, range, |j| {
            let u = &units[j];
            if u.ally() == ally && u.alive() && u.id != self.cloaked {
                let d = p.dist2(u.pos);
                if d <= best && d >= min * min {
                    best = d;
                    out = Some(j)
                }
            }
            best > 0.01
        });
        out
    }
    pub fn push(&self, u: &Body, units: &[Body], r: &Rules) -> P {
        let mut dx = 0.;
        let mut dz = 0.;
        let mut count = 0;
        let radius = r.units[u.k].body;
        self.visit(u.pos, (radius * 2.).max(1.6), |i| {
            let v = &units[i];
            if u.id == v.id || !v.alive() {
                return true;
            }
            let radius = r.units[u.k].body + r.units[v.k].body;
            let dd = u.pos.dist2(v.pos);
            if dd < radius * radius {
                let d = dd.sqrt().max(0.01);
                let w = (radius - d) * 0.16 / d;
                dx += (u.pos.0 - v.pos.0) * w;
                dz += (u.pos.1 - v.pos.1) * w;
                count += 1;
                if dd == 0. {
                    dx += if u.id < v.id { 0.025 } else { -0.025 }
                }
            }
            count < 6
        });
        P(dx.clamp(-0.09, 0.09), dz.clamp(-0.09, 0.09))
    }
}
