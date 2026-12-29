//! Choose a colony plot in priority order without drawing random numbers.
use super::*;
use std::f32::consts::{PI, TAU};
struct Growth<'a> {
    game: &'a Sim,
    r: &'a Rules,
    c: &'a Colony,
    w: &'a Wave,
    goal: P,
    homes: Vec<&'a Site>,
}
impl Sim {
    pub(super) fn growth(&self, r: &Rules, i: usize) -> Option<Action> {
        let s = &self.s;
        let id = s.acting;
        let c = s.seats[id].colony.as_ref()?;
        let w = &s.waves[i];
        let staff = |b: &&Site| b.hp > 0. && b.seat == id;
        let homes: Vec<_> = s.sites.iter().filter(staff).filter(|b| nest(b.k) && b.ready()).collect();
        let goal = c.objective.or_else(|| s.alive_cities().find(|&p| s.enemy(p)).map(|p| s.mode.slot(p).spawn))?;
        Growth { game: self, r, c, w, goal, homes }.choose()
    }
}
impl Growth<'_> {
    fn staffed(&self, b: &Site) -> bool {
        b.hp > 0. && b.seat == self.game.s.acting
    }
    fn count(&self, k: Building) -> usize {
        self.game.s.sites.iter().filter(|b| self.staffed(b) && b.k == k).count()
    }
    fn can(&self, k: Building) -> bool {
        let works = |k| self.game.s.sites.iter().any(|b| self.staffed(b) && b.k == k && b.ready());
        self.r.colony.plot(k).is_some_and(|p| self.c.can_pay(p.goods))
            && self.r.buildings[k].needs.iter().all(|&n| works(n))
    }
    fn lot(&self, home: &Site, k: Building) -> Option<Action> {
        let Self { r, c, goal, .. } = *self;
        let d = &r.colony;
        let a = &d.raise;
        let start = home.p.aim(goal) + if k == B::SPIKE { 0. } else { PI };
        let limit = match k {
            B::SPIKE => a.spike_r,
            B::POOL => a.pool_r,
            _ => [0., r.buildings[home.k].zone],
        };
        for &radius in &d.court {
            if !(limit[0]..=limit[1]).contains(&radius) {
                continue;
            }
            for j in 0..a.tries {
                let offset = j.div_ceil(2) as f32 * if j % 2 == 0 { 1. } else { -1. };
                let angle = start + offset * TAU / a.tries as f32;
                if let Some(p) = self.game.plot_at(r, home.p, k, angle, radius)
                    && c.on_soil(p)
                {
                    return Some(Action::Grow { site: k, p, home: home.id });
                }
            }
        }
        None
    }
    fn near(&self, h: &Site, k: Building) -> usize {
        self.game
            .s
            .sites
            .iter()
            .filter(|b| self.staffed(b))
            .filter(|b| b.k == k && h.p.dist2(b.p) <= math::square(self.r.buildings[h.k].zone))
            .count()
    }
    fn choose(&self) -> Option<Action> {
        let Self { r, c, w, .. } = *self;
        let s = &self.game.s;
        let d = &r.colony;
        let a = &d.raise;
        for &h in &self.homes {
            if self.game.under_attack(r, h)
                && self.can(B::SPIKE)
                && self.near(h, B::SPIKE) < a.spikes
                && let Some(build) = self.lot(h, B::SPIKE)
            {
                return Some(build);
            }
        }
        let opening = if c.fire.iter().any(|&n| n > 0.) { B::HOUND } else { B::STITCH };
        for k in [B::FLESH, B::BONE, opening, B::SOUL] {
            if self.count(k) == 0 {
                if !self.can(k) {
                    return None;
                }
                if let Some(order) = self.homes.iter().find_map(|h| self.lot(h, k)) {
                    return Some(order);
                }
            }
        }
        if let Some((home, p, end)) = c.lane {
            if s.step >= end && self.can(B::NEST) {
                return Some(Action::Grow { site: B::NEST, p, home });
            }
            return None;
        }
        let room = self.count(B::NEST) + self.count(B::HIVE) < d.nests.max;
        if self.can(B::NEST) && room && w.next > s.step + a.calm * HZ {
            let best = self.new_nest();
            if best.is_some() {
                return best;
            }
        }
        self.expand()
    }
    fn new_nest(&self) -> Option<Action> {
        let Self { r, goal, .. } = *self;
        let a = &r.colony.raise;
        let mut best = None;
        let mut distance = f32::INFINITY;
        for h in &self.homes {
            for ring in 0..a.rings {
                let reach = a.reach[0] + (a.reach[1] - a.reach[0]) * ring as f32 / (a.rings - 1).max(1) as f32;
                for j in 0..a.tries {
                    let angle = h.p.aim(goal) + j as f32 * TAU / a.tries as f32;
                    if let Some(p) = self.game.plot_at(r, h.p, B::NEST, angle, reach)
                        && p.dist2(h.p) <= math::square(a.reach[1])
                        && p.dist2(goal) < distance
                    {
                        distance = p.dist2(goal);
                        best = Some(Action::Grow { site: B::NEST, home: h.id, p })
                    }
                }
            }
        }
        best
    }
    fn expand(&self) -> Option<Action> {
        let Self { r, c, w, .. } = *self;
        let s = &self.game.s;
        let d = &r.colony;
        let a = &d.raise;
        let tier = r.horde_tier(s.difficulty);
        if s.endless(r)
            && w.number >= s.wave_limit(r)
            && self.count(B::FORBIDDEN) == 0
            && self.can(B::FORBIDDEN)
            && let Some(order) = self.homes.iter().find_map(|h| self.lot(h, B::FORBIDDEN))
        {
            return Some(order);
        }
        let reserve = if d.rate[tier] < 100 { d.campaign_reserve[tier] } else { d.stock[tier] };
        if c.goods[0] >= 2 * d.reserve
            && self.count(B::DEPOT) == 0
            && self.can(B::DEPOT)
            && let Some(order) = self.homes.iter().find_map(|h| self.lot(h, B::DEPOT))
        {
            return Some(order);
        }
        for (j, k) in [B::FLESH, B::BONE, B::SOUL].into_iter().enumerate() {
            if self.count(k) < d.stacks[j]
                && c.goods[0] >= reserve + d.plot(k).unwrap().goods[0]
                && self.can(k)
                && let Some(order) = self.homes.iter().find_map(|h| self.lot(h, k))
            {
                return Some(order);
            }
        }
        for &h in &self.homes {
            for k in [B::POOL, B::TOTEM, B::PIT] {
                let need = if k == B::POOL {
                    w.number >= a.pool_wave && self.near(h, k) < a.pools
                } else {
                    self.near(h, k) == 0
                };
                if self.can(k)
                    && c.goods[0] >= d.reserve + d.plot(k).unwrap().goods[0]
                    && need
                    && let Some(build) = self.lot(h, k)
                {
                    return Some(build);
                }
            }
        }
        None
    }
}
