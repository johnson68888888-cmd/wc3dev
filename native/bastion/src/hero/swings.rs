//! Additional attacks, melee impact passives and defensive effects. Procs cannot recurse.
use super::*;

impl Sim {
    pub fn roll(&mut self, r: &Rules, d: Stats, hero: bool) -> (f32, bool) {
        if hero
            && self.s.leader.wind > self.s.step
            && let Some(v) = self.s.skill(r, WINDWALK)
        {
            return (d.damage * v.mul, true);
        }
        let crit = d.crit > 0. && self.s.rand() < d.crit;
        (if crit { d.damage * d.mul.max(2.) } else { d.damage }, crit)
    }
    pub fn extra_arrow(&self, r: &Rules, i: usize) -> Option<(usize, f32)> {
        if !self.sheet.has(Perk::Multishot) {
            return None;
        }
        let e = r.champion.perks.multishot;
        if e.n == 0 {
            return None;
        }
        self.second_target(self.s.units[i].pos, e.r, i).map(|j| (j, e.pct))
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
        if self.sheet.has(Perk::StunBlow) && self.s.rand() < perk.stun_blow.chance {
            shot.stun = perk.stun_blow.dur
        }
        let dealt = shot.hit(r, t, &mut self.s.units[j]);
        let Some(&i) = self.near.ids.get(&self.s.leader.id) else { return };
        let mut steal = if self.sheet.has(Perk::CleaveLeech) { perk.cleave_leech.steal } else { 0. };
        if let Some(v) = self.s.skill(r, BLOOD) {
            steal += v.steal
        }
        self.s.units[i].heal(dealt * steal);
        if self.sheet.has(Perk::FrostTip) {
            let f = perk.frost_tip;
            self.area(r, p, f.r, Strike { chill: f.dur, ..Strike::default() });
            self.s.cue("frostTip", p, p, f.r, 0.48);
        }
        if m.critical {
            for (key, e) in [(Perk::BladeWave, perk.blade_wave), (Perk::CritBoom, perk.crit_boom)] {
                if !self.sheet.has(key) {
                    continue;
                }
                self.area(r, p, e.r, Strike::magic(r, m.damage * e.pct));
                self.s.cue(if key == Perk::BladeWave { "bladeWave" } else { "pierceBoom" }, p, p, e.r, 0.45);
            }
        }
        if let Some(v) = self.s.skill(r, CLEAVE) {
            let radius = v.r + if self.sheet.has(Perk::CleaveLeech) { perk.cleave_leech.r } else { 0. };
            let power = m.damage * v.pct * self.sheet.amp[3];
            self.area(r, p, radius, Strike { skip: victim.id, ..Strike::new(r, CLEAVE, power) });
            self.s.cue("cleave", m.src, p, radius, 0.33);
        }
        self.blade(r, i, j, m.damage);
    }
    fn blade(&mut self, r: &Rules, i: usize, j: usize, damage: f32) {
        let p = self.s.units[j].pos;
        let skip = self.s.units[j].id;
        let perk = &r.champion.perks;
        if self.s.leader.wind > self.s.step
            && let Some(v) = self.s.skill(r, WINDWALK)
        {
            self.s.leader.wind = 0;
            self.near.cloaked = 0;
            let boost = if self.sheet.has(Perk::WindNova) { perk.wind_nova } else { Effect::default() };
            self.area(
                r,
                p,
                v.r + boost.r,
                Strike { stun: boost.stun, skip, ..Strike::new(r, WINDWALK, damage * v.splash) },
            );
            self.s.cue("windNova", p, p, v.r + boost.r, 0.55);
        }
        let Some(v) = self.s.skill(r, BLADE) else { return };
        let chance = v.chance + if self.sheet.has(Perk::RuneBlade) { perk.rune_blade } else { 0. };
        if !self.s.units[j].alive() || self.s.rand() >= chance {
            return;
        }
        let mut hit = Strike::new(r, BLADE, v.dmg * self.sheet.amp[2]);
        hit.chill = v.slow;
        hit.stun = v.dur;
        hit.hit(r, self.s.step, &mut self.s.units[j]);
        let mut radius = v.r;
        let harvest = perk.soul_harvest;
        if self.sheet.has(Perk::SoulHarvest) {
            radius = harvest.r;
            hit.power *= harvest.pct;
            self.s.units[i].heal(harvest.heal)
        } else {
            hit.power = 0.
        }
        self.area(r, p, radius, Strike { skip, stun: 0., ..hit });
        self.s.cue("frostmourne", p, p, radius, 0.68);
    }
    pub fn claw(&mut self, r: &Rules, j: usize) {
        let u = &mut self.s.units[j];
        let p = u.pos;
        if u.alive() {
            let v = r.champion.spells[RAISE].ranks[0];
            u.chill = u.chill.max(self.s.step + ticks(v.claw))
        } else {
            self.souls(r, 1)
        }
        self.s.cue("claw", p, p, 0.5, 0.3);
    }
    pub fn hero_defend(&mut self, r: &Rules, attacker: &mut Body) -> f32 {
        let t = self.s.step;
        let h = &self.s.leader;
        if self.sheet.has(Perk::FrostArmor) {
            let f = r.champion.perks.frost_armor;
            Strike { chill: f.slow, ..Strike::magic(r, f.dmg) }.hit(r, t, attacker);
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
