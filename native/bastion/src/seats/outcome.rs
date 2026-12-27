//! Match victory follows surviving command centers. The outcome is separate from any one seat's defeat.
use super::*;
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
                self.seats[id].record.fallen = Some(self.step);
                alive &= !id.bit();
                lost |= id.bit();
            }
        }
        let Some(first) = members(alive).next() else {
            let victor = self
                .mode
                .waves
                .first()
                .map(|c| c.seat)
                .filter(|&id| self.mode.waves.iter().all(|w| self.teams.friendly(id, w.seat)));
            self.conclude(victor);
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
}
