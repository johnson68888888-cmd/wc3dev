//! Validate every input before spending stock or advancing the loot generator. Ink choices travel with a piece.
use super::*;
impl Kit {
    pub(super) fn pay(&mut self, cost: &Cost) -> ResultText {
        if self.mats.iter().zip(cost).any(|(have, due)| have < due) {
            return Err("锻造材料不足");
        }
        for (n, due) in self.mats.iter_mut().zip(cost) {
            *n -= due
        }
        Ok(())
    }
    pub fn reclaim(&mut self, d: &Stores, t: u32) -> ResultText {
        let count = self.drops.iter().filter(|x| x.reclaimable(d, t)).count();
        if count < d.loot.reclaim_min {
            return Err("可回收的遗落装备不足");
        }
        let mut i = 0;
        while i < self.drops.len() {
            if self.drops[i].reclaimable(d, t) {
                let v = self.drops.remove(i);
                if self.pending == v.id {
                    self.pending = 0
                }
                self.melt(d, v.gear)
            } else {
                i += 1
            }
        }
        Ok(())
    }
    fn inscribe(&mut self, r: &Rules, k: usize, slot: usize, index: usize) -> ResultText {
        let d = &r.stores;
        let g = self.at(slot)?;
        if g.ink.is_some() || index == 0 || index >= g.aff.len() {
            return Err("请选择可以重铸的副词缀");
        }
        let mut pool = d.pool(g, k);
        if pool.len() < 3 {
            return Err("可替换的词缀不足三项");
        }
        self.pay(&d.reroll)?;
        let g = self.slots[slot].as_mut().unwrap();
        let choices = std::array::from_fn(|_| self.workshop.take_affix(r, g, &mut pool, k));
        g.ink = Some((index, choices));
        Ok(())
    }
    fn socket(&mut self, d: &Stores, slot: usize, hole: usize, new: Option<usize>) -> ResultText {
        let old = *self.at(slot)?.holes.get(hole).ok_or("此处没有插槽")?;
        if old == new {
            return Err("请选择不同的宝石");
        }
        if let Some(j) = new {
            if !(3..12).contains(&j) || self.mats[j] == 0 {
                return Err("没有这颗宝石");
            }
            self.mats[j] -= 1
        }
        if let Some(k) = old {
            self.jewel(d, k)
        }
        self.slots[slot].as_mut().unwrap().holes[hole] = new;
        Ok(())
    }
    fn hammer(&mut self, d: &Stores, slot: usize) -> ResultText {
        let own = self.at(slot)?.slot(d);
        let rank = self.level[own];
        if rank >= d.upgrade.max {
            return Err("已到最高强化等级");
        }
        self.pay(&d.upgrade.cost[rank])?;
        if self.workshop.unit() < d.upgrade.odds[rank] {
            self.level[own] += 1
        }
        Ok(())
    }
    fn clear_bag(&mut self, d: &Stores, q: usize) -> ResultText {
        let mut count = 0;
        for i in WORN..self.slots.len() {
            if self.slots[i].as_ref().is_some_and(|g| g.q <= q && !g.spared()) {
                let g = self.slots[i].take().unwrap();
                self.melt(d, g);
                count += 1;
            }
        }
        if count == 0 {
            return Err("背包中没有符合条件的装备");
        }
        Ok(())
    }
    fn choose_affix(&mut self, slot: usize, pick: Option<usize>) -> ResultText {
        let (i, options) = self.at(slot)?.ink.ok_or("没有待选词缀")?;
        if pick.is_some_and(|v| v >= options.len()) {
            return Err("请重新选择词缀");
        }
        let g = self.slots[slot].as_mut().unwrap();
        if let Some(j) = pick {
            g.aff[i] = options[j]
        }
        g.ink = None;
        Ok(())
    }
    pub fn forge(&mut self, r: &Rules, k: usize, cmd: Action) -> ResultText {
        use Action::*;
        let d = &r.stores;
        match cmd {
            Auto { q, routine } if q.is_none_or(|q| q <= d.loot.auto_max) => {
                if let Some(v) = routine {
                    if !v.valid(d) {
                        return Err("请选择有效的自动设置");
                    }
                    self.routine = v
                }
                self.auto = q
            }
            Hammer { slot } => self.hammer(d, slot)?,
            Melt { slot } => {
                if self.at(slot)?.keep {
                    return Err("装备已锁定");
                }
                let g = self.slots[slot].take().unwrap();
                self.melt(d, g)
            }
            Clear { q } if q <= d.bag.top_q => self.clear_bag(d, q)?,
            Inscribe { slot, index } => self.inscribe(r, k, slot, index)?,
            Decide { slot, pick } => self.choose_affix(slot, pick)?,
            Socket { slot, hole, jewel } => self.socket(d, slot, hole, jewel)?,
            Promote { slot, leg, sacrifice, confirmed } => {
                if sacrifice.is_some() && !confirmed {
                    return Err("请确认消耗这件传奇装备");
                }
                self.promote(r, k, slot, leg, sacrifice)?
            }
            _ => return Err("无法操作此装备"),
        }
        Ok(())
    }
}
