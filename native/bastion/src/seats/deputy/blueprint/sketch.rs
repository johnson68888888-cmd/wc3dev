//! Verdict for both a mouse drag (read-only survey) and its eventual world order.
use super::*;
use crate::probe::{Verdict, plots};
#[derive(Default)]
pub(crate) struct Sketch {
    home: Option<P>,
    width: usize,
    n: usize,
    plans: Vec<Plot>,
}
impl Sketch {
    pub(crate) fn update(&mut self, s: &State) {
        self.width = s.width();
        self.n = s.seats[s.acting].eyes.n;
        self.home = s.base(s.acting).map(|b| b.p);
        self.plans.clear();
        if let Some(d) = &s.seats[s.acting].ai.control {
            self.plans.extend_from_slice(&d.plans)
        }
    }
    pub(super) fn test(&self, g: &impl Placement, r: &Rules, q: Plot, mask: &[u8]) -> Answer {
        if !q.on_grid(self.width, r) {
            return Err("请选择可规划的建筑和地块");
        }
        if q.lane(r, self.home.ok_or("尚未建城")?) {
            return Err("为主城保留出兵通道");
        }
        if self.plans.len() >= r.deputy.max_plans {
            return Err("蓝图已满");
        }
        if self.plans.iter().any(|p| q.overlap(r, p)) {
            return Err("蓝图已占用此处");
        }
        if mask.len() != self.n * self.n {
            return Err("等待地图同步");
        }
        if footprint(q.p, q.size(r))
            .all(|c| crate::world::vision::shade(P::center(c), self.width, self.n, mask) == u8::MAX)
        {
            g.ground_test(r, q.k, q.p, q.vertical, true)?
        }
        Ok(())
    }
    pub(crate) fn line(&self, g: &impl Placement, r: &Rules, first: Plot, end: P, mask: &[u8]) -> Verdict {
        let mut out = Verdict::default();
        if first.k.index() >= r.buildings.len()
            || [first.p, end].iter().any(|q| q.0.abs().max(q.1.abs()) > self.width as f32)
        {
            out.reason = "请选择地图内的地块";
            return out;
        }
        let mut n = self.plans.len();
        for (p, vertical) in plots(r, first.k, first.p, end, first.vertical) {
            let q = Plot { k: first.k, p, vertical };
            let result = if n >= r.deputy.max_plans { Err("蓝图已满") } else { self.test(g, r, q, mask) };
            if let Err(reason) = result {
                if out.reason.is_empty() {
                    out.reason = reason
                }
            } else {
                n += 1
            }
            out.plots.push((p, result.is_ok(), vertical))
        }
        out
    }
}
