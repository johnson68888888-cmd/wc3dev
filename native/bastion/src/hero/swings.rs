//! Additional attacks, melee impact passives and defensive effects. Procs cannot recurse.
use super::*;

impl Sim {
    pub fn roll(&mut self, r: &Rules, d: Stats, hero: bool) -> (f32, bool) {
        if hero
            && self.s.seats[self.s.acting].leader.wind > self.s.step
            && let Some(v) = self.s.skill(r, WINDWALK)
        {
            return (d.damage * v.mul, true);
        }
        let crit = d.crit > 0. && self.s.streams.combat.unit() < d.crit;
        (if crit { d.damage * d.mul.max(2.) } else { d.damage }, crit)
    }
    pub fn hero_hit(&mut self, r: &Rules, j: usize, m: Missile) {
        let mut shot = Strike { attack: m.attack, power: m.damage, ..Strike::default() };
        let t = self.s.step;
        let victim = self.s.units[j];
        if !victim.alive() {
            return;
        }
        let perk = &r.champion.perks;
        let p = victim.pos;
        if self.s.seats[self.s.acting].sheet.has(Perk::StunBlow) && self.s.streams.combat.unit() < perk.stun_blow.chance
        {
            shot.stun = perk.stun_blow.dur
        }
        let frozen = self.s.frozen_host();
        shot.power *= self.s.units[j].winter_hit(r, t, frozen, false);
        let dealt = shot.hit(r, t, self.s.acting, &mut self.s.units[j], &mut self.s.events);
        self.s.events.sharpen(m.critical && dealt > 0.);
        self.s.units[j].cause = crate::seats::Cause::Hero;
        let Some(&i) = self.near.index_of(&self.s.seats[self.s.acting].leader.id) else { return };
        let mut steal =
            if self.s.seats[self.s.acting].sheet.has(Perk::CleaveLeech) { perk.cleave_leech.steal } else { 0. };
        if let Some(v) = self.s.skill(r, BLOOD) {
            steal += v.steal
        }
        let mods = &self.s.seats[self.s.acting].kit.mods;
        self.s.units[i].heal(dealt * (steal + mods.steal) + mods.add[1]);
        self.landed(r, i, j, m);
        if self.s.seats[self.s.acting].sheet.has(Perk::FrostTip) {
            let f = perk.frost_tip;
            self.area(r, p, f.r, Strike { chill: f.dur, ..Strike::default() });
            self.s.action(Act::FrostTip, p, p, f.r, 0.48);
        }
        if m.critical {
            for (key, e) in [(Perk::BladeWave, perk.blade_wave), (Perk::CritBoom, perk.crit_boom)] {
                if !self.s.seats[self.s.acting].sheet.has(key) {
                    continue;
                }
                self.area(r, p, e.r, Strike::magic(r, m.damage * e.pct));
                self.s.action(if key == Perk::BladeWave { Act::BladeWave } else { Act::PierceBoom }, p, p, e.r, 0.45);
            }
        }
        self.gear_cleave(r, p, j, m);
        self.break_stealth(r, m);
        self.blade(r, i, j);
    }
    pub fn break_stealth(&mut self, r: &Rules, m: Missile) {
        let (p, skip, damage) = (m.dst, m.id, m.damage);
        let perk = &r.champion.perks;
        if self.s.seats[self.s.acting].leader.wind > self.s.step
            && let Some(v) = self.s.skill(r, WINDWALK)
        {
            self.s.seats[self.s.acting].leader.wind = 0;
            self.near.cloaked[self.s.acting.index()] = 0;
            let boost =
                if self.s.seats[self.s.acting].sheet.has(Perk::WindNova) { perk.wind_nova } else { Effect::default() };
            let art = self.s.seats[self.s.acting].kit.mods.art;
            let radius = (v.r + boost.r).max(art.nova_r);
            self.area(
                r,
                p,
                radius,
                Strike {
                    stun: boost.stun,
                    skip,
                    burn: art.burn,
                    summon: true,
                    ..Strike::new(r, WINDWALK, damage * v.splash)
                },
            );
            self.s.action(Act::WindNova, p, p, radius, 0.55);
        }
    }
    fn blade(&mut self, r: &Rules, i: usize, j: usize) {
        let p = self.s.units[j].pos;
        let skip = self.s.units[j].id;
        let perk = &r.champion.perks;
        let Some(v) = self.s.skill(r, BLADE) else { return };
        let chance =
            v.chance + if self.s.seats[self.s.acting].sheet.has(Perk::RuneBlade) { perk.rune_blade } else { 0. };
        if !self.s.units[j].alive() || self.s.streams.combat.unit() >= chance {
            return;
        }
        let mut hit = Strike::new(r, BLADE, v.dmg * self.s.seats[self.s.acting].sheet.amp[2]);
        hit.chill = v.slow;
        hit.stun = v.dur;
        hit.hit(r, self.s.step, self.s.acting, &mut self.s.units[j], &mut self.s.events);
        let mut radius = v.r;
        let harvest = perk.soul_harvest;
        if self.s.seats[self.s.acting].sheet.has(Perk::SoulHarvest) {
            radius = harvest.r;
            hit.power *= harvest.pct;
            self.s.units[i].heal(harvest.heal)
        } else {
            hit.power = 0.
        }
        self.area(r, p, radius, Strike { skip, stun: 0., ..hit });
        self.s.action(Act::Frostmourne, p, p, radius, 0.68);
    }
    pub fn claw(&mut self, r: &Rules, j: usize) {
        let u = &mut self.s.units[j];
        let p = u.pos;
        if u.alive() {
            let v = r.champion.spells[RAISE].ranks[0];
            u.chill = u.chill.max(self.s.step + u.strains.slow(r, v.claw))
        } else {
            self.souls(r, 1)
        }
        self.s.action(Act::Claw, p, p, 0.5, 0.3);
    }
    pub fn hero_defend(&mut self, r: &Rules, attacker: &mut Body) -> f32 {
        let t = self.s.step;
        let h = &self.s.seats[self.s.acting].leader;
        if self.s.seats[self.s.acting].sheet.has(Perk::FrostArmor) {
            let f = r.champion.perks.frost_armor;
            Strike { chill: f.slow, ..Strike::magic(r, f.dmg) }.hit(r, t, self.s.acting, attacker, &mut self.s.events);
        }
        if h.ward > t || h.storm > t || !h.visible(t) {
            return 0.;
        }
        if h.wall > t
            && let Some(v) = self.s.skill(r, BULWARK)
        {
            return v.take;
        }
        1.
    }
}
