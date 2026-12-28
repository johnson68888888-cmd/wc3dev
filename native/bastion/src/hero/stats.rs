//! Derived values are refreshed on summon, growth, equipment and talent changes.
use super::*;
use crate::kinds::Building;
use crate::math;
use crate::space::reach::Reach;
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
    fn grow(&mut self, r: &Rules, primary: usize, gain: [f32; 3]) {
        let pts = &r.champion.per_point;
        self.hp += gain[0] * pts.hp;
        self.damage += gain[primary] * pts.dmg;
        self.regen += gain[0] * pts.regen;
        self.armor += gain[1] * pts.armor;
        self.rate /= 1. + gain[1] * pts.aspd;
        self.mana += gain[2] * pts.mana;
        self.recovery += gain[2] * pts.mana_regen;
    }
}
#[derive(Default, Clone, Copy)]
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
            d.hp = math::round(
                factor
                    * (d.hp * scale * if frenzy { f.hp_mul } else { 1. } + (own.hp - bare.hp).max(0.) * g.inherit.hp),
            );
            d.damage = math::round(factor * (d.damage * scale + (own.damage - bare.damage).max(0.) * g.inherit.dmg));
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
        self.sheet_with(r, &self.seats[self.acting].kit.mods)
    }
    /// The hero at its level with no gear, talents or skills.
    pub fn plain_stats(&self, r: &Rules) -> Stats {
        let seat = &self.seats[self.acting];
        let Some(k) = seat.hero else { return Stats::default() };
        let a = &r.champion.kinds[k.hero_slot()];
        let gain = a.gain.map(|v| v * seat.leader.level.saturating_sub(1) as f32);
        let mut d = Stats::from(&r.units[k]);
        d.grow(r, a.primary, gain);
        let (hp, dmg) = self.veteran(r);
        d.hp *= 1. + hp;
        d.damage *= 1. + dmg;
        d
    }
    /// The sheet the hero would have with these gear totals.
    pub fn sheet_with(&self, r: &Rules, mods: &crate::gear::Modifiers) -> Sheet {
        let Some(k) = self.seats[self.acting].hero else { return Sheet::default() };
        let h = &self.seats[self.acting].leader;
        let a = &r.champion.kinds[k.hero_slot()];
        let mut gain = a.gain.map(|v| v * h.level.saturating_sub(1) as f32);
        let bonus = &mods.add;
        gain[a.primary] += bonus[11];
        for i in 0..3 {
            gain[i] += bonus[i + 12]
        }
        let attrs = std::array::from_fn(|j| a.base[j] + gain[j]);
        let mut d = Stats::from(&r.units[k]);
        if self.journey.tree[2] > 0 || self.journey.tree[3] > 0 {
            let (hp, dmg) = self.veteran(r);
            let mut base = d;
            base.grow(r, a.primary, a.gain.map(|v| v * h.level.saturating_sub(1) as f32));
            d.hp += base.hp * hp;
            d.damage += base.damage * dmg;
        }
        d.damage += bonus[2];
        d.hp += bonus[3];
        d.armor += bonus[4];
        d.rate *= mods.interval;
        d.crit += bonus[6];
        d.mul += bonus[7];
        d.evade += bonus[8];
        d.range += bonus[9];
        d.speed += bonus[10];
        d.grow(r, a.primary, gain);
        let mut out = Sheet { stats: d, attrs, cd: 1., amp: [1.; 5], ..Sheet::default() };
        let offset = (k.hero_slot()) * 5;
        for (i, choice) in h.picks.iter().enumerate() {
            if let Some(j) = choice {
                out.gift(&a.talents[i].picks[*j], &r.champion.spells[offset..offset + 5])
            }
        }
        for key in [INSTINCT, CRITICAL] {
            if let Some(v) = self.ability_with(self.acting, r, key, mods) {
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
        let owner = &mut self.s.seats[self.s.acting];
        let h = &mut owner.leader;
        h.mana = (h.mana + (sheet.stats.mana - owner.sheet.stats.mana)).clamp(0., sheet.stats.mana);
        for u in &mut self.s.units {
            if u.seat != self.s.acting || !u.alive() || !(u.hero() || u.k == GHOUL) {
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
        self.s.seats[self.s.acting].sheet = sheet;
        // Every item's gain is measured against the hero as it is now.
        self.s.seats[self.s.acting].kit.touch();
    }
    pub fn avatar_scale(&self, r: &Rules, seat: SeatId) -> f32 {
        if self.s.seats[seat].leader.ward > self.s.step && self.s.seats[seat].sheet.has(Perk::Avatar) {
            r.champion.perks.avatar.scale
        } else {
            1.
        }
    }
    /// Health per second from resting at a friendly fire, or faster at a well or command centre. Heroes never rest.
    fn shelter_regen(&self, r: &Rules, u: &Body) -> f32 {
        let rest = &r.soldier.rest;
        if u.hero() || !self.s.teams.guided(u.seat) {
            return 0.;
        }
        let mut share = 0f32;
        for b in &self.s.sites {
            if b.ready() && self.s.teams.friendly(u.seat, b.seat) && b.p.dist2(u.pos) <= rest.r * rest.r {
                // A building damaged enough to burn gives light too.
                let tech = &self.s.seats[b.seat].tech;
                let lit = b.spec(r, tech).light || b.hp < tech.max_hp(r, b.k) * r.build.ignite;
                share = share.max(if b.k == CC || b.k == Building::WELL {
                    rest.core
                } else if lit {
                    rest.share
                } else {
                    0.
                });
            }
        }
        u.max * share
    }
    pub fn rest(&self, r: &Rules, u: &Body) -> f32 {
        let rate = self.shelter_regen(r, u);
        let foes = self.s.teams.foes(u.seat);
        if rate > 0. && self.near.nearest(r, &self.s.units, u.pos, Reach::to(r.soldier.rest.calm), foes).is_some() {
            return 0.;
        }
        rate
    }
    // Casualties and garrison entries compact the units after the spatial index was used.
    // A dossier is built at this later boundary for just the selected representatives.
    pub(crate) fn rest_in_dossier(&self, r: &Rules, u: &Body) -> f32 {
        let rate = self.shelter_regen(r, u);
        let range = math::square(r.soldier.rest.calm);
        let foes = self.s.teams.foes(u.seat);
        if rate > 0.
            && self.s.units.iter().any(|v| {
                v.seat.in_set(foes)
                    && v.alive()
                    && v.id != self.near.cloaked[v.seat.index()]
                    && v.pos.dist2(u.pos) <= range
            })
        {
            return 0.;
        }
        rate
    }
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
        d
    }
}
