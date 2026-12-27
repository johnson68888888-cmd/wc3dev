//! Match victory follows surviving command centers. The outcome is separate from any one seat's defeat.
use super::*;
use crate::math;
impl State {
    fn conclude(&mut self, winner: Option<SeatId>) {
        self.winner = winner.map(|id| self.mode.slot(id).team);
        self.end = if winner.is_some_and(|id| self.teams.friendly(id, self.mode.viewer())) { 1 } else { -1 };
    }
    /// Return the seats lost at this boundary. Retire each owner's orders and claims exactly once.
    pub fn resolve_bases(&mut self) -> u16 {
        let mut alive = self.teams.bases;
        let mut lost = 0;
        for id in members(self.teams.bases) {
            if self.seats[id].eliminated {
                alive &= !id.bit()
            } else if self.base(id).is_none() {
                self.seats[id].eliminated = true;
                alive &= !id.bit();
                lost |= id.bit();
            }
        }
        let Some(first) = members(alive).next() else {
            self.conclude(self.mode.waves);
            return lost;
        };
        if self.mode.victory == Victory::LastTeam && members(alive).all(|id| self.teams.friendly(first, id)) {
            self.conclude(Some(first));
        }
        lost
    }
    pub fn survive(&mut self) {
        let winner = members(self.teams.bases).find(|&id| !self.seats[id].eliminated);
        self.conclude(winner)
    }
    pub fn finance(&mut self, r: &Rules) {
        if !self.step.is_multiple_of(HZ * r.income) {
            return;
        }
        for cfg in &self.mode.seats {
            let seat = &mut self.seats[cfg.id];
            if !seat.eliminated {
                seat.gold = (seat.gold + cfg.subsidy.gold).min(99_999_999);
                seat.wood = (seat.wood + cfg.subsidy.wood).min(99_999_999);
            }
        }
    }
    pub fn can_arrive(&mut self, r: &Rules, seat: SeatId, k: UnitKind) -> bool {
        if self.seats[seat].eliminated {
            return false;
        }
        if self.mode.slot(seat).free_waves {
            return true;
        }
        let cost = &r.units[k];
        let s = &mut self.seats[seat];
        let price = cost.gold.max(1);
        if s.gold < price || s.wood < cost.wood {
            return false;
        }
        s.gold -= price;
        s.wood -= cost.wood;
        true
    }
    /// An environmental kill in single-team defense still pays its sole opponent.
    pub fn assign_credit(&mut self) {
        let teams = self.teams;
        for u in &mut self.units {
            if u.alive() || u.age > 0 || u.credit.is_some() {
                continue;
            }
            let possible = teams.foes(u.seat) & teams.guided;
            if possible.is_power_of_two() {
                u.credit = members(possible).next();
            } else if u.camp != 0 {
                u.credit = members(possible).filter(|&id| !self.seats[id].eliminated).min_by(|&a, &b| {
                    u.pos.dist2(self.mode.slot(a).spawn).total_cmp(&u.pos.dist2(self.mode.slot(b).spawn))
                });
            }
        }
    }
}
impl crate::game::Sim {
    pub fn eliminate(&mut self, r: &Rules, lost: u16) {
        for id in members(lost) {
            for b in self.s.sites.iter_mut().filter(|b| b.seat == id) {
                b.hp = 0.;
                // Destruction releases the crew later in this step, after the on-field death sweep.
                for u in &mut b.crew {
                    u.hp = 0.;
                }
            }
            for u in self.s.units.iter_mut().filter(|u| u.seat == id && u.alive()) {
                u.hp = 0.;
                self.s.tactics.cancel(u.id);
            }
            let owner = &mut self.s.seats[id];
            owner.tech.jobs.clear();
            owner.leader.id = 0;
            owner.leader.cast = None;
            owner.leader.relics = Default::default();
            owner.leader.zones.clear();
            owner.leader.dragon = Default::default();
            owner.grants = 0;
            if let Some(t) = self.s.trip {
                for (c, d) in owner.frontier.claims.iter_mut().zip(&r.maps[t.key].layer.sites) {
                    // An opened cache stays spent even when its original claimant is gone.
                    if d.kind != crate::frontier::defs::Kind::Cache {
                        *c = Default::default()
                    }
                }
            }
        }
    }
    /// Ordered troops can assault a hostile base once they reach its perimeter.
    pub fn assault(&mut self, r: &Rules, i: usize, stats: &crate::hero::Stats) -> bool {
        let unit = &self.s.units[i];
        if self.s.teams.foes(unit.seat) & self.s.teams.bases == 0 || stats.damage <= 0. {
            return false;
        }
        let attacker = unit.pos;
        let seat = unit.seat;
        let target = self
            .s
            .sites
            .iter()
            .enumerate()
            .filter(|(_, b)| b.hp > 0. && self.s.teams.hostile(seat, b.seat))
            .filter_map(|(j, b)| {
                let (w, d) = r.buildings[b.k].dims(b.vertical);
                let x = ((attacker.0 - b.p.0).abs() - w as f32 * 0.5).max(0.);
                let z = ((attacker.1 - b.p.1).abs() - d as f32 * 0.5).max(0.);
                let dist = x * x + z * z;
                (dist <= math::square(stats.range) && self.clear_shot(r, attacker, b.p)).then_some((j, dist))
            })
            .min_by(|a, b| a.1.total_cmp(&b.1));
        let Some((j, _)) = target else { return false };
        let target = self.s.sites[j].seat;
        let factor = self.s.fort_factor(r, target);
        let b = &mut self.s.sites[j];
        let spec = b.spec(r, &self.s.seats[target].tech);
        let attacker = &mut self.s.units[i];
        attacker.yaw = attacker.pos.aim(b.p);
        attacker.swing = self.s.step;
        attacker.cool = self.s.step + ticks(stats.rate);
        b.damage(
            self.s.step,
            r.damage(stats.damage * factor, r.units[attacker.k].attack, spec, 0.),
            &mut self.s.events,
        );
        self.s.emit(Event::Melee);
        true
    }
}
