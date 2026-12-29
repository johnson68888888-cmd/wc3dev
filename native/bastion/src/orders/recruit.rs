//! Recruitment costs, training and eligibility checks.
use super::*;
impl Sim {
    pub fn affordable(&self, d: &Spec) -> ResultText {
        for k in &d.needs {
            if !self.s.sites.iter().any(|b| b.seat == self.s.acting && b.ready() && b.k == *k) {
                return Err(match *k {
                    Building::TOWER => "需要先建好箭塔",
                    Building::HERO_ALTAR => "需要先建好英雄祭坛",
                    _ => "需要先建好兵营",
                });
            }
        }
        match (self.s.seats[self.s.acting].gold < d.gold, self.s.seats[self.s.acting].wood < d.wood) {
            (true, _) => Err("金币不足"),
            (_, true) => Err("木材不足"),
            _ => Ok(()),
        }
    }
    pub(super) fn train(&mut self, r: &Rules, k: UnitKind, site: u32) -> ResultText {
        let i = self.site_index(site).ok_or("请先选择建筑")?;
        self.recruit_check(r, k, &self.s.sites[i], self.population(r))?;
        let (gold, wood) = self.training_cost(r, k);
        self.s.seats[self.s.acting].gold -= gold;
        self.s.seats[self.s.acting].wood -= wood;
        self.s.sites[i].queue.push(k);
        self.s.emit(Event::Commerce);
        Ok(())
    }
    pub(crate) fn recruit_check(&self, r: &Rules, k: UnitKind, b: &Site, population: (i32, i32)) -> ResultText {
        if !b.ready() || !r.buildings[b.k].train.contains(&k) {
            return Err("此处无法招募");
        }
        if self.s.seats[self.s.acting].tech.busy(b.id) {
            return Err("兵营正在研究");
        }
        if b.queue.len() >= r.build.queue {
            return Err("训练队列已满");
        }
        let d = &r.units[k];
        self.s.contract_order(r, k)?;
        self.affordable(d)?;
        if is_hero(k)
            && (self.s.seats[self.s.acting].hero.is_some_and(|key| key != k)
                || self.s.units.iter().any(|u| u.seat == self.s.acting && u.hero() && u.alive())
                || self.s.sites.iter().any(|s| s.seat == self.s.acting && s.queue.iter().any(|q| is_hero(*q))))
        {
            return Err("只能召唤一名英雄");
        }
        let (used, cap) = population;
        if used + d.pop > cap {
            return Err("人口不足，请建造民居");
        }
        let (gold, wood) = self.training_cost(r, k);
        if self.s.seats[self.s.acting].gold < gold || self.s.seats[self.s.acting].wood < wood {
            return Err("复活资源不足");
        }
        Ok(())
    }
}
