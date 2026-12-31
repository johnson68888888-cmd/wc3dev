//! Which of the four roads the camp takes: the one whose boss answers the defence that scouts saw. Then its next step,
//! a building for the growth of the camp or an order for one that stands.
use super::learning::Learning;
use super::*;
use std::f32::consts::TAU;

/// The strongest hero and the crowds of soldiers in sight at this thought.
#[derive(Clone, Default, PartialEq)]
pub(super) struct Seen {
    hero: Option<u8>,
    crowds: Vec<(P, u32)>,
}
pub(super) enum Step {
    Raise(Building),
    Order(Action),
}
impl Learning {
    /// The scouts look again.
    pub(in crate::waves::colony) fn look(&mut self) {
        self.seen.hero = None;
        self.seen.crowds.clear();
    }
    pub(in crate::waves::colony) fn sight(&mut self, r: &Rules, s: &State, u: &Body) {
        let d = &r.rites.fear;
        if u.hero() {
            self.seen.hero = self.seen.hero.max(Some(s.seats[u.seat].leader.level));
        } else if let Some(q) = self.seen.crowds.iter_mut().find(|q| q.0.dist2(u.pos) < math::square(d.density)) {
            q.1 += 1
        } else if self.seen.crowds.len() < d.crowds {
            self.seen.crowds.push((u.pos, 1))
        }
    }
    fn remember(&mut self, r: &Rules) {
        let d = &r.rites.fear;
        let crowd = self.seen.crowds.iter().map(|q| q.1.saturating_sub(d.few)).max().unwrap_or(0) as f32 * d.mass;
        let hero = self.seen.hero.map(|level| d.hero + (level as f32).min(d.hero));
        self.fear = [hero.unwrap_or(self.fear[0] * d.memory), crowd.max(self.fear[1] * d.memory)];
    }
    /// How loudly the towers, the hero, the crowd and the walls of the enemy call for the boss of each road.
    fn threats(&self, r: &Rules, reports: &[reports::Report]) -> [f32; 4] {
        let d = &r.rites.fear;
        let guns = reports.iter().filter(|b| b.fire > 0.).count() as f32;
        let walls = reports.iter().filter(|b| matches!(b.defense, Some(mutations::Defense::Wall))).count() as f32;
        [guns * d.gun, self.fear[0], self.fear[1], walls * d.wall]
    }
    fn choose(&mut self, r: &Rules, step: u32, threats: [f32; 4]) {
        let roads = &r.rites.branches;
        // A rite that was paid for is seen through once.
        let sworn = |j: &usize| {
            let k = roads[*j].rite;
            self.open(r, step, *j) && (self.studies(k) || self.knows(k) && self.reigns[*j].deaths == 0)
        };
        if let Some(j) = (0..roads.len()).find(sworn) {
            self.route = j;
            return;
        }
        let mut best = f32::NEG_INFINITY;
        let mut route = self.route;
        for j in (0..roads.len()).filter(|&j| self.open(r, step, j)) {
            let stay = if self.route == j && step < self.settled { r.rites.pivot } else { 0. };
            let score = threats[j] + stay + f32::from(u8::from(self.knows(roads[j].base)));
            if score > best {
                best = score;
                route = j;
            }
        }
        if route != self.route {
            self.route = route;
            self.settled = step + r.rites.commit * HZ;
        }
    }
}
impl Growth<'_> {
    /// The next building on the road to a boss.
    pub(in crate::waves::colony::expansion) fn rites_site(&self) -> Option<Action> {
        match self.game.next_rite(self.r, self.w.number, &self.c.expansion.rites)? {
            Step::Raise(k) if self.can(k) => {
                let lot = self.homes.iter().find_map(|h| self.lot(h, k));
                lot.or_else(|| self.homes.iter().find_map(|h| self.wide_lot(h, k)))
            }
            _ => None,
        }
    }
    /// A temple is wider than the rings the camp builds on. It takes any spot on the rot of a nest.
    fn wide_lot(&self, home: &Site, k: Building) -> Option<Action> {
        let [d, h] = [k, home.k].map(|k| &self.r.buildings[k]);
        let near = (d.width.min(d.depth) + h.width.min(h.depth)) / 2 + 1;
        let tries = self.r.colony.raise.tries * 2;
        (near..=h.zone as i32).find_map(|radius| {
            (0..tries).find_map(|j| {
                let angle = home.p.aim(self.goal) + TAU * j as f32 / tries as f32;
                let p = self.game.plot_at(self.r, home.p, k, angle, radius as f32)?;
                self.c.on_soil(p).then_some(Action::Grow { site: k, p, home: home.id })
            })
        })
    }
}
impl Sim {
    /// What the camp does next for its boss, once it has a farm, a quarry and a tower of souls.
    fn next_rite(&self, r: &Rules, wave: u32, q: &Learning) -> Option<Step> {
        let s = &self.s;
        let site = |k| s.sites.iter().find(|b| b.seat == s.acting && b.hp > 0. && b.k == k);
        let lacks = |k| site(k).is_none();
        if q.nursing().is_some() || [B::FLESH, B::BONE, B::SOUL].into_iter().any(lacks) {
            return None;
        }
        let learn = |kind| {
            let lab = r.rites.study(kind).lab;
            site(lab).map_or(Step::Raise(lab), |b| Step::Order(Action::Study { lab: b.id, kind }))
        };
        let road = &r.rites.branches[q.route];
        // The altar also calls the king and the father back in an endless match. It opens with the first discipline.
        let altar = s.endless(r) && wave >= s.wave_limit(r) && !q.known.is_empty();
        Some(if altar && lacks(B::FORBIDDEN) {
            Step::Raise(B::FORBIDDEN)
        } else if q.reigns.iter().any(|q| q.id > 0) && lacks(B::DEPOT) {
            Step::Raise(B::DEPOT)
        } else if !q.knows(road.base) {
            learn(road.base)
        } else if lacks(road.support) {
            Step::Raise(road.support)
        } else if !q.knows(road.rite) {
            learn(road.rite)
        } else {
            site(road.temple).map_or(Step::Raise(road.temple), |b| Step::Order(Action::Brood { temple: b.id }))
        })
    }
    pub(in crate::waves::colony) fn rites_orders(&mut self, r: &Rules, i: usize) {
        let id = self.s.acting;
        let Some(c) = self.s.seats[id].colony.as_mut() else { return };
        let q = &mut c.expansion.rites;
        q.remember(r);
        let threats = q.threats(r, &c.reports);
        q.choose(r, self.s.step, threats);
        let c = self.s.seats[id].colony.as_ref().unwrap();
        if let Some(Step::Order(cmd)) = self.next_rite(r, self.s.waves[i].number, &c.expansion.rites) {
            let _ = self.direct_horde(r, id, cmd);
        }
        self.call_guards(r);
    }
}
