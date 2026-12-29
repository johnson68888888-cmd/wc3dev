//! Preserve the original reverse insertion order inside 4 m cells. Both target ties and the first
//! six contacts depend on it. Membership stays fixed during a step, positions follow sequential movement.
mod rows;
mod target;
use crate::math;
use crate::model::*;
use crate::space::reach::{self, Reach};
use glam::Vec4;
const BIN: usize = SIDE / 4;
#[derive(Clone, Copy, Default)]
struct Cell {
    first: u32,
    end: u32,
    mask: u16,
    quad: u32,
}
#[derive(Clone)]
struct Contacts {
    x: Vec4,
    z: Vec4,
    radius: Vec4,
    actor: [u32; 4],
}
pub struct Nearby {
    pub cloaked: [u32; crate::seats::CAPACITY],
    pub sleeping: bool,
    cells: Vec<Cell>,
    /// The cells somebody stands in. A small fight never walks the whole map.
    used: Vec<u32>,
    order: Vec<u32>,
    /// The cell each unit was sorted into, wherever it went since.
    homes: Vec<u32>,
    locations: Vec<u32>,
    contacts: Vec<Contacts>,
    /// Whether this step counts a soldier's contacts from the far end. Only six push one, and whoever is hemmed in
    /// would otherwise always feel the same side and sink into the other. The horde keeps one order: with both, it no
    /// longer jams in the breaches, and the ninth wave takes more cities.
    turned: bool,
    bounds: Vec<target::Bounds>,
    live: rows::Rows,
}
fn bucket(x: f32) -> usize {
    (((x + EDGE) * 0.25) as usize).min(BIN - 1)
}
fn cell(p: P) -> usize {
    bucket(p.0) + BIN * bucket(p.1)
}
/// The home of the dead.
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
            locations: vec![],
            contacts: vec![],
            turned: false,
            bounds: vec![],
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
            self.homes[i] = home as u32;
            let c = &mut self.cells[home];
            if c.end == 0 {
                self.used.push(home as u32)
            }
            c.end += 1;
            c.mask |= u.seat.bit();
        }
        self.live.finish();
        let mut end = 0;
        for &home in &self.used {
            let c = &mut self.cells[home as usize];
            end += c.end;
            c.end = end;
            c.first = end;
        }
        self.order.resize(end as usize, 0);
        for (i, &home) in self.homes.iter().enumerate().filter(|(_, home)| **home != NOWHERE) {
            let c = &mut self.cells[home as usize];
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
    // Gather just before steering, after abilities/knockback. The main unit array is never reordered.
    pub fn prepare(&mut self, r: &Rules, units: &[Body], step: u32) {
        self.turned = step & 1 == 1;
        self.contacts.clear();
        self.locations.clear();
        self.locations.resize(units.len(), u32::MAX);
        for &home in &self.used {
            let c = &mut self.cells[home as usize];
            c.quad = self.contacts.len() as u32;
            for span in self.order[c.first as usize..c.end as usize].chunks(4) {
                let mut q =
                    Contacts { x: Vec4::splat(f32::INFINITY), z: Vec4::ZERO, radius: Vec4::ZERO, actor: [0; 4] };
                for (lane, &j) in span.iter().enumerate() {
                    let u = &units[j as usize];
                    q.x[lane] = u.pos.0;
                    q.z[lane] = u.pos.1;
                    q.radius[lane] = r.units[u.k].body;
                    q.actor[lane] = j;
                    self.locations[j as usize] = (self.contacts.len() * 4 + lane) as u32
                }
                self.contacts.push(q)
            }
        }
    }
    #[inline]
    pub fn moved(&mut self, i: usize, p: P) {
        let at = self.locations[i];
        if at == u32::MAX {
            return;
        }
        let q = &mut self.contacts[at as usize / 4];
        let lane = at as usize % 4;
        q.x[lane] = p.0;
        q.z[lane] = p.1
    }
    pub fn push(&self, u: &Body, units: &[Body], r: &Rules) -> P {
        self.pressure::<true>(u, units, r)
    }
    pub fn passing_sleepers(&self, u: &Body, units: &[Body], r: &Rules) -> P {
        self.pressure::<false>(u, units, r)
    }
    fn pressure<const RESTING: bool>(&self, u: &Body, units: &[Body], r: &Rules) -> P {
        let mut sum = Push::default();
        let reach = (r.units[u.k].body * 2.).max(1.6);
        let quads = |c: &Cell| {
            let first = c.quad as usize;
            &self.contacts[first..first + (c.end - c.first).div_ceil(4) as usize]
        };
        if self.turned && r.units[u.k].enlisted(u.k) {
            self.region_back(u.pos, reach, |c| quads(c).iter().rev().all(|q| sum.add::<RESTING>(q, u, units, r)))
        } else {
            self.region(u.pos, reach, |c| quads(c).iter().all(|q| sum.add::<RESTING>(q, u, units, r)))
        }
        P(sum.x.clamp(-0.09, 0.09), sum.z.clamp(-0.09, 0.09))
    }
}
#[derive(Default)]
struct Push {
    x: f32,
    z: f32,
    count: usize,
}
impl Push {
    /// Takes in four bodies. False once enough of them push.
    #[inline]
    fn add<const RESTING: bool>(&mut self, q: &Contacts, u: &Body, units: &[Body], r: &Rules) -> bool {
        let ax = Vec4::splat(u.pos.0) - q.x;
        let az = Vec4::splat(u.pos.1) - q.z;
        let d2 = ax * ax + az * az;
        let reach = q.radius + Vec4::splat(r.units[u.k].body);
        let mut hits = d2.cmplt(reach * reach).bitmask();
        while hits != 0 {
            let i = hits.trailing_zeros() as usize;
            hits &= hits - 1;
            let v = &units[q.actor[i] as usize];
            if u.id == v.id || !v.alive() || (!RESTING && v.asleep) {
                continue;
            }
            let dd = d2[i];
            let d = math::sqrt(dd).max(0.01);
            let w = (reach[i] - d) * 0.16 / d;
            self.x += ax[i] * w;
            self.z += az[i] * w;
            self.count += 1;
            if dd == 0. {
                self.x += if u.id < v.id { 0.025 } else { -0.025 }
            }
            if self.count == 6 {
                return false;
            }
        }
        true
    }
}
#[cfg(test)]
impl Nearby {
    fn reference_push(&self, u: &Body, units: &[Body], r: &Rules) -> P {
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
                let d = math::sqrt(dd).max(0.01);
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
#[test]
fn contacts_match_sequential_reference() {
    let (r, _) = crate::tests::setup();
    let mut g = crate::traces::Scene::Five.start(&r);
    for _ in 0..53 {
        g.step(&r)
    }
    let units = &mut g.s.units;
    let grid = &mut g.near;
    grid.rebuild(units);
    grid.prepare(&r, units, 0);
    for i in 0..units.len() {
        let u = &units[i];
        assert_eq!(grid.push(u, units, &r), grid.reference_push(u, units, &r), "unit {i}");
        let p = u.pos.offset(0.05, -0.12);
        units[i].pos = p;
        grid.moved(i, p);
        if i % 31 == 0 {
            units[i].hp = 0.
        }
    }
}
