//! Experience and kills are resolved once, before dead rows become corpses.
use super::*;
use crate::math;
impl Sim {
    fn fallen_hero(&mut self) {
        let h = &mut self.s.seats[self.s.acting].leader;
        h.id = 0;
        h.relics.aegis = 0;
        h.relics.guard = false;
        h.cast = None;
        h.wall = 0;
        h.ward = 0;
        h.wind = 0;
        h.storm = 0;
    }
    pub fn reward_kills(&mut self, r: &Rules, camp_xp: u32) {
        let bonus = math::round(camp_xp as f32 * r.preset.hero_xp_mul) as u32;
        self.s.seats[self.s.acting].leader.xp = self.s.seats[self.s.acting].leader.xp.saturating_add(bonus);
        if self.s.seats[self.s.acting].leader.id == 0 {
            return;
        }
        let Some(i) = self.s.champion_index() else {
            self.fallen_hero();
            return;
        };
        let owner = &mut self.s.seats[self.s.acting];
        let h = &mut owner.leader;
        h.p = self.s.units[i].pos;
        let mut n = 0;
        let mut gained = bonus > 0;
        for u in &self.s.units {
            if self.s.teams.hostile(self.s.acting, u.seat) && !u.alive() && u.age == 0 {
                n += u32::from(u.slain && u.credit == Some(self.s.acting));
                if self.s.seal.freed > 0 && crate::war::lord(u.k) {
                    continue;
                }
                if u.pos.dist2(h.p) > math::square(r.champion.xp_range) {
                    continue;
                }
                h.xp = h.xp.saturating_add(if crate::war::lord(u.k) {
                    math::round(r.war.spoils.xp as f32 * r.preset.hero_xp_mul) as u32
                } else {
                    math::round(u.max * r.champion.xp_per_hp * r.preset.hero_xp_mul) as u32
                });
                gained = true;
            }
        }
        if n == 0 && !gained {
            return;
        }
        let def = &r.champion;
        if owner.sheet.has(Perk::KillHeal) {
            self.s.units[i].heal(def.perks.kill_heal * n as f32)
        }
        if owner.sheet.has(Perk::KillReset) {
            for cd in &mut h.cooldown[..4] {
                *cd = cd.saturating_sub(ticks(def.perks.kill_reset) * n)
            }
        }
        self.resolve_levels(r, i);
        self.relic_kills(r, n);
    }
    pub(super) fn resolve_levels(&mut self, r: &Rules, i: usize) {
        let def = &r.champion;
        let h = &mut self.s.seats[self.s.acting].leader;
        let before = h.level;
        while def.xp_to.get(h.level as usize - 1).is_some_and(|&xp| h.xp >= xp) {
            h.level += 1
        }
        if h.level != before {
            let ult = (self.s.units[i].k.hero_slot()) * 5 + 4;
            h.skills[4] = def.spells[ult].learn_at.iter().filter(|&&lv| lv <= h.level).count() as u8;
            let p = h.p;
            self.recalculate(r, true);
            self.s.action(Act::Level, p, p, 1.75, 1.5);
        }
    }
}
