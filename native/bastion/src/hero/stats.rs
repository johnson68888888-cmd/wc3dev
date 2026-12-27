//! Derived values are refreshed on summon, growth, equipment and talent changes.
use super::*;
use serde::Serialize;

#[derive(Default, Clone, Copy, Serialize)]
pub struct Stats {
    pub hp: f32,
    pub regen: f32,
    pub damage: f32,
    pub range: f32,
    pub armor: f32,
    pub speed: f32,
    pub rate: f32,
    pub crit: f32,
    pub evade: f32,
    pub mul: f32,
    pub mana: f32,
    pub recovery: f32,
}
impl Stats {
    pub fn from(d: &Spec) -> Self {
        Self {
            hp: d.hp,
            regen: d.regen,
            damage: d.damage,
            range: d.range,
            armor: d.armor,
            speed: d.speed,
            rate: d.rate,
            crit: d.crit,
            evade: d.evade,
            mul: d.mul,
            mana: d.mana,
            recovery: d.mana_regen,
        }
    }
}
#[derive(Default)]
pub struct Sheet {
    pub stats: Stats,
    pub ghoul: [Stats; 3],
    pub attrs: [f32; 3],
    pub cd: f32,
    pub aura: f32,
    pub amp: [f32; 5],
    pub summon: f32,
    mask: u32,
}
impl Sheet {
    pub fn has(&self, k: Perk) -> bool {
        self.mask & (1 << k as u32) != 0
    }
    fn gift(&mut self, b: &Gift, spells: &[Spell]) {
        let d = &mut self.stats;
        d.hp += b.hp;
        d.damage += b.dmg;
        d.range += b.range;
        d.speed += b.spd;
        d.rate *= b.rate.unwrap_or(1.);
        d.armor += b.armor;
        d.crit += b.crit;
        d.mul += b.crit_mul;
        if let Some(key) = b.perk {
            self.mask |= 1 << key as u32
        }
        self.aura += b.aura_r;
        self.cd *= b.cd_mul.unwrap_or(1.);
        for (i, s) in spells.iter().enumerate() {
            if let Some(amp) = b.amp.get(&s.key) {
                self.amp[i] *= amp
            }
        }
    }
    fn summons(&mut self, r: &Rules, k: UnitKind, mag: f32, h: &Champion) {
        let g = &r.champion.summon;
        let f = &r.champion.perks.ghoul_frenzy;
        let frenzy = self.has(Perk::GhoulFrenzy);
        let factor = 1. + mag * g.per_int + (h.souls / g.souls.per).min(g.souls.max) as f32 * g.souls.step;
        self.summon = factor;
        for lv in 0..self.ghoul.len() {
            let scale = r.champion.spells[RAISE].ranks[lv].scale;
            let bare = &r.units[k];
            let own = &self.stats;
            let mut d = Stats::from(&r.units[GHOUL]);
            d.hp = (factor
                * (d.hp * scale * if frenzy { f.hp_mul } else { 1. } + (own.hp - bare.hp).max(0.) * g.inherit.hp))
                .round();
            d.damage = (factor * (d.damage * scale + (own.damage - bare.damage).max(0.) * g.inherit.dmg)).round();
            d.armor += (own.armor - bare.armor).max(0.) * g.inherit.armor;
            d.rate *= (own.rate / bare.rate).min(1.) * if frenzy { f.rate_mul } else { 1. };
            d.crit = own.crit * g.inherit.crit;
            d.mul = own.mul;
            self.ghoul[lv] = d;
        }
    }
}
impl State {
    pub fn hero_sheet(&self, r: &Rules) -> Sheet {
        let Some(k) = self.hero else { return Sheet::default() };
        let h = &self.leader;
        let a = &r.champion.kinds[k.hero_slot()];
        let pts = &r.champion.per_point;
        let mut gain = a.gain.map(|v| v * h.level.saturating_sub(1) as f32);
        let mods = &self.kit.mods;
        let bonus = &mods.add;
        gain[a.primary] += bonus[11];
        for i in 0..3 {
            gain[i] += bonus[i + 12]
        }
        let attrs = std::array::from_fn(|j| a.base[j] + gain[j]);
        let mut d = Stats::from(&r.units[k]);
        d.damage += bonus[2];
        d.hp += bonus[3];
        d.armor += bonus[4];
        d.rate *= mods.interval;
        d.crit += bonus[6];
        d.mul += bonus[7];
        d.evade += bonus[8];
        d.range += bonus[9];
        d.speed += bonus[10];
        d.hp += gain[0] * pts.hp;
        d.damage += gain[a.primary] * pts.dmg;
        d.regen += gain[0] * pts.regen;
        d.armor += gain[1] * pts.armor;
        d.rate /= 1. + gain[1] * pts.aspd;
        d.mana += gain[2] * pts.mana;
        d.recovery += gain[2] * pts.mana_regen;
        let mut out = Sheet { stats: d, attrs, cd: 1., amp: [1.; 5], ..Sheet::default() };
        let offset = (k.hero_slot()) * 5;
        for (i, choice) in h.picks.iter().enumerate() {
            if let Some(j) = choice {
                out.gift(&a.talents[i].picks[*j], &r.champion.spells[offset..offset + 5])
            }
        }
        for key in [INSTINCT, CRITICAL] {
            if let Some(v) = self.skill(r, key) {
                out.stats.crit += v.chance;
                out.stats.mul += v.mul
            }
        }
        out.stats.crit = out.stats.crit.min(r.champion.cap.crit);
        out.stats.evade = out.stats.evade.min(r.champion.cap.evade);
        if k == UnitKind::FROST_KNIGHT {
            out.summons(r, k, gain[2], h)
        }
        out
    }
}
impl Sim {
    pub fn recalculate(&mut self, r: &Rules, refill: bool) {
        let sheet = self.s.hero_sheet(r);
        let h = &mut self.s.leader;
        h.mana = (h.mana + (sheet.stats.mana - self.sheet.stats.mana)).clamp(0., sheet.stats.mana);
        for u in &mut self.s.units {
            if !u.alive() || !(u.hero() || u.k == GHOUL) {
                continue;
            }
            let max = if u.hero() { sheet.stats.hp } else { sheet.ghoul[u.rank as usize].hp };
            u.hp = if !u.hero() {
                u.hp.min(max)
            } else if refill {
                max
            } else {
                (u.hp + (max - u.max)).clamp(1., max)
            };
            u.max = max;
        }
        self.sheet = sheet;
    }
    pub fn avatar_scale(&self, r: &Rules) -> f32 {
        if self.s.leader.ward > self.s.step && self.sheet.has(Perk::Avatar) {
            r.champion.perks.avatar.scale
        } else {
            1.
        }
    }
    pub fn stats(&self, r: &Rules, u: &Body) -> Stats {
        let mut d = if u.hero() {
            self.sheet.stats
        } else if u.k == GHOUL {
            self.sheet.ghoul[u.rank as usize]
        } else {
            Stats::from(self.s.actor_spec(r, u.k))
        };
        let h = &self.s.leader;
        let t = self.s.step;
        self.s.tech.soldier(r, u, &mut d);
        if u.condition.sunder > t {
            d.armor = (d.armor - r.wild.stag[2].sunder).max(0.)
        }
        if u.weak > t {
            d.armor = (d.armor - r.war.bite.sunder).max(0.)
        }
        if u.ally() {
            if self.s.kit.haste > t {
                d.speed *= r.stores.buff.haste_spd;
                d.rate *= r.stores.buff.haste_rate
            }
            if self.s.kit.double > t {
                d.damage *= r.stores.buff.dmg2x_mul
            }
        }
        if h.id == 0 || !u.ally() {
            return d;
        }
        if u.hero() {
            if h.active(t) {
                let walls = &r.champion.shield;
                let tier = if h.ward > t { &walls.unbowed } else { &walls.bulwark };
                d.range = d.range.max(tier.out + walls.over);
                if h.ward > t && self.sheet.has(Perk::Avatar) {
                    d.damage *= r.champion.perks.avatar.dmg_mul
                }
            }
            if h.wind > t
                && let Some(v) = self.s.skill(r, WINDWALK)
            {
                d.speed *= v.spd
            }
            if h.storm > t
                && let Some(v) = self.s.skill(r, STORM)
            {
                d.speed *= v.spd
            }
        }
        let dd = h.p.dist2(u.pos);
        let wall = &r.stores.sets[1];
        if h.relics.guard && dd <= wall.armor_r.powi(2) {
            d.armor += wall.armor
        }
        for a in [AURA, BLOOD, DEATH] {
            if let Some(v) = self.s.skill(r, a)
                && dd <= (v.r + self.sheet.aura).powi(2)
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
                if self.sheet.has(Perk::AuraCrit) {
                    d.crit = (d.crit + r.champion.perks.aura_crit).min(r.champion.cap.crit)
                }
            }
        }
        d
    }
}
