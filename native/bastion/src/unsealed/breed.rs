//! Grief is separate from ordinary horde income. Save for the most
//! wanted creature even if it is the most expensive one.
use super::*;
use crate::{dispatch::Notice, world::forge::Draw};

impl Seal {
    fn mourn(&mut self, d: &defs::Breed, all: u32, each: u32) {
        let lost = self.lairs.iter().filter(|c| c.site == 0).count();
        let rate =
            (self.lairs.len() - 1) as f64 / f64::from(all - each) * (1. - d.per_nest * lost as f64) / f64::from(HZ);
        for (v, cost) in self.fund.iter_mut().zip(d.price.map(f64::from)) {
            *v = (*v + cost * rate).min(cost * d.hoard);
        }
    }
    fn affords(&self, d: &defs::Breed, times: f64) -> bool {
        self.fund.iter().zip(d.price).all(|(&v, p)| v >= f64::from(p) * times)
    }
    fn pay(&mut self, d: &defs::Breed, times: f64) {
        for (v, p) in self.fund.iter_mut().zip(d.price) {
            *v -= f64::from(p) * times;
        }
    }
}
impl Sim {
    pub(super) fn tastes(&self, r: &Rules, side: Option<usize>) -> [f32; 5] {
        let id = self.s.seal.seat.unwrap();
        self.s.seats[id].colony.as_ref().map_or([0.; 5], |c| c.tastes(r, self.city_of_seal(), side))
    }
    pub(super) fn wanted(&self, r: &Rules) -> [usize; 5] {
        let mut dice = Draw::new(self.s.land.seed.wrapping_mul(7919).wrapping_add(77));
        let v = self.tastes(r, None).map(|w| f64::from(w) + dice.roll());
        let c = &self.s.seal.lairs;
        let mut list = [0, 1, 2, 3, 4];
        list.sort_by(|&a, &b| c[a].dead.cmp(&c[b].dead).then_with(|| v[b].total_cmp(&v[a])));
        list
    }
    fn order_birth(&mut self, r: &Rules, last: bool, each: u32) {
        let tier = self.s.war.tier;
        let d = &r.unsealed.breed;
        let t = self.s.step;
        let list = self.wanted(r);
        let u = &mut self.s.seal;
        if let Some(&k) = list.iter().find(|&&k| {
            let c = &u.lairs[k];
            c.site != 0 && c.who == 0 && c.due == 0 && c.until <= t && (!last || c.dead == 0)
        }) {
            let slots = if last { list.len() } else { d.slots[tier] };
            if u.lairs.iter().filter(|c| c.due > 0).count() >= slots {
                return;
            }
            let seconds = if u.gift {
                let tax = (1. + f64::from(u.lairs[k].dead) * d.rebirth).min(d.max_tax);
                if !u.affords(d, tax) {
                    return;
                }
                u.pay(d, tax);
                each
            } else if u.by_father {
                r.unsealed.rewind.first
            } else {
                d.first[tier]
            };
            u.gift = true;
            let c = &mut u.lairs[k];
            c.start = t;
            c.due = t + seconds * HZ;
            c.share = 1.;
            c.told = 0;
            c.struck = 0;
            return;
        }
        if !last
            && u.affords(d, d.rebuild)
            && let Some(k) = list.into_iter().find(|&k| u.lairs[k].site == 0 && u.lairs[k].who == 0)
            && u.lairs[k].until <= t
            && self.rebuild_lair(r, k)
        {
            self.s.seal.pay(d, d.rebuild);
            self.s.seal.lairs[k].until = t + d.again * HZ;
        }
    }
    fn close_lairs(&mut self, r: &Rules) {
        let d = &r.unsealed.breed;
        let t = self.s.step;
        self.s.seal.closed = true;
        for k in 0..self.s.seal.lairs.len() {
            let c = &mut self.s.seal.lairs[k];
            let done = if c.due > 0 { (t - c.start) as f32 / (c.due - c.start) as f32 } else { 0. };
            if d.forced[self.s.war.tier] && done > d.forced_at {
                if c.due > t + ticks(d.grows) {
                    c.share = done;
                    c.due = t + ticks(d.grows);
                    c.told = d.told.len();
                }
            } else if c.who == 0 || t >= c.born + d.settle * HZ {
                self.sink_lair(r, k);
            }
        }
    }
    fn foretell(&mut self, d: &defs::Breed) {
        let t = self.s.step;
        for (j, left) in d.told.into_iter().enumerate() {
            let rows = &mut self.s.seal.lairs;
            let boundary = t + left * HZ;
            if !rows.iter().any(|c| c.due > 0 && c.told <= j && c.due <= boundary) {
                continue;
            }
            let mut bits = 0;
            for (k, c) in rows.iter_mut().enumerate() {
                if c.due > 0 && c.told <= j && c.due <= boundary + d.collect * HZ {
                    c.told = j + 1;
                    bits |= 1 << k;
                }
            }
            self.s.emit(Event::Dispatch(Notice::Due { left, bits }));
        }
    }
    pub(crate) fn chapter_step(&mut self, r: &Rules) {
        let tier = self.s.war.tier;
        let d = &r.unsealed.breed;
        let w = &r.unsealed.rewind;
        let last = self.s.last_chapter(r);
        if !self.s.seal.closed && self.s.difficulty < HELL && self.s.waves.iter().any(|q| self.s.last_wave(r, q.number))
        {
            self.close_lairs(r)
        }
        let t = self.s.step;
        if !self.s.seal.closed {
            let (all, each) = if last { (w.all, w.each) } else { (d.all[tier], d.each[tier]) };
            self.s.seal.mourn(d, all, each);
            if t.is_multiple_of(d.look) {
                self.order_birth(r, last, each);
            }
        }
        for k in 0..self.s.seal.lairs.len() {
            let c = &self.s.seal.lairs[k];
            if c.due != 0 && t >= c.due {
                self.open_cradle(r, k);
            } else if c.site != 0 && self.s.seal.closed && c.due == 0 && t >= c.born + d.settle * HZ {
                self.sink_lair(r, k)
            }
        }
        self.foretell(d);
        if t.is_multiple_of(r.unsealed.host.orders) {
            self.war_host(r);
        }
    }
}
