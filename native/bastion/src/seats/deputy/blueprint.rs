//! Blueprints have no cost or collision until the ordinary build order succeeds.
use super::*;
use crate::{math, probe::Placement, space::footprint};
mod routes;
mod sketch;
pub(crate) use sketch::Sketch;

#[derive(Clone, Serialize, Deserialize)]
#[serde(tag = "action", rename_all = "snake_case", deny_unknown_fields)]
pub(crate) enum Draft {
    Add {
        k: Building,
        p: P,
        q: Option<P>,
        #[serde(default)]
        vertical: bool,
    },
    Remove {
        p: P,
    },
    Recommend,
    Accept,
}
#[derive(Clone, Copy, Serialize, Deserialize)]
pub struct Plot {
    pub k: Building,
    pub p: P,
    pub vertical: bool,
}
impl Plot {
    fn size(self, r: &Rules) -> (i32, i32) {
        r.buildings[self.k].dims(self.vertical)
    }
    pub(crate) fn intersects(self, r: &Rules, p: P, size: (i32, i32)) -> bool {
        let (w, h) = self.size(r);
        (self.p.0 - p.0).abs() * 2. < (w + size.0) as f32 && (self.p.1 - p.1).abs() * 2. < (h + size.1) as f32
    }
    pub(super) fn overlap(&self, r: &Rules, q: &Self) -> bool {
        self.intersects(r, q.p, q.size(r))
    }
    pub(super) fn valid(self, s: &State, r: &Rules) -> bool {
        self.on_grid(s.width(), r)
    }
    fn on_grid(self, width: usize, r: &Rules) -> bool {
        if self.k == CC
            || self.k.index() >= r.buildings.len()
            || r.colony.camp(self.k).is_some()
            || r.unsealed.seal.is_lair(self.k)
        {
            return false;
        }
        let (w, h) = self.size(r);
        let valid = |x: f32, d: i32| 2. * x.abs() + d as f32 <= width as f32 && math::fract(x - d as f32 * 0.5) == 0.;
        valid(self.p.0, w) && valid(self.p.1, h)
    }
    fn in_sight(self, s: &State, r: &Rules) -> bool {
        footprint(self.p, self.size(r)).all(|c| s.visible(P::center(c)))
    }
    fn lane(self, r: &Rules, home: P) -> bool {
        let w = r.buildings[self.k].width;
        let offset = |v: f32| {
            if w == 1 && matches!(self.k, Building::WOOD | Building::STONE) { math::floor(v) + 0.5 } else { v }
        };
        let dx = (self.p.0 - offset(home.0)).abs();
        let dz = (self.p.1 - offset(home.1)).abs();
        dx.min(dz) < (w + r.deputy.gap) as f32 * 0.5 && dx.max(dz) < r.buildings[CC].zone + w as f32 * 0.5
    }
    fn check(self, g: &Sim, r: &Rules) -> Answer {
        let s = &g.s;
        let mut sketch = Sketch::default();
        sketch.update(s);
        sketch.test(g, r, self, &s.seats[s.acting].eyes.mask)
    }
    pub(crate) fn executable(self, g: &Sim, r: &Rules) -> bool {
        self.in_sight(&g.s, r) && g.placement(r, self.k, self.p, self.vertical).is_ok() && self.keeps_routes(g, r)
    }
    pub(crate) fn order(self) -> Order {
        Order::Build { k: self.k, p: self.p, vertical: self.vertical }
    }
}
impl Mind {
    pub(crate) fn reserved(&self, r: &Rules, p: P, size: (i32, i32)) -> bool {
        self.control.as_ref().is_some_and(|d| d.plans.iter().any(|v| v.intersects(r, p, size)))
    }
    pub(crate) fn reviewing(&self) -> bool {
        self.control.as_ref().is_some_and(|c| c.reviewing)
    }
}
impl Sim {
    pub(crate) fn blueprint(&mut self, r: &Rules, draft: Draft) -> Answer {
        let id = self.s.acting;
        let mind = &self.s.seats[id].ai;
        let c = mind.control.as_ref();
        if let Draft::Remove { p } = draft {
            let i = c.and_then(|d| d.plans.iter().position(|b| b.intersects(r, p, (0, 0)))).ok_or("此处没有蓝图")?;
            let d = self.s.seats[id].ai.control();
            d.plans.remove(i);
            if d.plans.is_empty() {
                d.reviewing = false
            }
            return Ok(());
        }
        let home = self.s.base(id).ok_or("尚未建城")?.p;
        if c.is_none_or(|d| d.level == 1) {
            return Err("需要蓝图规划师或更高等级的副官");
        }
        match draft {
            Draft::Accept => {
                if !mind.reviewing() {
                    return Err("没有待确认的方案");
                }
                self.s.seats[id].ai.control().reviewing = false;
            }
            Draft::Recommend => {
                if mind.reviewing() {
                    return Err("请先确认现有方案");
                }
                if c.is_some_and(|d| d.plans.len() >= r.deputy.max_plans) {
                    return Err("蓝图已满");
                }
                self.recommend(r, home)?;
            }
            Draft::Add { k, p, q, vertical } => {
                let mut sketch = Sketch::default();
                sketch.update(&self.s);
                let row = sketch.line(self, r, Plot { k, p, vertical }, q.unwrap_or(p), &self.s.seats[id].eyes.mask);
                let d = self.s.seats[id].ai.control();
                let n = d.plans.len();
                d.plans.extend(row.plots.into_iter().filter(|p| p.1).map(|(p, _, vertical)| Plot { k, p, vertical }));
                if d.plans.len() == n {
                    return Err(row.reason);
                }
            }
            Draft::Remove { .. } => unreachable!(),
        }
        Ok(())
    }
    fn suggest(&mut self, r: &Rules, k: Building, p: P) -> Option<P> {
        let (w, h) = r.buildings[k].dims(false);
        let snap = |x: f32, w: i32| math::floor(x) + (w % 2) as f32 * 0.5;
        let p = P(snap(p.0, w), snap(p.1, h));
        let q = Plot { k, p, vertical: false };
        if q.check(self, r).is_err() || !q.in_sight(&self.s, r) || !self.owns(p, r) || !q.keeps_routes(self, r) {
            return None;
        }
        self.s.seats[self.s.acting].ai.control().plans.push(q);
        Some(p)
    }
    fn recommend(&mut self, r: &Rules, home: P) -> Answer {
        let d = &r.deputy;
        let bearing = self.s.phase().direction;
        let axes = [P(0., -1.), P(1., 0.), P(0., 1.), P(-1., 0.)];
        let mut tries = d.slice - 1 - 2 * d.wall_length as usize;
        for ring in d.tower_ring {
            for i in 0..axes.len() {
                let f = axes[(bearing + i) % axes.len()];
                for flank in [d.gap, -d.gap] {
                    if tries == 0 {
                        return Err("在已探索领地里找不到合适的防线");
                    }
                    tries -= 1;
                    let at =
                        |l: i32, t: i32| home.offset(f.0 * l as f32 + f.1 * t as f32, f.1 * l as f32 + f.0 * t as f32);
                    let Some(p) = self.suggest(r, Building::TOWER, at(ring, flank)) else { continue };
                    self.s.seats[self.s.acting].ai.control().reviewing = true;
                    self.suggest(r, Building::TOWER, at(ring, -flank));
                    let reach = d.front.max(math::ceil((p.0 - home.0).abs().max((p.1 - home.1).abs())) as i32 + d.gap);
                    for s in [-1, 1] {
                        for j in 0..d.wall_length {
                            if self.suggest(r, Building::WOOD, at(reach, s * ((d.gap + 1) / 2 + j))).is_none() {
                                break;
                            }
                        }
                    }
                    return Ok(());
                }
            }
        }
        Err("在已探索领地里找不到合适的防线")
    }
    pub(crate) fn retire_plans(&mut self, r: &Rules, start: usize) {
        let a = &mut self.s.seats[self.s.acting].ai;
        if let Some(d) = &mut a.control
            && (!d.plans.is_empty() || !d.ruins.is_empty())
        {
            d.ruins.retain(|(_, p)| {
                !self.s.sites[start..].iter().any(|b| p.intersects(r, b.p, r.buildings[b.k].dims(b.vertical)))
            });
            d.plans.retain(|p| {
                !self.s.sites[start..].iter().any(|b| p.intersects(r, b.p, r.buildings[b.k].dims(b.vertical)))
            });
            if d.plans.is_empty() {
                d.reviewing = false
            }
        }
    }
}
