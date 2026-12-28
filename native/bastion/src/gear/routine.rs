//! Optional pickup and upgrade pulses, and the army forge that melts iron into small army-wide gains.
use super::*;
use crate::hero::Stats;
#[derive(Clone, Copy, Default, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct Routine {
    pub radius: f32,
    pub cap: usize,
    pub reserve: u32,
    pub priority: usize,
}
impl Routine {
    pub fn off(&self) -> bool {
        *self == Self::default()
    }
    pub fn valid(&self, d: &Stores) -> bool {
        let a = &d.auto;
        (self.radius == 0. || a.radii.contains(&self.radius))
            && (self.cap == 0 || a.caps.contains(&self.cap))
            && a.reserves.contains(&self.reserve)
            && self.priority < a.priorities.len()
    }
}
#[derive(Clone, Copy, Default, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct Legion {
    pub points: u32,
    /// Damage, then attack speed.
    pub track: [usize; 2],
}
impl Legion {
    pub fn off(&self) -> bool {
        *self == Self::default()
    }
    pub fn valid(&self, d: &Stores) -> bool {
        self.track.iter().all(|n| *n <= d.legion.costs.len()) && self.points <= self.due(d)
    }
    fn due(&self, d: &Stores) -> u32 {
        self.track.iter().map(|n| d.legion.costs.iter().skip(*n).sum::<u32>()).sum()
    }
    pub fn arm(&self, r: &Rules, d: &mut Stats) {
        let v = &r.stores.legion;
        d.damage *= 1. + self.track[0] as f32 * v.dmg;
        d.rate /= 1. + self.track[1] as f32 * v.speed;
    }
}
impl Kit {
    /// The best near item the hero did not put down himself.
    fn nearby(&self, d: &Stores, p: P) -> Option<usize> {
        let reach = math::square(self.routine.radius);
        self.drops
            .iter()
            .enumerate()
            .filter(|(_, x)| !x.lock && x.p.dist2(p) <= reach && self.can_take(d, &x.gear))
            .min_by(|(_, a), (_, b)| b.gear.q.cmp(&a.gear.q).then(a.p.dist2(p).total_cmp(&b.p.dist2(p))))
            .map(|x| x.0)
    }
    fn next_upgrade(&self, d: &Stores) -> Option<usize> {
        let o = &self.routine;
        let preferred = |i: usize| o.priority == 0 && i == 0 || o.priority == 1 && (1..5).contains(&i);
        (0..WORN)
            .filter(|i| {
                let Some(g) = &self.slots[*i] else { return false };
                let n = self.level[*i];
                n < o.cap.min(d.upgrade.caps[g.q]) && self.mats[0] >= d.upgrade.cost[n][0] + o.reserve
            })
            .min_by_key(|i| self.level[*i] + if preferred(*i) { 0 } else { d.upgrade.max })
    }
}
impl Sim {
    pub fn gear_routine(&mut self, r: &Rules) {
        let d = &r.stores;
        let seat = &mut self.s.seats[self.s.acting];
        if seat.kit.routine.off() || seat.leader.id == 0 || !self.s.step.is_multiple_of(ticks(d.auto.period)) {
            return;
        }
        let kit = &mut seat.kit;
        let before = kit.level[0];
        let mut dirty = false;
        if kit.routine.radius > 0.
            && kit.pending == 0
            && let Some(i) = kit.nearby(d, seat.leader.p)
        {
            dirty = kit.take(d, i)
        }
        if kit.routine.cap > 0
            && let Some(slot) = kit.next_upgrade(d)
            && kit.pay(&d.upgrade.cost[kit.level[slot]]).is_ok()
        {
            dirty = true;
            kit.level[slot] += 1
        }
        if dirty {
            self.weapon_notice(r, before);
            self.reset_gear(r);
            self.s.emit(Event::Commerce)
        }
    }
    pub(super) fn legion(&mut self, r: &Rules, cmd: Action) -> ResultText {
        let d = &r.stores;
        let s = &mut self.s;
        if !s.sites.iter().any(|b| b.seat == s.acting && b.k == Building::BARRACKS && b.ready()) {
            return Err("需要兵营");
        }
        let seat = &mut s.seats[s.acting];
        let own = &mut seat.tech.legion;
        if let Action::Boost { track } = cmd {
            let n = own.track.get_mut(track).ok_or("请选择锻造项目")?;
            let cost = *d.legion.costs.get(*n).ok_or("锻造已满级")?;
            if own.points < cost {
                return Err("锻造值不足");
            }
            own.points -= cost;
            *n += 1;
        } else {
            if own.points >= own.due(d) {
                return Err("锻造已满级");
            }
            let mut fee = Cost::default();
            fee[0] = d.legion.batch.scrap;
            seat.kit.pay(&fee)?;
            own.points += 1;
            seat.kit.touch();
        }
        s.emit(Event::Commerce);
        Ok(())
    }
}
