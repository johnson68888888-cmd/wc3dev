//! Guns stand beside the gate, behind the wall and round the nests, never in a mouth or on the court.
use super::line::Line;
use super::*;
use std::f32::consts::PI;

impl Sim {
    fn guns(&self, r: &Rules) -> impl Iterator<Item = &Site> {
        self.s.sites.iter().filter(|b| b.seat == self.s.acting && b.hp > 0. && r.buildings[b.k].range > 0.)
    }
    /// Raises the first of `order` that the colony can have at this spot.
    fn post(&mut self, r: &Rules, p: P, order: &[Building]) -> bool {
        let g = &r.outworks.guns;
        if self.guns(r).any(|b| b.p.dist2(p) < math::square(g.clearance)) {
            return false;
        }
        let id = self.s.acting;
        let near = self.s.sites.iter().filter(|b| b.seat == id && b.ready() && nest(b.k));
        let Some(home) = near.min_by(|a, b| a.p.dist2(p).total_cmp(&b.p.dist2(p))).map(|b| b.id) else { return false };
        let keep = g.stock[r.horde_tier(self.s.difficulty)];
        order.iter().any(|&k| {
            let Some(c) = self.s.seats[id].colony.as_ref() else { return false };
            let paid = r.colony.plot(k).is_some_and(|d| c.goods[0] >= d.goods[0] + keep);
            let spot = self.plot_at(r, p, k, 0., 0.);
            paid && spot.is_some_and(|p| self.direct_horde(r, id, Action::Grow { site: k, p, home }).is_ok())
        })
    }
    fn cover_nest(&mut self, r: &Rules, turn: u32) {
        let g = &r.outworks.guns;
        let homes: Vec<_> = self.s.sites.iter().filter(|b| b.seat == self.s.acting && b.ready() && nest(b.k)).collect();
        let Some(home) = homes.get(turn as usize % homes.len().max(1)) else { return };
        let (at, reach) = (home.p, r.buildings[home.k].width as f32 * 0.5 + g.offset);
        if self.guns(r).filter(|b| b.p.dist2(at) < math::square(g.remote)).count() >= g.shield {
            return;
        }
        let order =
            if turn.is_multiple_of(2) { [B::BINDER, B::SPEWER, B::HURLER] } else { [B::HURLER, B::SPEWER, B::BINDER] };
        for j in &g.flanks {
            let angle = (turn as f32 + j) * PI / 4.;
            if self.post(r, at.offset(math::cos(angle) * reach, math::sin(angle) * reach), &order) {
                return;
            }
        }
    }
    /// One gun on a side of the gate, or at the far end of the court.
    fn flank(&mut self, r: &Rules, line: &Line, side: f32, rear: bool) -> bool {
        let g = &r.outworks.guns;
        let order: &[Building] = match (rear, side < 0.) {
            (true, _) => &[B::HURLER, B::SPEWER],
            (_, true) => &[B::BINDER, B::SPEWER],
            _ => &[B::SPEWER, B::HURLER],
        };
        let half = if line.yard { r.outworks.wall.bastion } else { line.wing } as f32;
        let aside = side * (half + g.offset + if rear { 1. } else { 0. });
        g.flanks.iter().any(|d| {
            let ahead = (if rear { -line.wing as f32 } else { g.offset }) + d;
            self.post(r, line.spot(ahead, aside), order)
        })
    }
    pub(super) fn defend(&mut self, r: &Rules, line: Option<&Line>) {
        let g = &r.outworks.guns;
        let Some(c) = self.s.seats[self.s.acting].colony.as_ref() else { return };
        let extra = if self.s.overflows(r, c) { g.extra } else { 0 };
        let n = self.guns(r).count();
        if n >= g.max[r.horde_tier(self.s.difficulty)] + extra {
            return;
        }
        let turn = self.s.step / (r.outworks.wall.retry * HZ);
        let Some(line) = line else { return self.cover_nest(r, turn) };
        if turn.is_multiple_of(g.spread) {
            self.cover_nest(r, turn / g.spread);
            if self.guns(r).count() > n {
                return;
            }
        }
        let first = if turn.is_multiple_of(2) { -1. } else { 1. };
        let rear = n >= g.fallback && turn.is_multiple_of(2);
        if ![first, -first].into_iter().any(|side| self.flank(r, line, side, rear)) {
            self.cover_nest(r, turn)
        }
    }
}
