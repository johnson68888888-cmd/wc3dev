//! First summon adapts any existing items, without rolling again. Reject inconsistent equipment before restore.
use super::*;
impl Gear {
    fn adapt(&mut self, d: &Stores, kind: usize) {
        if self.slot(d) == 0 && self.leg.is_none() {
            self.base = d.kinds[kind].weapon.unwrap_or(self.base)
        }
        for a in self.aff.iter_mut().chain(self.ink.iter_mut().flat_map(|(_, v)| v)) {
            let k = match (kind, a.k) {
                (0, 0) => 9,
                (1.., 9) => 1,
                _ => continue,
            };
            a.v = a.v * d.affixes[k].base / d.affixes[a.k].base;
            a.k = k;
        }
    }
    pub(super) fn valid(&self, d: &Stores, max: u8) -> bool {
        let ok = |a: &Affix| a.k < d.affixes.len() && (1..=5).contains(&a.t) && a.v > 0. && a.v < 100000.;
        self.base < d.bases.len()
            && self.q <= ORANGE
            && (1..=max).contains(&self.lv)
            && self.heir.as_ref().is_none_or(|h| {
                self.art.is_none()
                    && (self.lv..=max).contains(&h.level)
                    && !h.values.is_empty()
                    && h.values.len() <= self.aff.len()
                    && h.values.iter().all(|v| *v > 0. && *v < 100000.)
            })
            && !self.aff.is_empty()
            && self.aff.len() <= 8
            && self.aff.iter().all(ok)
            && self.ink.as_ref().is_none_or(|(i, v)| *i > 0 && *i < self.aff.len() && v.iter().all(ok))
            && self.skill.is_none_or(|a| a.k < 20 && a.v.abs() <= 100. && (1..=5).contains(&a.t))
            && self.holes.len() == self.sockets(d)
            && self.holes.iter().flatten().all(|v| (3..12).contains(v))
            && self.art.is_none_or(|i| {
                d.artifacts.get(i).is_some_and(|a| {
                    self.base == a.base
                        && self.q == a.q
                        && self.leg.is_none()
                        && self.grow.is_none()
                        && self.set.is_none()
                        && self.skill.is_none()
                })
            })
            && self.leg.is_none_or(|k| k < d.legends.len() && self.q == ORANGE)
            && self.set.is_none_or(|(k, i)| k < d.sets.len() && i < 3 && self.q == PURPLE)
    }
}
impl Kit {
    pub fn seed(&mut self, seed: u32, id: SeatId) {
        self.loot = Dice::loot(seed, id);
        self.workshop = Dice::workshop(seed, id);
    }
    pub fn fit(&mut self, r: &Rules, kind: usize) {
        for g in self.slots.iter_mut().flatten().chain(self.drops.iter_mut().map(|x| &mut x.gear)) {
            g.adapt(&r.stores, kind)
        }
        self.touch()
    }
    pub fn valid_bag(&self, d: &Stores, max: u8) -> bool {
        let mut ids = std::collections::HashSet::new();
        let mut id = |i: u32| i > 0 && i <= self.serial && ids.insert(i);
        let leg = |i: usize| i < d.legends.len();
        self.loot.valid()
            && self.workshop.valid()
            && self.serial < 1_000_000_000
            && self.dry <= d.loot.pity_after
            && self.mats.iter().all(|v| *v < 1_000_000_000)
            && self.level.iter().all(|n| *n <= d.upgrade.max)
            && self.wish.is_none_or(leg)
            && self.auto.is_none_or(|q| q <= d.loot.auto_max)
            && self.routine.valid(d)
            && self
                .slots
                .iter()
                .enumerate()
                .all(|(i, x)| x.as_ref().is_none_or(|g| g.valid(d, max) && (i >= WORN || i == g.slot(d))))
            && self.drops.len() <= d.loot.drop_cap
            && self.drops.iter().all(|x| id(x.id) && x.p.inside() && x.gear.valid(d, max))
            && self.offers.iter().all(|x| {
                id(x.id)
                    && x.p.inside()
                    && x.seed.valid()
                    && x.keys.iter().all(|k| leg(*k))
                    && x.wish.is_none_or(leg)
                    && (1..=max).contains(&x.lv)
            })
    }
}
