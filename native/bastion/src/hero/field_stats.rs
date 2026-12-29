//! Apply temporary battlefield modifiers after technology and gear.
use super::*;
use crate::math;
impl Sim {
    pub fn stats(&self, r: &Rules, u: &Body) -> Stats {
        let owner = &self.s.seats[u.seat];
        let mut d = if u.hero() {
            owner.sheet.stats
        } else if u.k == GHOUL {
            owner.sheet.ghoul[u.rank as usize]
        } else {
            Stats::from(self.s.actor_spec(r, u.k))
        };
        let h = &owner.leader;
        let t = self.s.step;
        owner.tech.soldier(r, u, &mut d);
        d.damage *= owner.streak.power(r, t);
        d.damage *= owner.frontier.won.attack(r);
        d.regen += owner.frontier.won.recovery(r);
        if !u.hero() && u.k != GHOUL {
            owner.tech.legion.arm(r, &mut d)
        }
        if let Some(&(until, loss)) = owner.rended.get(&u.id)
            && until > t
        {
            d.armor = (d.armor - loss).max(0.);
        }
        if u.condition.sunder > t {
            d.armor = (d.armor - r.wild.stag[2].sunder).max(0.)
        }
        let broken = self.s.band.broken(u.id, t);
        if broken > 0. {
            d.armor = (d.armor - broken).max(0.)
        }
        d.speed *= self.driven(r, u);
        if u.weak > t {
            d.armor = (d.armor - r.war.bite.sunder).max(0.)
        }
        if self.s.teams.guided(u.seat) {
            if owner.kit.haste > t {
                d.speed *= r.stores.buff.haste_spd;
                d.rate *= r.stores.buff.haste_rate
            }
            if owner.kit.double > t {
                d.damage *= r.stores.buff.dmg2x_mul
            }
        }
        if h.id == 0 || !(self.s.teams.guided(u.seat)) {
            return d;
        }
        self.apply_auras(r, u, &mut d);
        d
    }
    fn apply_auras(&self, r: &Rules, u: &Body, d: &mut Stats) {
        let owner = &self.s.seats[u.seat];
        let h = &owner.leader;
        let t = self.s.step;
        if u.hero() {
            if h.active(t) {
                let walls = &r.champion.shield;
                let tier = if h.ward > t { &walls.unbowed } else { &walls.bulwark };
                d.range = d.range.max(tier.out + walls.over);
                if h.ward > t && owner.sheet.has(Perk::Avatar) {
                    d.damage *= r.champion.perks.avatar.dmg_mul
                }
            }
            if h.wind > t
                && let Some(v) = self.s.ability(u.seat, r, WINDWALK)
            {
                d.speed *= v.spd
            }
            if h.storm > t
                && let Some(v) = self.s.ability(u.seat, r, STORM)
            {
                d.speed *= v.spd
            }
        }
        let dd = h.p.dist2(u.pos);
        let wall = &r.stores.sets[1];
        if h.relics.guard && dd <= math::square(wall.armor_r) {
            d.armor += wall.armor
        }
        for a in [AURA, BLOOD, DEATH] {
            if let Some(v) = self.s.ability(u.seat, r, a)
                && dd <= math::square(v.r + owner.sheet.aura)
            {
                if a == DEATH {
                    d.speed *= v.spd;
                    d.regen += v.hps;
                    if u.k == GHOUL {
                        d.rate *= v.ghoul_rate
                    }
                } else {
                    d.rate *= v.rate
                }
                if owner.sheet.has(Perk::AuraCrit) {
                    d.crit = (d.crit + r.champion.perks.aura_crit).min(r.champion.cap.crit)
                }
            }
        }
    }
}
