//! Horde target refresh, wind-up and pursuit of soldiers and buildings.
use super::*;
impl Sim {
    pub(crate) fn winding_up(&mut self, r: &Rules, u: &mut Body) -> bool {
        if u.windup > 0 {
            u.windup -= 1;
            if u.windup == 0 {
                self.blow(r, u)
            }
            return true;
        }
        self.s.step < u.cool
    }
    fn refresh_prey(&self, r: &Rules, u: &mut Body) {
        let t = self.s.step;
        let d = &r.units[u.k];
        u.due = t + 5 + u.id % 5;
        u.victim = self.hunt_target(r, u.seat, u.pos);
        if d.skill == crate::rules::Skill::Acid {
            u.due = t + ticks(r.climate.spit.think);
            if u.victim == 0
                && let Some(j) =
                    self.near.nearest(r, &self.s.units, u.pos, Reach::bare(d.range), self.s.teams.foes(u.seat))
            {
                u.victim = self.s.units[j].id;
            }
        }
        u.target_site = false;
    }
    fn prey_in_reach(&self, r: &Rules, u: &Body, seek: bool, raid: bool) -> (Option<P>, bool, u32) {
        let d = &r.units[u.k];
        let mut target = None;
        let mut arm = 0.;
        if !u.target_site
            && let Some(&i) = self.near.index_of(&u.victim)
        {
            let foe = &self.s.units[i];
            target = Some(foe.pos);
            arm = self.claws(r, d, foe)
        }
        let soldier = target.is_some_and(|p| u.pos.dist2(p) <= arm * arm);
        // A rival hive can block the chase far away from all cities. Test its footprint on
        // target refresh only. The shared distance field deliberately leads to human cities.
        let rival = seek
            && self.s.mode.waves.len() > 1
            && self.s.mode.waves.iter().any(|w| self.s.teams.hostile(u.seat, w.seat));
        let site = if !soldier
            && d.skill != crate::rules::Skill::Acid
            && (self.field.dist[u.pos.cell()] <= 4 || rival || raid)
        {
            self.field.site_near(u.seat, u.pos, d.body + r.zombie.reach_building)
        } else {
            0
        };
        (target, soldier, site)
    }
    /// Turns to the soldier or building in reach and begins the blow.
    fn close_in(&mut self, r: &Rules, u: &mut Body, mut target: Option<P>, site: u32) {
        if site != 0 {
            u.target_site = true;
            u.victim = site;
            target = self.s.sites.iter().find(|b| b.id == site).map(|b| b.p);
        }
        u.yaw = u.pos.aim(target.unwrap_or_default());
        // The witch walks with the horde and only stands beside whoever she would have to strike.
        if u.k == r.legion.crowd.witch.unit {
            return;
        }
        let t = self.s.step;
        u.swing = t;
        if r.workshop_troop(u.k) && self.legion_start(r, u, target.unwrap_or(u.pos)) {
            return;
        }
        u.windup = ticks(r.units[u.k].rate * r.zombie.hit_at).max(1);
        u.cool = t + ticks(r.units[u.k].rate);
    }
    /// The order of whoever keeps a great one company.
    fn company_order(&mut self, r: &Rules, u: &Body) -> Option<Option<P>> {
        if r.colony.expansion
            && let Some(order) = self.retinue_order(r, u)
        {
            return Some(order);
        }
        if self.s.seal.freed != 0 { self.escort_order(r, u) } else { None }
    }
    pub(super) fn hunt(&mut self, r: &Rules, u: &mut Body) -> Option<P> {
        let t = self.s.step;
        if u.windup > 0 && r.workshop_troop(u.k) && self.legion_advance(r, u) {
            return None;
        }
        if !u.target_site && u.victim != 0 && self.near.cloaked.contains(&u.victim) {
            u.windup = 0;
            u.due = t;
            u.victim = 0;
        }
        let calling = u.k == r.legion.crowd.witch.unit && t < u.condition.casting;
        if self.winding_up(r, u) || calling {
            return None;
        }
        let seek = t >= u.due;
        if seek {
            self.refresh_prey(r, u);
        }
        let errand = self.s.errand(r, u);
        let (target, soldier, site) = self.prey_in_reach(r, u, seek, errand.is_some());
        if soldier || site != 0 {
            self.close_in(r, u, target, site);
            return None;
        }
        if let Some(q) = target {
            let yaw = u.pos.aim(q);
            if self.field.free(u.pos.offset(math::sin(yaw) * 0.5, math::cos(yaw) * 0.5)) {
                return Some(q);
            }
        }
        if u.victim == 0
            && let Some(order) = self.company_order(r, u)
        {
            return order;
        }
        if let Some(goal) = errand {
            return Some(self.field.walk(u.seat, u.pos, Some(goal)));
        }
        // Whoever gathers at a door stands until his party is complete.
        if u.hold && r.colony.expansion {
            return None;
        }
        Some(self.field.walk(u.seat, u.pos, None))
    }
}
