//! The tooltips and the combat cache call the same upgrade formulas, including the maximum-rank tier increase.
use super::*;
use crate::math;
impl Gear {
    fn tier(&self, d: &Stores, level: usize, a: Affix, skill: bool) -> Affix {
        if level < d.upgrade.max || a.t <= 1 {
            return a;
        }
        let base = if skill { d.skill[a.k].v / d.skill_roll.t3_mid } else { d.affix_scale(a.k, self.lv) };
        let tier = &d.tiers[(a.t - 1) as usize];
        let u = ((a.v / base - tier.lo) / (tier.hi - tier.lo)).clamp(0., 1.);
        let v = d.value(a.k, self.lv, a.t - 1, u, skill);
        Affix { k: a.k, v: if skill { v } else { v.max(a.v) }, t: a.t - 1 }
    }
    pub fn values(&self, d: &Stores, kit: &Kit) -> impl Iterator<Item = Affix> + '_ {
        self.values_at(d, self.effective(d, kit))
    }
    /// The affixes as they would count at this upgrade level.
    pub fn values_at(&self, d: &Stores, level: usize) -> impl Iterator<Item = Affix> + '_ {
        let mut list = [Affix::default(); 8];
        for (i, &a) in self.aff.iter().enumerate() {
            let mut x = self.raised(d, a, level);
            if i == 0 && level >= d.upgrade.tiers[1] {
                x.v *= 1. + d.upgrade.main
            }
            list[i] = x
        }
        list.into_iter().take(self.aff.len())
    }
    pub fn raised(&self, d: &Stores, a: Affix, level: usize) -> Affix {
        let mut x = self.tier(d, level, a, false);
        x.v *= 1. + level as f32 * d.upgrade.step;
        x
    }
    pub fn skill_bonus(&self, d: &Stores, kit: &Kit) -> Option<Affix> {
        let level = self.effective(d, kit);
        let mut x = self.tier(d, level, self.skill?, true);
        let step = d.skill[x.k].step;
        x.v = math::floor((x.v * (1. + level as f32 * d.upgrade.step) / step) + 0.5) * step;
        Some(x)
    }
    pub fn gem_mul(&self, d: &Stores, kit: &Kit) -> f32 {
        if self.effective(d, kit) >= d.upgrade.tiers[2] { 1. + d.upgrade.gem } else { 1. }
    }
    pub fn growth(&self, d: &Stores) -> u32 {
        (self.grow.unwrap_or_default() / d.growth.per).min(d.growth.cap)
    }
}
impl Stores {
    pub fn verify(&self) -> bool {
        let order = [
            "splash", "recovery", "dmg", "hp", "armor", "rate", "crit", "critMul", "evade", "range", "spd", "main",
            "str", "agi", "int",
        ];
        for (i, v) in order.iter().enumerate() {
            if self.affixes.get(i).is_none_or(|item| &item.key != v) {
                return false;
            }
        }
        let names = [
            "quake",
            "bastion",
            "tempest",
            "gale",
            "rime",
            "glacier",
            "thunder",
            "split",
            "ember",
            "corpse",
            "dawnplate",
            "cloak",
            "solar",
            "raven",
            "lion",
            "wing",
            "rampart",
            "dusk",
            "legate",
            "laurel",
            "dread",
            "rift",
            "resolve",
            "cyclone",
            "mirror",
            "marrow",
            "drake",
        ];
        for (i, v) in names.iter().enumerate() {
            if self.legends.get(i).is_none_or(|item| &item.key != v) {
                return false;
            }
        }
        self.kinds.iter().all(|k| k.special.len() >= 3)
            && self.artifact_source < self.source.len()
            && (0.0..=100.).contains(&self.altar_reach)
            && self.artifacts.iter().all(|a| {
                !a.name.is_empty()
                    && !a.codex_id.is_empty()
                    && a.q == PURPLE
                    && (1..=10).contains(&a.hero_lv)
                    && a.gold >= 0
                    && a.essence > 0
                    && self.bases.get(a.base).is_some_and(|b| b.slot < WORN)
                    && a.effect.jumps <= 64
                    && a.effect.extra_ghoul <= 64
            })
    }
}
