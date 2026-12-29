//! Only the wild emperor and a wave-born father can open the seal. A
//! kneeling father has no legal target row, but stays in the scene until dust.
use super::*;
use crate::dispatch::Notice;
impl State {
    pub(crate) fn looming(&self, r: &Rules) -> bool {
        if self.endless(r) {
            return false;
        }
        self.seal.looming()
            || self.waves.iter().any(|w| {
                w.throne.ruin.is_some()
                    || (self.difficulty >= HELL && w.number >= self.wave_limit(r) && w.throne.father == 0)
            })
    }
}
impl Sim {
    pub(crate) fn release_crown(&mut self, r: &Rules) {
        if self.s.mode.waves.is_empty() || self.s.war.mode != 0 || self.lab.is_some() {
            return;
        }
        let t = self.s.step;
        let endless = self.s.endless(r);
        self.check_emperor(r);
        if self.s.difficulty < HELL {
            return;
        }
        self.rewind_father(r, t);
        for w in &mut self.s.waves {
            let crown = &mut w.throne;
            for (k, id) in [crown.king, crown.father].into_iter().enumerate() {
                if id == 0 {
                    continue;
                }
                let Some(u) = self.s.units.iter_mut().find(|u| u.id == id && !u.alive() && u.age == 0) else {
                    continue;
                };
                if k == 1 && self.s.journey.rewound == 0 && self.s.seal.kneels == 0 {
                    self.s.seal.kneels = u.id;
                    self.s.seal.knelt = t;
                    u.age = 1;
                    u.prev = u.pos;
                    u.burn = 0;
                    u.stun = 0;
                    u.chill = 0;
                    u.victim = 0;
                    u.windup = 0;
                    self.s.events.push(t, Event::Dispatch(Notice::Father { stage: 2, p: u.pos }));
                } else if endless {
                    crown.trial.get_or_insert_with(Default::default).record(r, w.number, k)
                }
            }
        }
    }
    fn check_emperor(&mut self, r: &Rules) {
        let d = &r.unsealed;
        if self.s.seal.freed == 0 && self.s.trip.is_some() && self.s.mode.guards.is_some() {
            let city = self.s.mode.viewer();
            let fallen = self.s.units.iter().any(|u| {
                u.k == d.hell.emperor
                    && !u.alive()
                    && u.age == 0
                    && u.camp > 0
                    && self.s.mode.guards == Some(u.seat)
                    && u.credit.is_none_or(|id| self.s.teams.friendly(id, city))
            });
            if fallen {
                self.break_seal(r, self.s.raider(), false)
            }
        }
    }
    fn rewind_father(&mut self, r: &Rules, t: u32) {
        let d = &r.unsealed;
        let id = self.s.seal.kneels;
        if id != 0 {
            let age = t.saturating_sub(self.s.seal.knelt);
            if let Some(i) = self.s.units.iter().position(|u| u.id == id) {
                let p = self.s.units[i].pos;
                let seat = self.s.units[i].seat;
                if self.s.journey.rewound == 0 && age >= d.rewind.opens * HZ {
                    self.s.journey.rewound = t;
                    self.s.emit(Event::Dispatch(Notice::Father { stage: 3, p }));
                    if self.s.seal.freed == 0 { self.break_seal(r, seat, true) } else { self.give_back(r) }
                }
                if age >= d.rewind.dust * HZ {
                    self.s.seal.kneels = 0;
                    self.s.units[i].age = 0;
                    self.s.emit(Event::Dispatch(Notice::Father { stage: 4, p }));
                }
            }
        }
    }
    pub(super) fn break_seal(&mut self, r: &Rules, seat: SeatId, by_father: bool) {
        let s = &mut self.s;
        let u = &mut s.seal;
        if u.freed > 0 {
            return;
        }
        u.freed = s.step.max(1);
        u.seat = Some(seat);
        u.by_father = by_father;
        u.lairs = vec![Cradle::default(); r.unsealed.seal.sites.len()];
        s.war.tier = r.horde_tier(s.difficulty);
        self.raise_missing(r);
        self.s.emit(Event::Dispatch(Notice::Unsealed { by_father }));
    }
    fn give_back(&mut self, r: &Rules) {
        for k in 0..self.s.seal.lairs.len() {
            let c = &mut self.s.seal.lairs[k];
            c.until = 0;
            if c.dead > 0 && c.who == 0 && c.site != 0 {
                self.sink_lair(r, k);
            }
        }
        self.raise_missing(r);
    }
}
