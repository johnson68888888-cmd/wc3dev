//! A ground stack has a stable ID. The full gear object only travels to the UI when the inventory changes.
use super::*;
use crate::math;
use std::f32::consts::TAU;
impl Drop {
    pub fn protected(&self, d: &Stores, t: u32) -> bool {
        self.lock && t.saturating_sub(self.step) < ticks(d.loot.lock_t)
    }
    pub fn reclaimable(&self, d: &Stores, t: u32) -> bool {
        !self.gear.spared() && self.gear.q <= d.loot.reclaim_q && !self.protected(d, t)
    }
}
impl Kit {
    pub fn grant(&mut self, cost: &Cost) {
        for (n, v) in self.mats.iter_mut().zip(cost) {
            *n = n.saturating_add(*v)
        }
        self.touch()
    }
    pub fn random_jewel(&mut self, d: &Stores) {
        let k = self.loot.index(3);
        self.jewel(d, 3 + 3 * k)
    }
    pub fn jewel(&mut self, d: &Stores, index: usize) {
        self.mats[index] += 1;
        let mut i = index;
        while i % 3 != 2 {
            self.mats[i + 1] += self.mats[i] / d.combine;
            self.mats[i] %= d.combine;
            i += 1;
        }
        self.touch()
    }
    pub fn melt(&mut self, d: &Stores, g: Gear) {
        self.grant(&d.salvage[g.q]);
        if let Some((k, chance)) = d.bonus[g.q]
            && self.workshop.unit() < chance
        {
            self.mats[k] += 1
        }
        for stone in g.holes.into_iter().flatten() {
            self.jewel(d, stone)
        }
    }
    pub fn put(&mut self, d: &Stores, gear: Gear, p: P, t: u32, lock: bool) {
        if self.drops.len() >= d.loot.drop_cap {
            let i = self
                .drops
                .iter()
                .enumerate()
                .min_by_key(|(_, x)| if x.protected(d, t) { usize::MAX } else { x.gear.q })
                .unwrap()
                .0;
            let evicted = self.drops.remove(i);
            if self.pending == evicted.id {
                self.pending = 0
            }
            self.melt(d, evicted.gear)
        }
        self.serial += 1;
        self.drops.push(Drop { id: self.serial, p, gear, step: t, lock });
        self.touch();
    }
    pub fn offer(&mut self, d: &Stores, kind: usize, lv: u8, p: P) {
        let mut pool = d.kinds[kind].special.clone();
        let mut next = self.loot;
        let keys = std::array::from_fn(|i| {
            let pref = if i == 0 { self.wish.and_then(|k| pool.iter().position(|m| *m == k)) } else { None };
            pool.remove(pref.unwrap_or_else(|| next.index(pool.len())))
        });
        self.serial += 1;
        self.offers.push(Offer { id: self.serial, p, lv, seed: self.loot, keys, wish: self.wish });
        self.touch();
    }
    pub fn loot_roll(&mut self, r: &Rules, key: usize, (p, width): (P, usize), t: u32, wave: u32, hero: Option<usize>) {
        let d = &r.stores;
        let s = &d.source[key];
        if s.extra != [0; 12] {
            self.grant(&s.extra)
        }
        if s.gem_chance > 0. && self.loot.unit() < s.gem_chance {
            self.random_jewel(d)
        }
        let rate = r.preset.loot_rate;
        let chance = rate * s.chance;
        if chance < 1. && self.loot.unit() >= chance {
            if s.miss != [0; 12] {
                self.grant(&s.miss)
            }
            return;
        }
        for _ in 0..s.gems {
            self.random_jewel(d)
        }
        let lv = (wave.max(1) + u32::from(s.bonus)).clamp(d.loot.lv_min as u32, d.loot.lv_max as u32) as u8;
        let extra = if rate > 1. && chance > 1. {
            math::floor(chance - 1.) as usize + usize::from(self.loot.unit() < chance - math::floor(chance))
        } else {
            0
        };
        let count = s.n + extra;
        for i in 0..count {
            let last = i + 1 == count;
            let q = self.quality(d, key, wave, lv, last);
            let gear = self.generate(r, hero, key, lv, q);
            let angle =
                if count > 1 { i as f32 / count as f32 * TAU + self.loot.unit() } else { self.loot.unit() * TAU };
            let dist = d.loot.scatter * if count > 1 { 1. } else { self.loot.unit() };
            let spot = p.offset(math::cos(angle) * dist, math::sin(angle) * dist);
            let pos = if spot.in_grid(width) { spot } else { p };
            if gear.leg.is_some()
                && let Some(kind) = hero
                && (key == 5 || key == 6 && last)
            {
                self.offer(d, kind, lv, pos)
            } else {
                self.put(d, gear, pos, t, false)
            }
        }
    }
    pub fn take_offer(&mut self, r: &Rules, kind: usize, id: u32, k: usize, t: u32) -> ResultText {
        let i = self.offers.iter().position(|o| o.id == id && o.keys.contains(&k)).ok_or("请选择本次提供的传奇")?;
        let mut a = self.offers.remove(i);
        let g = a.seed.ordinary(r, kind, a.lv, ORANGE, Some(k));
        self.put(&r.stores, g, a.p, t, false);
        Ok(())
    }
}
pub fn source(k: UnitKind) -> usize {
    match k {
        UnitKind::FATTY => 1,
        ELITE => 4,
        CHAMPION => 5,
        KING => 6,
        v if crate::war::lord(v) => 6,
        _ => 0,
    }
}
