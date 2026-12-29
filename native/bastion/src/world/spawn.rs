//! Only admit sleepers and wave columns on traversable approach routes. Recompute them when geometry changes.
mod landing;
use super::*;
use crate::math;
#[derive(Default)]
pub struct Lanes {
    pub clear: Vec<(P, usize)>,
    cities: std::sync::OnceLock<Vec<landing::Landing>>,
    bands: [Vec<P>; 4],
    edge: [Vec<P>; 4],
    reserve: Vec<P>,
    distant: Vec<P>,
}
impl Lanes {
    pub fn reset(&mut self, b: Option<&Board>) {
        self.clear.clear();
        let Some(b) = b else { return };
        for (i, t) in b.tiles.iter().enumerate() {
            if t[2] & BROAD == 0 || t[3] > 0 || barred(t[0]) {
                continue;
            }
            let p = P::from_tile(i, b.n);
            self.clear.push((p, p.cell()));
        }
    }
    pub fn route(&mut self, s: &State, r: &Rules, cells: &[u32], dist: &[u16]) {
        for a in self.bands.iter_mut().chain(&mut self.edge) {
            a.clear()
        }
        self.reserve.clear();
        self.distant.clear();
        self.cities.take();
        if s.combined() || s.waves.is_empty() {
            return;
        }
        let Some(trip) = s.trip else { return };
        let home = s.centre();
        let h = trip.n as f32 * 0.5;
        let band = r.region.edge;
        let stage = &r.wave.stage;
        for &(p, i) in &self.clear {
            if cells[i] != 0 || dist[i] == u16::MAX || p.dist2(home) < 26. * 26. {
                continue;
            }
            let ok = (stage.min..=stage.max).contains(&dist[i]) && p.dist2(home) >= math::square(stage.min_dist);
            if ok {
                self.reserve.push(p)
            }
            if p.0.abs().max(p.1.abs()) > h - band.far {
                self.distant.push(p)
            }
            let (dx, dz) = (p.0 - home.0, p.1 - home.1);
            for (j, (a, b, f, w)) in
                [(-p.1, p.0, -dz, dx), (p.0, p.1, dx, dz), (p.1, p.0, dz, dx), (-p.0, p.1, -dx, dz)]
                    .iter()
                    .copied()
                    .enumerate()
            {
                if (band.outer..=band.inner).contains(&(h - a)) && b.abs() <= h - band.side {
                    self.edge[j].push(p)
                }
                if ok && f > 0. && w.abs() <= f * 1.15 {
                    self.bands[j].push(p)
                }
            }
        }
    }
    pub fn row(&self, k: usize) -> &[P] {
        [&self.bands[k], &self.edge[k], &self.reserve, &self.distant]
            .into_iter()
            .find(|v| !v.is_empty())
            .map_or(&[], Vec::as_slice)
    }
}
impl Sim {
    pub fn wave_side(&mut self, r: &Rules) -> usize {
        let random = self.s.streams.spawn.unit();
        if let Some(t) = self.s.trip {
            let sides = &r.maps[t.key].sides;
            if !sides.is_empty() {
                return sides[(random * sides.len() as f32) as usize];
            }
        }
        (random * 4.) as usize
    }
    pub fn wave_point(&mut self, r: &Rules, k: usize, goal: Option<SeatId>) -> P {
        if let Some(town) = goal {
            let count = self.city_lane(r, town, k).len();
            if count > 0 {
                let pick = (self.s.streams.spawn.unit() * count as f32) as usize;
                let p = self.city_lane(r, town, k)[pick];
                let mut d = || (self.s.streams.spawn.unit() - 0.5) * r.region.jitter.min(0.99);
                return p.offset(d(), d());
            }
        }
        let row = self.field.lanes.row(k);
        if self.s.trip.is_some() {
            if !row.is_empty() {
                let p = row[(self.s.streams.spawn.unit() * row.len() as f32) as usize];
                let mut d = || (self.s.streams.spawn.unit() - 0.5) * r.region.jitter;
                return p.offset(d(), d());
            }
            let home = self.s.centre();
            if let Some((i, _)) = self
                .field
                .dist
                .iter()
                .enumerate()
                .filter(|(i, v)| **v != u16::MAX && self.field.cells[*i] == 0)
                .max_by_key(|(_, v)| **v)
            {
                return P::center(i);
            }
            return home;
        }
        let a = self.s.streams.spawn.unit() * 90. - 45.;
        let b = 62. + self.s.streams.spawn.unit() * 14.;
        [P(a, -b), P(b, a), P(a, b), P(-b, a)][k]
    }
    pub fn place_groups(&mut self, r: &Rules) {
        let d = &r.sleep;
        let bases = self.s.sites.iter().filter(|b| b.k == CC).map(|b| b.p).collect::<Vec<_>>();
        let nearest = |q: P| bases.iter().map(|p| p.dist2(q)).fold(f32::INFINITY, f32::min);
        let h = self.s.width() as f32 * 0.5;
        let ring = |h: f32| math::square(h - d.edge) - math::square(d.near);
        let groups = math::round(d.groups as f32 * ring(h) / ring(ARENA as f32 * 0.5)) as usize;
        let choices: Vec<_> = self
            .field
            .lanes
            .clear
            .iter()
            .filter_map(|&(p, i)| {
                (nearest(p) > math::square(d.near)
                    && p.0.abs().max(p.1.abs()) < h - d.edge
                    && self.field.cells[i] == 0
                    && self.field.dist[i] < u16::MAX)
                    .then_some(p)
            })
            .collect();
        if choices.is_empty() {
            return;
        }
        let mut centres: Vec<P> = vec![];
        for _ in 0..d.tries {
            if centres.len() >= groups {
                break;
            }
            let p = choices[(self.s.streams.map.unit() * choices.len() as f32) as usize];
            if centres.iter().all(|c| p.dist2(*c) >= math::square(d.spacing)) {
                centres.push(p)
            }
        }
        self.spawn_sleepers(r, centres, nearest)
    }
    fn spawn_sleepers(&mut self, r: &Rules, centres: Vec<P>, nearest: impl Fn(P) -> f32) {
        let d = &r.sleep;
        let mut amount = 0;
        for (group, centre) in centres.into_iter().enumerate() {
            let source = self.s.mode.waves[group % self.s.mode.waves.len()].seat;
            let distance = math::sqrt(nearest(centre));
            let size = d.size.base + d.size.rand * self.s.streams.map.unit() + d.size.per_metre * distance;
            let n = math::round(size * math::sqrt(self.s.difficulty)) as usize;
            for _ in 0..n {
                if amount >= d.cap {
                    return;
                }
                let p = centre.along(
                    self.s.streams.map.unit() * std::f32::consts::TAU,
                    d.radius * math::sqrt(self.s.streams.map.unit()),
                );
                if !self.field.free(p)
                    || self.field.dist[p.cell()] == u16::MAX
                    || self.board.as_ref().unwrap().tile(p)[3] > 0
                {
                    continue;
                }
                let k = if distance > d.fat_from && self.s.streams.map.unit() < d.fat_chance {
                    UnitKind::FATTY
                } else if self.s.streams.map.unit() < d.runner_chance {
                    UnitKind::RUNNER
                } else {
                    UnitKind::WALKERS[(self.s.streams.map.unit() > 0.5) as usize]
                };
                self.s.spawn(r, source, k, p, true);
                amount += 1;
            }
        }
    }
}
