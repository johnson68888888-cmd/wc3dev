//! Check shops by the edge of their footprints. Rejected transactions leave all state untouched.
use super::*;
use crate::math;
impl Kit {
    fn stack(&self, slot: usize) -> Result<Stack, &'static str> {
        self.belt.get(slot).copied().flatten().ok_or("物品栏为空")
    }
    fn remove(&mut self, slot: usize) {
        let s = self.belt[slot].as_mut().unwrap();
        s.count -= 1;
        if s.count == 0 {
            self.belt[slot] = None
        }
    }
    pub fn arrange(&mut self, d: &Stores, slot: usize, to: usize) -> ResultText {
        let src = self.stack(slot)?;
        if to >= self.belt.len() || slot == to {
            return Err("请选择其他物品栏");
        }
        if let Some(dest) = self.belt[to]
            && src.item == dest.item
            && dest.count < d.items[dest.item].stack
        {
            let moved = src.count.min(d.items[dest.item].stack - dest.count);
            self.belt[to].as_mut().unwrap().count += moved;
            self.belt[slot].as_mut().unwrap().count -= moved;
            if moved == src.count {
                self.belt[slot] = None
            }
        } else {
            self.belt.swap(slot, to)
        }
        Ok(())
    }
}
impl Sim {
    pub fn practice_shop(&mut self, r: &Rules) {
        let d = &r.buildings[SHOP];
        for x in [-5.5, 5.5, -3.5, 3.5] {
            for z in [10.5, 7.5, 14.5] {
                let p = P(x, z);
                if crate::space::footprint(p, d.dims(false)).any(|i| self.field.cells[i] != 0) {
                    continue;
                }
                let id = self.s.next();
                self.s.sites.push(Site { seat: self.s.acting, id, k: SHOP, p, hp: d.hp, ..Site::default() });
                self.field.rebuild(&self.s, r);
                return;
            }
        }
    }
    pub fn trader(&self, r: &Rules) -> ResultText {
        if self.s.seats[self.s.acting].leader.id == 0 {
            return Err("请先召唤或复活英雄");
        }
        if !self.s.trading(r) {
            return Err("请让英雄靠近建成的商店");
        }
        Ok(())
    }
    pub fn buy_supply(&mut self, r: &Rules, k: usize) -> ResultText {
        let d = r.stores.items.get(k).ok_or("无此商品")?;
        self.trader(r)?;
        let owner = &mut self.s.seats[self.s.acting];
        let belt = &mut owner.kit.belt;
        let slot = belt
            .iter()
            .position(|s| s.is_some_and(|v| v.item == k && v.count < d.stack))
            .or_else(|| belt.iter().position(Option::is_none))
            .ok_or("物品栏已满")?;
        if owner.gold < d.gold {
            return Err("金币不足");
        }
        owner.gold -= d.gold;
        belt[slot].get_or_insert(Stack { item: k, count: 0 }).count += 1;
        self.s.emit(Event::Commerce);
        Ok(())
    }
    pub fn exchange(&mut self, r: &Rules, price: i32) -> ResultText {
        self.trader(r)?;
        if self.s.seats[self.s.acting].gold > self.revenue(r)[2] - price {
            return Err("金库空间不足");
        }
        self.s.seats[self.s.acting].gold += price;
        self.s.emit(Event::Commerce);
        Ok(())
    }
    pub fn sell_supply(&mut self, r: &Rules, slot: usize) -> ResultText {
        let stack = self.s.seats[self.s.acting].kit.stack(slot)?;
        let gold = r.stores.items[stack.item].gold;
        self.exchange(r, math::floor(gold as f32 * r.stores.sell) as i32)?;
        self.s.seats[self.s.acting].kit.remove(slot);
        Ok(())
    }
    pub fn use_supply(&mut self, r: &Rules, slot: usize) -> ResultText {
        let stack = self.s.seats[self.s.acting].kit.stack(slot)?;
        let i = self.s.champion_index().ok_or("英雄尚未复活")?;
        let d = &r.stores.items[stack.item];
        let t = self.s.step;
        if self.s.seats[self.s.acting].kit.ready[d.group] > t {
            return Err("同类物品冷却中");
        }
        let p = self.s.units[i].pos;
        if d.heal > 0. {
            let u = &mut self.s.units[i];
            if u.hp >= u.max {
                return Err("生命值已满");
            }
            u.heal(d.heal);
            self.s.action(Act::Drink, p, p, 1., 0.65);
        } else if d.haste > 0. {
            self.s.seats[self.s.acting].kit.haste = self.s.seats[self.s.acting].kit.haste.max(t + ticks(d.haste));
            self.s.action(Act::Haste, p, p, 1.6, 0.82);
        } else {
            let cc = self.s.base(self.s.acting).ok_or("指挥中心已失守")?;
            self.recall(i, p, cc.p.offset(0., r.buildings[CC].width as f32 * 0.5 + 1.8), d.tp, d.tp_heal);
        }
        self.s.seats[self.s.acting].kit.ready[d.group] = t + ticks(d.cd);
        self.s.seats[self.s.acting].kit.remove(slot);
        self.s.emit(Event::Advancement);
        Ok(())
    }
    fn recall(&mut self, hero: usize, p: P, home: P, radius: f32, heal: f32) {
        let mut n = 0;
        for j in std::iter::once(hero).chain((0..self.s.units.len()).filter(|i| *i != hero)) {
            let u = &mut self.s.units[j];
            if !self.s.teams.friendly(self.s.acting, u.seat) || !u.alive() || u.pos.dist2(p) > math::square(radius) {
                continue;
            }
            let target = if n < 150 {
                home.offset(((n % 5) as f32 - 2.) * 1.1, (n / 5) as f32 * 1.1)
            } else {
                home.along(n as f32 * 2.3999631, math::sqrt(n as f32).min(EDGE - 12.))
            };
            let q = self.field.opening(P::center(target.cell())).or_else(|| self.field.opening(home)).unwrap_or(u.pos);
            u.pos = q;
            u.prev = q;
            self.s.tactics.cancel(u.id);
            u.goal = None;
            u.portal = 0;
            u.hold = false;
            u.post = 0;
            u.due = 0;
            u.windup = 0;
            u.victim = 0;
            u.lift = Default::default();
            u.heal(heal);
            n += 1;
        }
        self.s.seats[self.s.acting].kit.pending = 0;
        let q = self.s.units[hero].pos;
        self.s.seats[self.s.acting].leader.p = q;
        self.near.rebuild(&self.s.units);
        self.s.action(Act::Recall, p, q, 2.25, 0.9);
    }
}
