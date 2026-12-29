//! Site construction, repairs, recruitment, logging and shared resource accounting.
mod damage;
use crate::math;
use crate::{game::Sim, model::*};
impl Sim {
    pub fn population(&self, r: &Rules) -> (i32, i32) {
        let mut used =
            self.s.units.iter().filter(|u| u.alive() && u.seat == self.s.acting).map(|u| r.units[u.k].pop).sum::<i32>();
        let mut cap = 0;
        for b in &self.s.sites {
            if b.seat != self.s.acting {
                continue;
            }
            if b.ready() {
                cap += self.s.seats[self.s.acting].tech.design(r, b.k).pop
            }
            used += b.crew.iter().map(|u| r.units[u.k].pop).sum::<i32>();
            for k in &b.queue {
                used += r.units[*k].pop
            }
        }
        (used, cap)
    }
    pub fn revenue(&self, r: &Rules) -> [i32; 4] {
        let [gold, wood] = self.s.frontier_income(r);
        let mut out = [gold, wood, r.storage.gold[0], r.storage.wood[0]];
        for b in self.s.sites.iter().filter(|b| b.seat == self.s.acting && b.ready()) {
            let d = self.s.seats[self.s.acting].tech.design(r, b.k);
            out[0] += d.income[0];
            out[1] += d.income[1];
            if b.k == MILL {
                out[1] += self.wood(b, r)
            }
            if b.k == WAREHOUSE {
                out[2] += r.storage.gold[1];
                out[3] += r.storage.wood[1]
            }
        }
        for income in &mut out[..2] {
            *income = math::round(*income as f32 * r.preset.income_mul) as i32;
        }
        out
    }
    pub fn claims(&self, p: P, r: &Rules) -> Vec<usize> {
        let mut trees = self
            .s
            .trees
            .iter()
            .enumerate()
            .filter(|(i, t)| {
                t.stock > 0
                    && p.dist2(t.p) <= math::square(self.s.seats[self.s.acting].tech.design(r, MILL).saw.0)
                    && !self.s.sites.iter().any(|b| b.trees.contains(i))
            })
            .map(|(i, _)| i)
            .collect::<Vec<_>>();
        trees.sort_by(|a, b| p.dist2(self.s.trees[*a].p).total_cmp(&p.dist2(self.s.trees[*b].p)));
        trees.truncate(self.s.seats[self.s.acting].tech.design(r, MILL).saw.1);
        trees
    }
    fn wood(&self, b: &Site, r: &Rules) -> i32 {
        let (_, _, rate, cap) = self.s.seats[self.s.acting].tech.design(r, MILL).saw;
        (math::floor(b.trees.len() as f32 / rate) as i32).min(cap)
    }
    fn payout(&mut self, r: &Rules) {
        let [g, w, gc, wc] = self.revenue(r);
        self.s.seats[self.s.acting].gold += (gc - self.s.seats[self.s.acting].gold).clamp(0, g);
        let paid = (wc - self.s.seats[self.s.acting].wood).clamp(0, w);
        self.s.seats[self.s.acting].wood += paid;
        // Reclaim open trees after a fire even when felling by the sawmill is disabled.
        let mut available = if r.preset.wood_per_tree == 0 {
            0
        } else if paid == w {
            i32::MAX
        } else {
            math::ceil(paid as f32 / r.preset.income_mul) as i32
        };
        for i in 0..self.s.sites.len() {
            let b = &self.s.sites[i];
            if b.seat != self.s.acting || !b.ready() || b.k != MILL {
                continue;
            }
            let mut amount = self.wood(b, r).min(available);
            available -= amount;
            while amount > 0 && !self.s.sites[i].trees.is_empty() {
                let tree = self.s.sites[i].trees[0];
                let stock = &mut self.s.trees[tree].stock;
                let cut = amount.min(*stock as i32);
                *stock -= cut as u16;
                amount -= cut;
                if *stock == 0 {
                    self.s.sites[i].trees.remove(0);
                    self.changed = true;
                }
            }
            if self.s.sites[i].trees.len() < self.s.seats[self.s.acting].tech.design(r, MILL).saw.1 {
                let free = self.claims(self.s.sites[i].p, r);
                let n = self.s.seats[self.s.acting].tech.design(r, MILL).saw.1 - self.s.sites[i].trees.len();
                self.s.sites[i].trees.extend(free.into_iter().take(n));
            }
        }
    }
    /// Amount received and amount paid, rounded to complete lots. Proposals use the same quote.
    pub(crate) fn barter_quote(r: &Rules, capacity: i32) -> (i32, i32) {
        let rule = &r.storage.barter;
        let gain = (capacity as f32 * rule.lot) as i32 / rule.rate;
        (gain, gain * rule.rate)
    }
    /// Trades one lot of gold for wood, or of wood for gold.
    pub fn barter(&mut self, r: &Rules, wood: bool) -> Result<(), &'static str> {
        let cap = self.revenue(r);
        let (gain, cost) = Self::barter_quote(r, cap[if wood { 2 } else { 3 }]);
        let seat = &mut self.s.seats[self.s.acting];
        if !self.s.sites.iter().any(|b| b.seat == self.s.acting && b.ready() && (b.k == CC || b.k == WAREHOUSE)) {
            return Err("需要指挥中心或物资仓库");
        }
        let (from, to, room) =
            if wood { (&mut seat.gold, &mut seat.wood, cap[3]) } else { (&mut seat.wood, &mut seat.gold, cap[2]) };
        if *from < cost {
            return Err("资源不足");
        }
        if *to + gain > room {
            return Err("仓储已满");
        }
        *from -= cost;
        *to += gain;
        Ok(())
    }
    pub fn cancel(&mut self, r: &Rules, site: u32, slot: Option<usize>) -> Result<(), &'static str> {
        let i = self.site_index(site).ok_or("未选中建筑")?;
        let b = &mut self.s.sites[i];
        let j = slot.unwrap_or(b.queue.len().wrapping_sub(1));
        if j >= b.queue.len() {
            return Err(if b.queue.is_empty() { "队列为空" } else { "这一项已经出兵" });
        }
        let k = b.queue.remove(j);
        // The one in training takes its progress with it.
        if j == 0 {
            b.trained = 0
        }
        let (g, w) = self.training_cost(r, k);
        self.s.seats[self.s.acting].gold += g;
        self.s.seats[self.s.acting].wood += w;
        Ok(())
    }
    pub fn remove(&mut self, r: &Rules, site: u32) -> Result<(), &'static str> {
        let i = self.site_index(site).ok_or("未选中建筑")?;
        if self.s.sites[i].k == CC {
            return Err("无法拆除指挥中心");
        }
        self.release_crew(r, i, None);
        let b = self.s.sites.remove(i);
        self.s.seats[self.s.acting].tech.jobs.retain(|j| j.site != b.id);
        let fraction = if b.ready() { r.build.refund } else { r.build.cancel_refund };
        for k in b.queue {
            let (g, w) = self.training_cost(r, k);
            self.s.seats[self.s.acting].gold += g;
            self.s.seats[self.s.acting].wood += w;
        }
        self.s.seats[self.s.acting].gold += (fraction * r.buildings[b.k].gold as f32) as i32;
        self.s.seats[self.s.acting].wood += (fraction * r.buildings[b.k].wood as f32) as i32;
        self.field.rebuild(&self.s, r);
        self.s.emit(Event::Removed(b.id));
        Ok(())
    }
    pub fn repair_quote(&self, r: &Rules, site: u32) -> Result<(i32, i32), &'static str> {
        let i = self.site_index(site).ok_or("未选中建筑")?;
        self.repair_price(r, &self.s.sites[i])
    }
    pub(crate) fn repair_price(&self, r: &Rules, b: &Site) -> Result<(i32, i32), &'static str> {
        let tech = &self.s.seats[b.seat].tech;
        let hp = b.max_hp(r, tech);
        let missing = 1. - b.hp / hp;
        if !b.ready() || b.hp >= hp || missing < r.build.repair_min || b.repair.is_some() {
            return Err("当前无需修理");
        }
        let (gold, wood, share) = if b.k == Building::GATE {
            let wall = &r.buildings[Building::STONE];
            (wall.gold, wall.wood, (hp - b.hp) / wall.hp)
        } else {
            let base = &r.buildings[b.k];
            let mut cost =
                if b.k == CC { (r.studies.capital.gold, r.studies.capital.wood) } else { (base.gold, base.wood) };
            let level = if b.deep && b.k == Building::FROST { 1 } else { tech.level(b.k) };
            for step in r.designs[b.k].iter().take(level) {
                cost.0 += step.gold;
                cost.1 += step.wood;
            }
            (cost.0, cost.1, missing)
        };
        let price = |n: i32| math::ceil(n as f32 * r.build.repair_cost * share) as i32;
        let (g, w) = (price(gold), price(wood));
        Ok((g, if g == 0 && w == 0 { 1 } else { w }))
    }
    pub fn repair(&mut self, r: &Rules, site: u32) -> Result<(), &'static str> {
        let (g, w) = self.repair_quote(r, site)?;
        let i = self.site_index(site).ok_or("未选中建筑")?;
        let b = &mut self.s.sites[i];
        if self.s.seats[self.s.acting].gold < g || self.s.seats[self.s.acting].wood < w {
            return Err("修理资源不足");
        }
        self.s.seats[self.s.acting].gold -= g;
        self.s.seats[self.s.acting].wood -= w;
        b.repair = Some(b.max_hp(r, &self.s.seats[b.seat].tech) - b.hp);
        Ok(())
    }
    pub fn production(&mut self, r: &Rules) {
        for i in 0..self.s.sites.len() {
            self.produce_at(r, i);
        }
        if self.s.step.is_multiple_of(HZ * r.income) {
            self.payout(r)
        }
    }
    fn produce_at(&mut self, r: &Rules, i: usize) {
        let b = &mut self.s.sites[i];
        if b.seat != self.s.acting {
            return;
        }
        if b.frost_ready(r, &self.s.seats[self.s.acting].tech, self.s.step) {
            self.s.events.push(self.s.step, Event::Built(b.id));
        }
        let d = b.spec(r, &self.s.seats[self.s.acting].tech);
        let hp = b.max_hp(r, &self.s.seats[self.s.acting].tech);
        if b.hp <= 0. {
            return;
        }
        if b.left > 0 {
            b.left -= 1;
            b.hp = (b.hp + hp * (1. - r.build.site_hp) / b.time(d, r) as f32).min(hp);
            if b.left == 0 {
                self.s.seats[self.s.acting].record.run.built += 1;
                if b.k == crate::research::GATE {
                    self.changed = true
                }
                self.s.events.push(self.s.step, Event::Built(b.id))
            }
            return;
        }
        if let Some(left) = b.repair {
            let slow = if b.hit > 0 && self.s.step - b.hit < ticks(r.build.repair_hit_t) {
                r.build.repair_hit_speed
            } else {
                1.
            };
            // A repair order pays only for the damage already sustained. New hits need another order.
            let amount = left.min(slow * hp / ticks(d.seconds.max(r.build.repair_min_t)) as f32);
            b.hp = (b.hp + amount).min(hp);
            b.repair = (b.hp < hp - 0.001 && left - amount > 0.001).then_some(left - amount);
        }
        self.train_at(r, i)
    }
    fn train_at(&mut self, r: &Rules, i: usize) {
        let combined = self.s.combined();
        let b = &mut self.s.sites[i];
        let d = b.spec(r, &self.s.seats[self.s.acting].tech);
        let Some(&k) = b.queue.first() else { return };
        b.trained += 1;
        if b.trained < r.preset.build_ticks(r.units[k].seconds) {
            return;
        }
        let Some(p) = self.field.opening(b.p.offset(0., d.dims(b.vertical).1 as f32 * 0.5 + r.build.door_out)) else {
            return;
        };
        let goal = b.follower(&self.s.units, &self.near).map(|u| u.pos).or(b.rally).or_else(|| {
            let spread = (b.produced % 5 - 2) as f32 * r.build.rally_spread / 4.;
            let ahead = r.build.rally_ahead;
            if combined {
                self.field.exit(b.seat, p, spread, ahead)
            } else {
                self.field.opening(p.offset(spread, ahead))
            }
        });
        b.queue.remove(0);
        b.trained = 0;
        b.produced += 1;
        self.s.spawn(r, self.s.acting, k, p, false);
        self.s.units.last_mut().unwrap().goal = goal;
        if is_hero(k) {
            self.hero_spawned(r, k)
        }
        self.s.emit(Event::Trained);
    }
}
