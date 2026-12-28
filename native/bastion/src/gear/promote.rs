//! A promotion preserves the base and all existing rolls. The new quality can only improve their tier.
use super::*;
impl Gear {
    pub fn candidates(&self, d: &Stores, k: usize) -> Vec<usize> {
        let own = self.slot(d);
        let mut list: Vec<_> =
            d.legends.iter().enumerate().filter_map(|(i, l)| (d.bases[l.base].slot == own).then_some(i)).collect();
        list.sort_by_key(|l| !d.kinds[k].legends.contains(l));
        list.truncate(3);
        list
    }
    fn lift(&mut self, d: &Stores, dice: &mut Dice) {
        let t = d.best(self.lv).max(d.quality[self.q].tier);
        for a in &mut self.aff {
            if a.t <= t {
                continue;
            }
            a.t = t;
            a.v = a.v.max(d.value(a.k, self.lv, t, dice.unit(), false));
        }
        if let Some(a) = &mut self.skill
            && a.t > t
        {
            a.t = t;
            a.v = d.value(a.k, self.lv, t, dice.unit(), true)
        }
        self.holes.resize(self.sockets(d), None);
    }
}
impl Kit {
    pub fn promote(
        &mut self,
        r: &Rules,
        k: usize,
        slot: usize,
        leg: Option<usize>,
        sacrifice: Option<usize>,
    ) -> ResultText {
        let d = &r.stores;
        let g = self.at(slot)?;
        if !matches!(g.q, BLUE | PURPLE) || g.art.is_some() || g.grow.is_some() || g.set.is_some() || g.ink.is_some() {
            return Err("只可升品普通蓝装或紫装");
        }
        let ok = match (g.q, leg, sacrifice) {
            (BLUE, None, None) => true,
            (PURPLE, Some(l), None) => g.candidates(d, k).contains(&l),
            (PURPLE, Some(l), Some(i)) => {
                let other = self.at(i)?;
                other.q == ORANGE && other.leg == Some(l) && !other.keep && other.ink.is_none() && other.grow.is_none()
            }
            _ => false,
        };
        if !ok {
            return Err("请选择可用的传奇效果");
        }
        let price = d.promote[g.q];
        if self.mats[2] < price {
            return Err("升品石不足");
        }
        self.mats[2] -= price;
        if let Some(i) = sacrifice {
            let other = self.slots[i].take().unwrap();
            for s in other.holes.into_iter().flatten() {
                self.jewel(d, s)
            }
        }
        let g = self.slots[slot].as_mut().unwrap();
        g.q += 1;
        let mut pool = d.pool(g, k);
        if !pool.is_empty() {
            g.aff.push(self.workshop.take_affix(r, g, &mut pool, k))
        }
        if g.skill.is_none() {
            self.workshop.skill_roll(d, g, k)
        }
        g.lift(d, &mut self.workshop);
        g.leg = leg;
        Ok(())
    }
}
