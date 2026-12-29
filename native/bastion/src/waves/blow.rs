//! Resolve horde melee against buildings and moving defenders.
use super::*;
impl Sim {
    pub fn blow(&mut self, r: &Rules, u: &mut Body) {
        let spec = &r.units[u.k];
        if spec.skill == crate::rules::Skill::Acid {
            self.spit(r, u);
            return;
        }
        let rage = self.s.rage(r);
        if u.target_site {
            self.blow_site(r, u, spec, rage);
        } else if let Some(&i) = self.near.index_of(&u.victim) {
            let target = self.s.units[i];
            let d = self.s.actor_spec(r, target.k);
            let stats = self.stats(r, &target);
            let reach = self.claws(r, spec, &target);
            if !self.s.teams.hostile(u.seat, target.seat)
                || !target.alive()
                || u.pos.dist2(target.pos) > math::square(reach + 0.8)
            {
                return;
            }
            if self.s.streams.combat.unit() < stats.evade {
                self.s.emit(Event::Evaded(target.pos));
                return;
            }
            let factor = if target.hero() { self.as_seat(target.seat, |g| g.hero_defend(r, u)) } else { 1. };
            let power = spec.damage
                * self.s.guard_factor(r, &target)
                * if u.camp > 0 { u.power } else { rage }
                * factor
                * (1. + u.growth * self.s.wave_growth(r).1);
            self.s.units[i].credit = Some(u.seat);
            self.s.units[i].wound(
                r,
                self.s.step,
                r.damage(power, spec.attack, d, stats.armor - d.armor),
                false,
                &mut self.s.events,
            );
            self.s.units[i].hit = self.s.step;
            self.rammed(r, u, None, target.pos);
            if !self.s.units[i].alive() && !target.hero() {
                self.s.feed(r, u.seat, target.seat, r.units[target.k].pop * r.colony.troops.feed_pop);
            }
        }
        self.s.emit(Event::Melee);
    }
    fn blow_site(&mut self, r: &Rules, u: &mut Body, spec: &Spec, rage: f32) {
        if let Some(j) = self.s.sites.iter().position(|b| b.id == u.victim && self.s.teams.hostile(u.seat, b.seat)) {
            let edge = self.s.sites[j].edge(r, u.pos);
            let logs = self.rammed(r, u, Some(j), edge);
            let take = self.s.fort_factor(r, self.s.sites[j].seat);
            let b = &mut self.s.sites[j];
            let factor = 1. - r.studies.garrison.armor * b.crew.len() as f32;
            let house = b.k == Building::HOUSE && b.hp > 0.;
            b.damage(
                self.s.step,
                factor
                    * take
                    * u.strains.siege(r)
                    * r.damage(spec.bdmg * rage * logs, spec.attack, self.s.seats[b.seat].tech.design(r, b.k), 0.)
                        .power,
                &mut self.s.events,
            );
            if house && b.hp <= 0. {
                let owner = b.seat;
                self.s.feed(r, u.seat, owner, r.colony.troops.feed_house);
            }
        }
    }
}
