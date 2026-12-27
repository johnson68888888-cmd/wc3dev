//! The technology screen and commands share the same availability checks, including site selection.
use super::*;
use crate::math;
impl Sim {
    fn study_site(&self, r: &Rules, key: usize, requested: Option<u32>) -> Result<u32, &'static str> {
        let tech = &self.s.seats[self.s.acting].tech;
        let d = r.studies.subjects.get(key).ok_or("未知研究项目")?;
        let (gold, wood, _) = tech.price(r, key).ok_or("已完成")?;
        if tech.jobs.iter().any(|j| j.topic == key) {
            return Err("正在研究");
        }
        if d.keep && tech.level(CC) == 0 {
            return Err("请先完成城防扩建");
        }
        if key >= PROJECT {
            let next = &r.designs[d.place][tech.level(d.place)];
            if next
                .needs
                .iter()
                .any(|k| !self.s.sites.iter().any(|b| b.seat == self.s.acting && b.k == *k && b.ready()))
            {
                return Err("需要建成兵营");
            }
        }
        let mut available = None;
        let mut reason = "需要先建造";
        for b in &self.s.sites {
            if b.seat != self.s.acting || b.k != d.place || !b.ready() || requested.is_some_and(|id| b.id != id) {
                continue;
            }
            if key < PROJECT && (tech.busy(b.id) || !b.queue.is_empty()) {
                reason = if b.queue.is_empty() { "正在研究其他项目" } else { "正在训练部队" };
                continue;
            }
            if available.is_none() {
                available = Some(b.id)
            }
        }
        let id = available.ok_or(reason)?;
        if self.s.seats[self.s.acting].gold < gold || self.s.seats[self.s.acting].wood < wood {
            return Err("资源不足");
        }
        Ok(id)
    }
    pub fn research(&mut self, r: &Rules, key: usize, pick: Option<u8>, requested: Option<u32>) -> Answer {
        let site = self.study_site(r, key, requested)?;
        let owner = &mut self.s.seats[self.s.acting];
        let tech = &mut owner.tech;
        if pick.is_some() != tech.choice(r, key) || pick.is_some_and(|n| n > 1) {
            return Err("请选择一项专精");
        }
        let (gold, wood, seconds) = tech.price(r, key).unwrap();
        owner.gold -= gold;
        owner.wood -= wood;
        tech.jobs.push(Job {
            site,
            topic: key,
            pick,
            begin: self.s.step,
            end: self.s.step + ticks(seconds),
            gold,
            wood,
        });
        self.s.emit(Event::Research);
        Ok(())
    }
    pub fn cancel_research(&mut self, key: usize) -> Answer {
        let i = self.s.seats[self.s.acting].tech.jobs.iter().position(|j| j.topic == key).ok_or("研究已经结束")?;
        let j = self.s.seats[self.s.acting].tech.jobs.remove(i);
        self.s.seats[self.s.acting].gold += j.gold;
        self.s.seats[self.s.acting].wood += j.wood;
        Ok(())
    }
    pub fn academic_panel(&self, r: &Rules) -> String {
        let tech = &self.s.seats[self.s.acting].tech;
        let entries:Vec<Value>=(0..TOPICS).map(|k|{
   let available=self.study_site(r,k,None);
   let reason=available.err().unwrap_or_default();
   let choices=tech.choice(r,k);
   let mut preview=Vec::new();
   if k<3{
    for j in 0..if choices{2}else{1}{
     let mut a=tech.clone();
     a.levels[k]+=1;
     if choices{a.picked[k]=Some(j)}
     a.refresh(r);
     preview.push(a.boost);
    }
   }
   json!({"key":k,"price":tech.price(r,k),"site":available.ok(),"reason":reason,"choice":choices,"preview":preview})
  }).collect();
        json!({"entries":entries,"stats":tech.boost}).to_string()
    }
    pub fn research_step(&mut self, r: &Rules) {
        if self.s.seats[self.s.acting].tech.jobs.is_empty() {
            return;
        }
        let mut index = 0;
        while index < self.s.seats[self.s.acting].tech.jobs.len() {
            let job = self.s.seats[self.s.acting].tech.jobs[index];
            if job.end > self.s.step {
                index += 1;
                continue;
            }
            self.s.seats[self.s.acting].tech.jobs.remove(index);
            if !self.s.sites.iter().any(|b| b.seat == self.s.acting && b.id == job.site && b.ready()) {
                continue;
            }
            self.apply_study(r, job);
            self.s.emit(Event::Advancement);
        }
    }
    fn apply_study(&mut self, r: &Rules, j: Job) {
        let key = j.topic;
        let tech = &mut self.s.seats[self.s.acting].tech;
        let place = r.studies.subjects[key].place;
        let old = tech.max_hp(r, place);
        let mult = tech.boost.wall;
        if let Some(side) = j.pick {
            tech.picked[key] = Some(side);
        }
        tech.levels[key] += 1;
        tech.refresh(r);
        if key == ARMOR {
            for u in &mut self.s.units {
                if u.seat != self.s.acting {
                    continue;
                }
                tech.refresh_soldier(r, u)
            }
            for b in &mut self.s.sites {
                if b.seat != self.s.acting {
                    continue;
                }
                for u in &mut b.crew {
                    tech.refresh_soldier(r, u)
                }
            }
        }
        for b in &mut self.s.sites {
            if b.seat != self.s.acting {
                continue;
            }
            if !(key == FORT || key >= PROJECT && b.k == place) {
                continue;
            }
            let before = if key == FORT { math::round(b.spec(r, tech).hp * mult) } else { old };
            b.hp = b.hp / before * b.max_hp(r, tech);
        }
        if key == 14 {
            for i in 0..self.s.sites.len() {
                if self.s.sites[i].seat == self.s.acting && self.s.sites[i].k == MILL {
                    self.s.sites[i].trees.clear();
                    self.s.sites[i].trees = self.claims(self.s.sites[i].p, r)
                }
            }
        }
    }
}
