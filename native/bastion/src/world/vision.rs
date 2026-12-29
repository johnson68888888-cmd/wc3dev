//! Authoritative visibility in 4 m bins. Remember seen ground, never reveal hidden units to the renderer.
use super::*;
use crate::math;
use crate::space::Field;

use serde::{Deserialize, Serialize};
const EXPLORED: u8 = 92;
const LIT: u8 = 255;
#[derive(Clone, Default, Serialize, Deserialize)]
pub struct Eyes {
    pub n: usize,
    pub mask: Vec<u8>,
    #[serde(serialize_with = "crate::digest::visual")]
    pub revision: u32,
}
impl Eyes {
    pub fn valid(&self, s: &State, r: &Rules) -> bool {
        let n = if s.trip.is_some_and(|v| v.fog) { s.width() / r.region.vision.cell } else { 0 };
        self.n == n && self.mask.len() == n * n && self.mask.iter().all(|v| matches!(*v, 0 | EXPLORED | LIT))
    }
    /// Takes over what is lit now. Seen ground stays known. Says whether anything changed.
    fn take(&mut self, light: &Light) -> bool {
        let mut changed = self.mask.len() != light.lit.len();
        self.n = light.n;
        self.mask.resize(light.lit.len(), 0);
        for (old, &lit) in self.mask.iter_mut().zip(&light.lit) {
            let new = if lit { LIT } else { (*old).min(EXPLORED) };
            changed |= new != *old;
            *old = new
        }
        changed
    }
}
/// The ground a set of seats sees together, as far as their night sight reaches. Allies share one.
pub struct Light {
    eyes: u16,
    reach: f32,
    n: usize,
    lit: Vec<bool>,
}
impl Light {
    /// Lights what `p` sees and adds it to `fresh`, bins that are lit already included on request.
    fn look(&mut self, rays: &Sight<'_>, (p, radius, own): (P, f32, u32), mut fresh: Option<&mut Vec<u16>>) {
        let size = rays.r.region.vision.cell as f32;
        let x = math::floor(p.0 / size + self.n as f32 * 0.5) as i32;
        let z = math::floor(p.1 / size + self.n as f32 * 0.5) as i32;
        let n = self.n as i32;
        let limit = math::ceil(radius / size) as i32;
        let o = size * 0.5 - rays.board.n as f32 * 0.5;
        for b in (z - limit).max(0)..=(z + limit).min(n - 1) {
            for a in (x - limit).max(0)..=(x + limit).min(n - 1) {
                let i = (b * n + a) as usize;
                if self.lit[i] && fresh.is_none() {
                    continue;
                }
                let q = P(a as f32 * size + o, b as f32 * size + o);
                if (x == a && z == b) || (p.dist2(q) <= radius * radius && rays.open(p, q, own, false)) {
                    self.lit[i] = true;
                    if let Some(all) = &mut fresh {
                        all.push(i as u16)
                    }
                }
            }
        }
    }
    /// Somebody who moves.
    fn walker(&mut self, rays: &Sight<'_>, p: P, radius: f32) {
        if radius > 0. {
            self.look(rays, (p, radius, 0), None)
        }
    }
    /// Something that stands where it stood the last time.
    fn stand(&mut self, rays: &Sight<'_>, glances: &mut Glances, p: P, radius: f32, own: u32) {
        if radius <= 0. {
            return;
        }
        let spot = (p, radius, own);
        let bins = glances.from(rays.field.revision, spot, || {
            let mut all = vec![];
            self.look(rays, spot, Some(&mut all));
            all
        });
        for &i in bins {
            self.lit[i as usize] = true
        }
    }
}
struct Sight<'a> {
    board: &'a Board,
    field: &'a Field,
    sites: &'a [Site],
    r: &'a Rules,
}
impl Sight<'_> {
    fn open(&self, p: P, q: P, own: u32, shot: bool) -> bool {
        let d = math::sqrt(p.dist2(q));
        if d <= 1.5 {
            return true;
        }
        let dx = (q.0 - p.0) * 0.5 / d;
        let dz = (q.1 - p.1) * 0.5 / d;
        let goal = q.cell();
        let mut last = usize::MAX;
        let level = self.board.tile(p)[1];
        for j in 3..math::ceil(d * 2.) as i32 {
            let pos = p.offset(j as f32 * dx, j as f32 * dz);
            let i = pos.cell();
            if last == i || i == goal {
                continue;
            }
            last = i;
            let cell = self.field.cells[i];
            if cell == 0 || cell == own {
                continue;
            }
            if self.field.trees[i].is_some() {
                if self.board.sample(p) - self.board.sample(q) < self.r.region.height.diff {
                    return false;
                }
            } else if cell != u32::MAX {
                if !shot
                    || !self
                        .sites
                        .iter()
                        .any(|b| b.id == cell && matches!(b.k, Building::WOOD | Building::STONE | Building::GATE))
                {
                    return false;
                }
            } else {
                let tile = self.board.tile(pos);
                if tile[0] == CLIFF && tile[1] > level {
                    return false;
                }
            }
        }
        true
    }
}
impl State {
    pub(crate) fn visible_to(&self, id: SeatId, p: P) -> bool {
        let e = &self.seats[id].eyes;
        shade(p, self.width(), e.n, &e.mask) == LIT
    }
    pub fn visible(&self, p: P) -> bool {
        self.shade(p) == LIT
    }
    pub fn shade(&self, p: P) -> u8 {
        let e = &self.seats[self.acting].eyes;
        shade(p, self.width(), e.n, &e.mask)
    }
}
pub(crate) fn shade(p: P, width: usize, n: usize, mask: &[u8]) -> u8 {
    if n == 0 {
        return LIT;
    }
    let i = p.local(width);
    let size = width / n;
    mask[(i % width) / size + i / width / size * n]
}
impl Sim {
    pub fn vision(&mut self, r: &Rules) {
        let spec = r.region.vision;
        let Some(t) = self.s.trip else { return };
        if !t.fog || !self.s.step.is_multiple_of(spec.step) {
            return;
        }
        let mut lights = vec![];
        for i in 0..self.s.mode.seats.len() {
            let seat = self.s.mode.seats[i].id;
            self.as_seat(seat, |g| g.paint_sight(r, t, &mut lights));
        }
    }
    fn paint_sight(&mut self, r: &Rules, t: defs::Expedition, lights: &mut Vec<Light>) {
        let reach = self.s.sight(r);
        // A fallen commander keeps allied sight. After their whole team is gone they may watch the remaining cities.
        let spectator = self.s.seats[self.s.acting].eliminated && !self.s.alive_cities().any(|id| self.s.friendly(id));
        let eyes = self.s.teams.sharers(self.s.acting) | if spectator { self.s.teams.bases } else { 0 };
        let known = lights.iter().position(|l| l.eyes == eyes && l.reach.to_bits() == reach.to_bits());
        let light = known.unwrap_or_else(|| {
            let n = t.n / r.region.vision.cell;
            lights.push(self.shed_light(r, t, Light { eyes, reach, n, lit: vec![false; n * n] }));
            lights.len() - 1
        });
        let seat = &mut self.s.seats[self.s.acting];
        if seat.eyes.take(&lights[light]) {
            seat.eyes.revision = seat.eyes.revision.wrapping_add(1);
            if !seat.kit.drops.is_empty() {
                seat.kit.touch()
            }
        }
        if self.s.seal.freed != 0 {
            self.s.report_lairs(r);
        }
    }
    fn shed_light(&mut self, r: &Rules, t: defs::Expedition, mut light: Light) -> Light {
        let mut glances = std::mem::take(&mut self.field.glances);
        let rays = Sight { board: self.board.as_ref().unwrap(), field: &self.field, sites: &self.s.sites, r };
        let (eyes, reach) = (light.eyes, light.reach);
        for b in &self.s.sites {
            if b.hp <= 0. || !b.seat.in_set(eyes) {
                continue;
            }
            let d = b.spec(r, &self.s.seats[b.seat].tech);
            light.stand(&rays, &mut glances, b.p, d.sight * if d.light && b.ready() { 1. } else { reach }, b.id);
        }
        for slot in self.s.mode.seats.iter().filter(|slot| slot.id.in_set(eyes)) {
            for (d, c) in r.maps[t.key].layer.sites.iter().zip(&self.s.seats[slot.id].frontier.claims) {
                if c.own && d.kind != crate::frontier::defs::Kind::Cache {
                    light.stand(&rays, &mut glances, d.p(), d.vision, 0);
                }
            }
        }
        for &c in self.s.land.flame.keys() {
            light.stand(&rays, &mut glances, P::center(c), r.region.vision.fire_light, 0);
        }
        for u in self.s.units.iter().filter(|u| u.seat.in_set(eyes) && u.alive()) {
            let radius = r.units[u.k].sight * reach;
            // Who rested in the last step most likely still stands there the next time.
            if u.pos == u.prev && glances.room() {
                light.stand(&rays, &mut glances, u.pos, radius, 0)
            } else {
                light.walker(&rays, u.pos, radius)
            }
        }
        self.field.glances = glances;
        light
    }
    pub fn clear_shot(&self, r: &Rules, p: P, q: P) -> bool {
        let Some(board) = &self.board else { return true };
        let own = self.field.cells[p.cell()];
        Sight { board, field: &self.field, sites: &self.s.sites, r }.open(p, q, own, true)
    }
    pub fn advantage(&self, r: &Rules, p: P, q: P) -> f32 {
        if self.board.is_none() {
            return 1.;
        }
        let h = r.region.height;
        let diff = self.height(p) - self.height(q);
        if diff >= h.diff {
            1. + h.bonus
        } else if diff <= -h.diff {
            1. - h.penalty
        } else {
            1.
        }
    }
}
