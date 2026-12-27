//! Preserve the original reverse insertion order inside 4 m cells. Both target ties and the first
//! six contacts depend on it. Membership stays fixed during a step, positions follow sequential movement.
use crate::math;
use crate::model::*;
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
    order: Vec<u32>,
    locations: Vec<u32>,
    contacts: Vec<Contacts>,
    ids: std::collections::HashMap<u32, usize>,
}
fn bucket(x: f32) -> usize {
    (((x + EDGE) * 0.25) as usize).min(BIN - 1)
}
fn cell(p: P) -> usize {
    bucket(p.0) + BIN * bucket(p.1)
}
impl Default for Nearby {
    fn default() -> Self {
        Self {
            cloaked: Default::default(),
            sleeping: false,
            cells: vec![Cell::default(); BIN * BIN],
            order: vec![],
            locations: vec![],
            contacts: vec![],
            ids: Default::default(),
        }
    }
}
impl Nearby {
    // Only expose point lookups. Simulation order comes from the unit list and ordered cells.
    pub fn index_of(&self, id: &u32) -> Option<&usize> {
        self.ids.get(id)
    }
    pub fn rebuild(&mut self, units: &[Body]) {
        self.cells.fill(Cell::default());
        self.sleeping = false;
        self.ids.clear();
        for (i, u) in units.iter().enumerate() {
            if !u.alive() {
                continue;
            }
            self.ids.insert(u.id, i);
            self.sleeping |= u.asleep;
            let c = &mut self.cells[cell(u.pos)];
            c.end += 1;
            c.mask |= u.seat.bit();
        }
        let mut end = 0;
        for c in &mut self.cells {
            end += c.end;
            c.end = end;
            c.first = end;
        }
        self.order.resize(end as usize, 0);
        for (i, u) in units.iter().enumerate() {
            if !u.alive() {
                continue;
            }
            let c = &mut self.cells[cell(u.pos)];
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
    pub fn nearest(&self, units: &[Body], p: P, range: f32, min: f32, mask: u16) -> Option<usize> {
        self.nearest_for(units, p, range, min, mask, (0, 0))
    }
    pub fn nearest_for(
        &self,
        units: &[Body],
        p: P,
        range: f32,
        min: f32,
        mask: u16,
        defend: (u32, u32),
    ) -> Option<usize> {
        let mut best = range * range;
        let mut out = None;
        let mut retaliating = false;
        self.matching(p, range, if best <= 0.01 { u16::MAX } else { mask }, |j| {
            let u = &units[j];
            if u.seat.in_set(mask) && u.alive() && u.id != self.cloaked[u.seat.index()] {
                let d = p.dist2(u.pos);
                let threat = defend.0 != 0 && u.victim == defend.0 && (u.windup != 0 || u.cool > defend.1);
                if d >= min * min
                    && if threat != retaliating {
                        threat && d <= range * range
                    } else {
                        d <= best && (out.is_none() || best > 0.01)
                    }
                {
                    retaliating = threat;
                    best = d;
                    out = Some(j)
                }
            }
            best > 0.01 || defend.0 != 0 && !retaliating
        });
        out
    }

    // Gather just before steering, after abilities/knockback. The main unit array is never reordered.
    pub fn prepare(&mut self, r: &Rules, units: &[Body]) {
        self.contacts.clear();
        self.locations.clear();
        self.locations.resize(units.len(), u32::MAX);
        for c in &mut self.cells {
            if c.first == c.end {
                continue;
            }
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
        let mut dx = 0.;
        let mut dz = 0.;
        let mut count = 0;
        let radius = r.units[u.k].body;
        let x = Vec4::splat(u.pos.0);
        let z = Vec4::splat(u.pos.1);
        self.region(u.pos, (radius * 2.).max(1.6), |c| {
            let first = c.quad as usize;
            let n = (c.end - c.first).div_ceil(4) as usize;
            for q in &self.contacts[first..first + n] {
                let ax = x - q.x;
                let az = z - q.z;
                let d2 = ax * ax + az * az;
                let reach = q.radius + Vec4::splat(radius);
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
                    dx += ax[i] * w;
                    dz += az[i] * w;
                    count += 1;
                    if dd == 0. {
                        dx += if u.id < v.id { 0.025 } else { -0.025 }
                    }
                    if count == 6 {
                        return false;
                    }
                }
            }
            true
        });
        P(dx.clamp(-0.09, 0.09), dz.clamp(-0.09, 0.09))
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
    grid.prepare(&r, units);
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
