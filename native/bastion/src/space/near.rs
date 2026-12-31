//! Preserve the original reverse insertion order inside 4 m cells. Both target ties and the first
//! six contacts depend on it. Membership stays fixed during a step, positions follow sequential movement.
mod push;
mod quads;
mod rows;
mod target;
use crate::model::*;
use crate::space::reach::Reach;
use quads::{Group, Quad};
pub use target::Hunt;
const BIN: usize = SIDE / 4;
#[derive(Clone, Copy, Default)]
struct Cell {
    first: u32,
    end: u32,
    mask: u16,
    /// Its place in `used` and `groups`.
    rank: u32,
}
pub struct Nearby {
    pub cloaked: [u32; crate::seats::CAPACITY],
    pub sleeping: bool,
    cells: Vec<Cell>,
    /// The cells somebody stands in. A small fight never walks the whole map.
    used: Vec<u32>,
    order: Vec<u32>,
    /// The rank of the cell each unit was sorted into, wherever it went since.
    homes: Vec<u32>,
    /// The lane of each unit in `quads`, four to a quad.
    lanes: Vec<u32>,
    groups: Vec<Group>,
    quads: Vec<Quad>,
    /// Whether `quads` and `groups` hold the bodies as they stand now.
    surveyed: bool,
    /// Whether the survey met somebody asleep.
    resting: bool,
    /// How many messages of this step were searched for the fallen.
    heard: usize,
    /// Whether this step counts a soldier's contacts from the far end. Only six push one, and whoever is hemmed in
    /// would otherwise always feel the same side and sink into the other. The horde keeps one order: with both, it no
    /// longer jams in the breaches, and the ninth wave takes more cities.
    turned: bool,
    live: rows::Rows,
}
fn bucket(x: f32) -> usize {
    (((x + EDGE) * 0.25) as u32 as usize).min(BIN - 1)
}
fn cell(p: P) -> usize {
    bucket(p.0) + BIN * bucket(p.1)
}
/// The home and the lane of the dead.
const NOWHERE: u32 = u32::MAX;
impl Default for Nearby {
    fn default() -> Self {
        Self {
            cloaked: Default::default(),
            sleeping: false,
            cells: vec![Cell::default(); BIN * BIN],
            used: vec![],
            order: vec![],
            homes: vec![],
            lanes: vec![],
            groups: vec![],
            quads: vec![],
            surveyed: false,
            resting: false,
            heard: 0,
            turned: false,
            live: Default::default(),
        }
    }
}
impl Nearby {
    // Only expose point lookups. Simulation order comes from the unit list and ordered cells.
    pub fn index_of(&self, id: &u32) -> Option<&usize> {
        self.live.get(*id)
    }
    pub fn rebuild(&mut self, units: &[Body]) {
        for home in self.used.drain(..) {
            self.cells[home as usize] = Cell::default()
        }
        self.sleeping = false;
        self.surveyed = false;
        self.live.reset(units.last().map_or(0, |u| u.id));
        self.homes.clear();
        self.homes.resize(units.len(), NOWHERE);
        for (i, u) in units.iter().enumerate() {
            if !u.alive() {
                continue;
            }
            self.live.insert(u.id, i);
            self.sleeping |= u.asleep;
            let home = cell(u.pos);
            let c = &mut self.cells[home];
            if c.end == 0 {
                c.rank = self.used.len() as u32;
                self.used.push(home as u32)
            }
            self.homes[i] = c.rank;
            c.end += 1;
            c.mask |= u.seat.bit();
        }
        self.live.finish();
        self.sort()
    }
    /// Lays the rows of each cell side by side, the last body first.
    fn sort(&mut self) {
        let mut end = 0;
        for &home in &self.used {
            let c = &mut self.cells[home as usize];
            end += c.end;
            c.end = end;
            c.first = end;
        }
        self.order.resize(end as usize, 0);
        for (i, &rank) in self.homes.iter().enumerate().filter(|(_, rank)| **rank != NOWHERE) {
            let c = &mut self.cells[self.used[rank as usize] as usize];
            c.first -= 1;
            self.order[c.first as usize] = i as u32;
        }
    }
    #[inline]
    fn region(&self, p: P, r: f32, mut f: impl FnMut(&Cell) -> bool) {
        let low = bucket(p.0 - r);
        let high = bucket(p.0 + r);
        for z in bucket(p.1 - r)..=bucket(p.1 + r) {
            for c in &self.cells[z * BIN + low..=z * BIN + high] {
                if !f(c) {
                    return;
                }
            }
        }
    }
    /// The same cells from the far end.
    #[inline]
    fn region_back(&self, p: P, r: f32, mut f: impl FnMut(&Cell) -> bool) {
        let low = bucket(p.0 - r);
        let high = bucket(p.0 + r);
        for z in (bucket(p.1 - r)..=bucket(p.1 + r)).rev() {
            for c in self.cells[z * BIN + low..=z * BIN + high].iter().rev() {
                if !f(c) {
                    return;
                }
            }
        }
    }
    #[inline]
    pub fn visit(&self, p: P, r: f32, f: impl FnMut(usize) -> bool) {
        self.matching(p, r, u16::MAX, f)
    }
    #[inline]
    pub fn matching(&self, p: P, r: f32, mask: u16, mut f: impl FnMut(usize) -> bool) {
        self.region(p, r, |c| {
            if c.mask & mask == 0 {
                return true;
            }
            for &i in &self.order[c.first as usize..c.end as usize] {
                if !f(i as usize) {
                    return false;
                }
            }
            true
        })
    }
    pub fn nearest(&self, r: &Rules, units: &[Body], p: P, reach: Reach, mask: u16) -> Option<usize> {
        self.nearest_for(r, units, p, reach, mask, (0, 0))
    }
}
