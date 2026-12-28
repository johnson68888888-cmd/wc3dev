//! Label the open ground by the destination of its reverse path, not straight-line distance.
//! One flood covers all cities. Rebuild the launch strips only if a wave actually needs them.
use super::*;
#[derive(Default)]
pub(super) struct Landing {
    band: [Vec<P>; 4],
    sector: [Vec<P>; 4],
    reserve: Vec<P>,
    outer: Option<(P, u16)>,
}
impl Landing {
    pub(super) fn row(&self, k: usize) -> &[P] {
        [&self.band[k], &self.sector[k], &self.reserve]
            .into_iter()
            .find(|a| !a.is_empty())
            .map_or_else(|| self.outer.as_ref().map_or(&[][..], |x| std::slice::from_ref(&x.0)), Vec::as_slice)
    }
    fn admit(&mut self, r: &Rules, p: P, home: P, dist: u16) {
        if self.outer.is_none_or(|(_, d)| d < dist) {
            self.outer = Some((p, dist));
        }
        if dist < 12 || p.dist2(home) < 20. * 20. {
            return;
        }
        let stage = &r.wave.stage;
        let preferred = (stage.min..=stage.max).contains(&dist) && p.dist2(home) >= math::square(stage.min_dist);
        if dist <= stage.max || self.reserve.len() < 32 {
            self.reserve.push(p)
        }
        let (x, z) = (p.0 - home.0, p.1 - home.1);
        let k = if x.abs() > z.abs() {
            if x > 0. { 1 } else { 3 }
        } else if z > 0. {
            2
        } else {
            0
        };
        if preferred {
            self.band[k].push(p)
        }
        if dist <= stage.max || self.sector[k].len() < 32 {
            self.sector[k].push(p)
        }
    }
}
impl Sim {
    /// The briefing and the wave generator consult the same strips. Reading them costs no random draws.
    pub(crate) fn city_lane(&self, r: &Rules, city: SeatId, k: usize) -> &[P] {
        let f = &self.field;
        let cities = f.lanes.cities.get_or_init(|| {
            let mut towns = Vec::new();
            towns.resize_with(self.s.mode.seats.len(), Landing::default);
            let mut add = |p: P, i: usize| {
                let dist = f.dist[i];
                if dist == u16::MAX || f.cells[i] != 0 {
                    return;
                }
                let id = f.destinations[i];
                towns[id.index()].admit(r, p, self.s.mode.slot(id).spawn, dist)
            };
            if self.s.trip.is_none() {
                for i in (0..ARENA * ARENA).step_by(3) {
                    let p = P::from_tile(i, ARENA);
                    add(p, p.cell())
                }
            } else {
                for &(p, i) in &f.lanes.clear {
                    add(p, i)
                }
            }
            towns
        });
        cities[city.index()].row(k)
    }
}
