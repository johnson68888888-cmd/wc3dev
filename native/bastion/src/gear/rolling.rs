//! Loot has a separate stream. Changing the equipment in a bag cannot perturb the combat RNG.
use super::*;
use crate::math;
impl Stores {
    pub fn best(&self, lv: u8) -> u8 {
        self.tiers.iter().position(|t| lv >= t.lv).unwrap() as u8 + 1
    }
    pub fn affix_scale(&self, k: usize, lv: u8) -> f32 {
        self.affixes[k].base * (self.roll.lv_base as f32 + self.roll.lv_step as f32 * lv as f32)
    }
    pub fn value(&self, k: usize, lv: u8, t: u8, u: f32, skill: bool) -> f32 {
        let a = &self.tiers[(t - 1) as usize];
        let (base, step) = if skill {
            (self.skill[k].v / self.skill_roll.t3_mid, self.skill[k].step)
        } else {
            (self.affix_scale(k, lv), self.affixes[k].step as f32)
        };
        math::sign(base) * step * math::round(base.abs() * (a.lo + (a.hi - a.lo) * u) / step).max(1.)
    }
    pub fn pool(&self, g: &Gear, kind: usize) -> Vec<usize> {
        self.kinds[kind].pools[g.slot(self)].iter().copied().filter(|k| !g.aff.iter().any(|a| a.k == *k)).collect()
    }
}
impl Dice {
    fn tier(&mut self, d: &Stores, g: &Gear, main: bool) -> u8 {
        let best = d.best(g.lv);
        let worst = best.max(d.quality[g.q].tier);
        (best + self.index((worst + 1 - best) as usize) as u8 - u8::from(main)).max(best)
    }
    fn roll(&mut self, d: &Stores, g: &Gear, k: usize, main: bool) -> Affix {
        let t = self.tier(d, g, main);
        Affix { k, t, v: d.value(k, g.lv, t, self.unit(), false) }
    }
    pub fn take_affix(&mut self, r: &Rules, g: &Gear, pool: &mut Vec<usize>, kind: usize) -> Affix {
        let d = &r.stores;
        let primary = 12 + r.champion.kinds[kind].primary;
        let weight = |i: &usize| {
            if *i < 12 {
                1.
            } else if *i == primary {
                d.roll.primary
            } else {
                d.roll.other
            }
        };
        let mut x = self.unit() * pool.iter().map(weight).sum::<f32>();
        let mut i = 0;
        while i + 1 < pool.len() && x >= weight(&pool[i]) {
            x -= weight(&pool[i]);
            i += 1
        }
        self.roll(d, g, pool.remove(i), false)
    }
    pub fn skill_roll(&mut self, d: &Stores, g: &mut Gear, kind: usize) {
        if g.q < PURPLE || !matches!(g.slot(d), 0 | 5) || (g.q == PURPLE && self.unit() >= d.skill_roll.purple) {
            return;
        }
        let k = kind * 5 + self.index(5);
        let t = self.tier(d, g, false);
        g.skill = Some(Affix { k, t, v: d.value(k, g.lv, t, self.unit(), true) });
        if g.q == PURPLE && g.aff.len() > 1 {
            g.aff.remove(1 + self.index(g.aff.len() - 1));
        }
    }
    pub fn roll_item(&mut self, r: &Rules, kind: usize, base: usize, q: usize, lv: u8) -> Gear {
        let d = &r.stores;
        let key = if d.bases[base].slot == 0 { d.kinds[kind].weapon.unwrap_or(base) } else { base };
        let mut g = Gear { base: key, q, lv, ..Gear::default() };
        let main = self.pick(&d.bases[key].main);
        g.aff.push(self.roll(d, &g, main, true));
        let mut pool = d.pool(&g, kind);
        for _ in 0..d.quality[q].affixes.min(pool.len()) {
            let a = self.take_affix(r, &g, &mut pool, kind);
            g.aff.push(a)
        }
        g.holes.resize(g.sockets(d), None);
        g
    }
    pub fn ordinary(&mut self, r: &Rules, kind: usize, lv: u8, q: usize, leg: Option<usize>) -> Gear {
        let d = &r.stores;
        let base = leg.map_or_else(|| self.pick(&d.kinds[kind].bases), |j| d.legends[j].base);
        let mut g = self.roll_item(r, kind, base, q, lv);
        g.leg = leg;
        self.skill_roll(d, &mut g, kind);
        if q >= PURPLE && (self.unit() < d.stream.double || q == PURPLE && self.unit() < d.stream.extra) {
            self.unit();
        }
        g
    }
}
impl Kit {
    pub fn generate(&mut self, r: &Rules, owner: Option<usize>, source: usize, lv: u8, q: usize) -> Gear {
        let kind = owner.unwrap_or_default();
        let d = &r.stores;
        let s = &d.source[source];
        let dice = &mut self.loot;
        if s.grow > 0. && dice.unit() < s.grow && q < PURPLE {
            let mut g = dice.roll_item(r, kind, d.growth.base, d.growth.q, lv);
            g.grow = Some(0);
            return g;
        }
        if s.set > 0. && dice.unit() < s.set && q < ORANGE {
            let set = dice.index(d.sets.len());
            let piece = dice.index(d.sets[set].pieces.len());
            let mut g = dice.roll_item(r, kind, d.sets[set].pieces[piece].base, PURPLE, lv);
            g.set = Some((set, piece));
            if s.pity {
                self.dry = 0
            }
            return g;
        }
        let leg = if q != ORANGE {
            None
        } else if owner.is_none() {
            dice.unit();
            Some(d.wild)
        } else {
            let pool = &d.kinds[kind].legends;
            let n = pool.len() + if self.wish.is_some() { d.wish_weight - 1 } else { 0 };
            pool.get(dice.index(n)).copied().or(self.wish)
        };
        dice.ordinary(r, kind, lv, q, leg)
    }
    pub fn quality(&mut self, d: &Stores, source: usize, wave: u32, lv: u8, last: bool) -> usize {
        let src = &d.source[source];
        let mut odds = src.odds;
        if source == 5 && wave >= d.loot.orange_night && !self.orange {
            odds[ORANGE] *= d.loot.orange_boost
        }
        let mut n = self.loot.unit() * odds.iter().sum::<f32>();
        let mut q = 0;
        while q < ORANGE && n >= odds[q] {
            n -= odds[q];
            q += 1
        }
        if q == ORANGE && !src.boss && lv < d.loot.orange_from {
            q = PURPLE
        }
        if src.pity {
            if self.dry >= d.loot.pity_after {
                q = q.max(PURPLE)
            }
            self.dry = if q >= PURPLE { 0 } else { self.dry + 1 }
        }
        if last && source == 6 {
            q = q.max(d.loot.king_floor)
        }
        self.orange |= q == ORANGE;
        q
    }
}
