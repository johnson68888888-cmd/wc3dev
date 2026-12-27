//! Small test controller. Decision offsets depend only on the seat number and difficulty.
use super::*;
use crate::math;
use crate::{game::Sim, orders::Order};
impl Sim {
    pub fn think(&mut self, r: &Rules) {
        for id in members(self.s.teams.ai) {
            let s = &self.s.seats[id];
            if s.eliminated || s.ai.next > self.s.step {
                continue;
            }
            self.as_seat(id, |g| {
                let delay = (6 - g.s.mode.slot(id).ai_level as u32) * CAPACITY as u32;
                g.s.seats[id].ai.next = g.s.step + delay;
                if let Some(cmd) = g.home_order(r)
                    && g.ai_order(r, cmd).is_ok()
                {
                    g.s.seats[id].ai.actions += 1;
                }
            });
        }
    }
    fn home_order(&self, r: &Rules) -> Option<Order> {
        let id = self.s.acting;
        let home = self.s.base(id)?.p;
        for k in [Building::HOUSE, Building::BARRACKS] {
            if self.s.sites.iter().any(|b| b.seat == id && b.k == k) {
                continue;
            }
            let offset = (r.buildings[k].width % 2) as f32 * 0.5;
            let p = P(math::floor(home.0) + offset, math::floor(home.1) + offset);
            for (x, z) in [(6., 0.), (-6., 0.), (0., -6.), (6., -6.), (-6., -6.), (9., 6.), (-9., 6.)] {
                let q = p.offset(x, z);
                if self.placement(r, k, q, false).is_ok() {
                    return Some(Order::Build { k, p: q, vertical: false });
                }
            }
        }
        let guards: Vec<_> = self
            .s
            .units
            .iter()
            .filter(|u| u.seat == id && u.alive() && !u.hold && u.goal.is_none() && !self.s.tactics.active(u.id))
            .map(|u| u.id)
            .collect();
        if !guards.is_empty() {
            return Some(Order::Hold { units: guards });
        }
        let b = self
            .s
            .sites
            .iter()
            .find(|b| b.seat == id && b.ready() && b.k == Building::BARRACKS && b.queue.is_empty())?;
        Some(Order::Train { k: UnitKind::RANGER, site: b.id })
    }
}
