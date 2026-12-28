//! Off-map fighters retain their id, wounds, kills and remaining cooldown. The same perch drives mesh and shot.
use super::*;
impl Site {
    pub fn sentry(&self, r: &Rules, tech: &Knowledge, j: usize) -> (Body, f32) {
        let d = tech.design(r, self.k);
        let p = d.perches[j];
        let mut u = self.crew[j];
        u.pos = self.p.offset(p.x, p.z);
        u.prev = u.pos;
        u.scale *= d.perch_scale;
        if u.swing == 0 {
            u.yaw = p.yaw
        }
        (u, p.y)
    }
}
impl State {
    pub fn valid_perches(&self, r: &Rules) -> bool {
        let mut used = std::collections::HashSet::new();
        for b in &self.sites {
            if b.k.index() >= r.buildings.len() || b.crew.len() > self.seats[b.seat].tech.seats(r, b.k) {
                return false;
            }
            for u in &b.crew {
                if u.id == 0
                    || u.id > self.next_id
                    || !used.insert(u.id)
                    || !u.alive()
                    || u.k.index() >= r.units.len()
                    || u.seat != b.seat
                    || !r.units[u.k].veteran(u.k)
                    || u.max <= 0.
                    || u.hit > self.step
                    || u.swing > self.step
                {
                    return false;
                }
            }
        }
        used.is_empty()
            || self.units.iter().all(|u| !used.contains(&u.id)) && self.sites.iter().all(|b| !used.contains(&b.id))
    }
}
impl Sim {
    pub fn entrance(&self, r: &Rules, p: P) -> Option<u32> {
        self.s
            .sites
            .iter()
            .find(|b| {
                if b.seat != self.s.acting {
                    return false;
                }
                let w = r.buildings[b.k].width as f32 * 0.5;
                self.s.seats[self.s.acting].tech.seats(r, b.k) > 0
                    && (b.p.0 - p.0).abs() <= w
                    && (b.p.1 - p.1).abs() <= w
            })
            .map(|b| b.id)
    }
    pub fn garrison(&mut self, r: &Rules, id: u32, units: &[usize]) -> Answer {
        let b =
            self.s.sites.iter().find(|b| b.seat == self.s.acting && b.id == id && b.ready()).ok_or("建筑尚未完成")?;
        if self.s.seats[self.s.acting].tech.seats(r, b.k) <= b.crew.len() {
            return Err("驻军已满");
        }
        let goal = self.field.opening(b.p).ok_or("无法抵达建筑")?;
        let mut found = false;
        for &index in units {
            let u = &mut self.s.units[index];
            if u.seat != b.seat || !u.alive() || !r.units[u.k].veteran(u.k) {
                continue;
            }
            self.s.tactics.cancel(u.id);
            u.victim = 0;
            found = true;
            u.post = id;
            u.portal = 0;
            u.hold = false;
            u.goal = Some(goal);
            u.tolerance = r.studies.garrison.reach;
            u.due = 0;
        }
        if !found {
            return Err("请选择可驻扎的士兵");
        }
        Ok(())
    }
    pub fn admit_crew(&mut self, r: &Rules) {
        if self.s.end != 0 {
            return;
        }
        let mut entered = false;
        let sites = &mut self.s.sites;
        self.s.units.retain_mut(|u| {
            if u.post == 0 || !u.alive() {
                return true;
            }
            let Some(b) = sites.iter_mut().find(|b| {
                b.id == u.post
                    && u.seat == b.seat
                    && b.ready()
                    && b.crew.len() < self.s.seats[b.seat].tech.seats(r, b.k)
            }) else {
                u.post = 0;
                u.goal = None;
                return true;
            };
            let reach = r.buildings[b.k].width as f32 * 0.5 + r.studies.garrison.reach;
            if (u.pos.0 - b.p.0).abs() > reach || (u.pos.1 - b.p.1).abs() > reach {
                if u.goal.is_none() {
                    u.post = 0
                }
                return true;
            }
            u.goal = None;
            u.post = 0;
            u.swing = 0;
            self.s.events.push(self.s.step, Event::Entered(u.id));
            entered = true;
            b.crew.push(*u);
            false
        });
        if entered {
            self.s.emit(Event::Garrison)
        }
    }
    pub fn unload(&mut self, r: &Rules, site: u32, slot: Option<usize>) -> Answer {
        let i = self.site_index(site).ok_or("请先选择建筑")?;
        let n = self.s.sites[i].crew.len();
        if n == 0 || slot.is_some_and(|j| j >= n) {
            return Err("驻军为空");
        }
        self.release_crew(r, i, slot);
        self.s.emit(Event::Garrison);
        Ok(())
    }
    pub fn release_crew(&mut self, r: &Rules, i: usize, slot: Option<usize>) {
        let b = &mut self.s.sites[i];
        let n = b.crew.len();
        let cfg = &r.studies.garrison;
        for j in (0..n).rev() {
            if slot.is_some_and(|index| index != j) {
                continue;
            }
            let mut u = b.crew.remove(j);
            let offset = if slot.is_some() { 0. } else { j as f32 - (n - 1) as f32 * 0.5 };
            let p = b.p.offset(offset * cfg.spread, r.buildings[b.k].width as f32 * 0.5 + cfg.out);
            if let Some(q) = self.field.opening(p) {
                u.pos = q;
                u.prev = q;
            }
            u.swing = 0;
            u.goal = None;
            u.post = 0;
            u.hold = false;
            self.s.units.push(u);
        }
    }
    pub(super) fn watch(&mut self, r: &Rules, i: usize) {
        let cfg = &r.studies.garrison;
        for j in 0..self.s.sites[i].crew.len() {
            let b = &self.s.sites[i];
            let (u, y) = b.sentry(r, &self.s.seats[self.s.acting].tech, j);
            let mut stats = self.stats(r, &u);
            stats.range += cfg.shot_range;
            if u.cool > self.s.step {
                self.s.sites[i].crew[j].aim = self.poise(r, &u, b.id, b.p, stats.range);
                continue;
            }
            let d = &r.units[u.k];
            let Some(k) = self.acquire(r, b.id, b.p, stats.range, d) else {
                self.s.sites[i].crew[j].cool = self.s.step + 3;
                continue;
            };
            let (id, yaw) = (k.id(&self.s), u.pos.aim(k.contact(&self.s, r, u.pos)));
            let sentry = &mut self.s.sites[i].crew[j];
            sentry.yaw = yaw;
            sentry.swing = self.s.step;
            sentry.cool = self.s.step + ticks(stats.rate);
            sentry.aim = crate::strike::Aim::at(id, sentry.cool, yaw);
            let mut launch = crate::combat::Launch::soldier(u, stats, d);
            launch.perch = y;
            self.fire(r, d, k, launch);
        }
    }
}
