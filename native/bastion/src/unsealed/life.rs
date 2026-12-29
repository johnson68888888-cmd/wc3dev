//! Lair walls and their occupants have different loss windows. A fallen
//! lair cancels an unborn creature. Destroying an empty one never kills the
//! creature already fighting in the field.
use super::*;
use crate::dispatch::Notice;

#[derive(Serialize, Deserialize, Clone, Copy)]
pub struct Shell {
    at: u32,
    got: f32,
    limit: f32,
    window: u32,
    pub attacker: Option<SeatId>,
}
impl Shell {
    pub(super) fn new(r: &Rules, hp: f32) -> Self {
        let z = &r.unsealed.seal.shell;
        Self { at: 0, got: 0., limit: hp * z.share, window: ticks(z.within), attacker: None }
    }
    pub fn ration(&mut self, t: u32, amount: f32) -> f32 {
        if t.saturating_sub(self.at) >= self.window {
            self.at = t;
            self.got = 0.;
        }
        let pay = amount.min((self.limit - self.got).max(0.));
        self.got += pay;
        pay
    }
    pub(super) fn valid(&self, r: &Rules, s: &State, b: &Site) -> bool {
        let base = Self::new(r, r.buildings[b.k].hp);
        self.at <= s.step
            && self.limit == base.limit
            && self.window == base.window
            && (0.0..=self.limit).contains(&self.got)
            && self.attacker.is_none_or(|id| s.mode.valid_id(id))
    }
}
impl Sim {
    fn victor(&self, attacker: Option<SeatId>) -> SeatId {
        attacker
            .filter(|&id| self.s.teams.guided(id) && !self.s.seats[id].eliminated)
            .or_else(|| self.s.alive_cities().next())
            .unwrap_or_else(|| self.s.mode.viewer())
    }
    fn tribute(&mut self, r: &Rules, owner: SeatId, amount: i32) -> i32 {
        self.as_seat(owner, |g| {
            let paid = (g.revenue(r)[2] - g.s.seats[owner].gold).clamp(0, amount);
            g.s.seats[owner].gold += paid;
            paid
        })
    }
    pub(crate) fn lair_lost(&mut self, r: &Rules, b: &Site) {
        let Some(k) = self.s.seal.lairs.iter().position(|c| c.site == b.id) else { return };
        let paid = if self.s.seal.lairs[k].due > 0 {
            let owner = self.victor(b.shell.and_then(|q| q.attacker));
            self.tribute(r, owner, r.war.spoils.nest)
        } else {
            0
        };
        self.lose_lair(k, paid);
    }
    fn lose_lair(&mut self, k: usize, paid: i32) {
        let c = &mut self.s.seal.lairs[k];
        c.sunken = c.site;
        c.site = 0;
        c.sank = self.s.step;
        c.start = 0;
        c.due = 0;
        self.s.emit(Event::Dispatch(Notice::Lair { row: k, gold: paid, up: false, rebuilt: false }));
    }
    pub(super) fn sink_lair(&mut self, _r: &Rules, k: usize) {
        let id = self.s.seal.lairs[k].site;
        if id == 0 {
            return;
        }
        if let Some(i) = self.s.sites.iter().position(|b| b.id == id) {
            self.s.sites.remove(i);
            self.s.emit(Event::Removed(id));
            self.changed = true;
        }
        self.lose_lair(k, -1);
    }
    pub(crate) fn collect_fallen(&mut self, r: &Rules, xp: &mut [u32; crate::seats::CAPACITY]) {
        let mut late = false;
        for k in 0..self.s.seal.lairs.len() {
            let id = self.s.seal.lairs[k].who;
            if id == 0 {
                continue;
            }
            let body = self
                .near
                .index_of(&id)
                .and_then(|&j| self.s.units.get(j))
                .filter(|u| u.id == id)
                .or_else(|| self.s.units.iter().find(|u| u.id == id));
            let Some(u) = body.filter(|u| !u.alive() && u.age == 0) else { continue };
            late |= self.s.war.actors.iter().any(|a| a.id == id && a.clip != war::DEATH);
            let seat = self.victor(u.credit);
            let p = u.pos;
            let d = &r.war.spoils;
            let gold = self.tribute(r, seat, d.gold);
            xp[seat.index()] = xp[seat.index()].saturating_add(d.xp);
            self.lord_loot(r, seat, p);
            let c = &mut self.s.seal.lairs[k];
            c.who = 0;
            c.dead += 1;
            c.flees = false;
            c.lane = None;
            c.goes = 0;
            c.post = None;
            c.guards.clear();
            c.until = self.s.step + r.unsealed.breed.cooldown * HZ;
            self.s.emit(Event::Dispatch(Notice::Calamity { row: k, p, gold, born: false }));
            if self.s.last_chapter(r) || self.s.seal.closed {
                self.sink_lair(r, k)
            }
        }
        if late {
            self.close_late_kills(r);
        }
    }
    fn lord_loot(&mut self, r: &Rules, seat: SeatId, p: P) {
        let d = &r.war.spoils;
        let width = self.s.width();
        let wave = self.s.phase().number;
        let owner = &mut self.s.seats[seat];
        for _ in 0..d.rolls {
            owner.kit.loot_roll(
                r,
                crate::gear::source(KING),
                (p, width),
                self.s.step,
                wave,
                owner.hero.map(|h| h.hero_slot()),
            );
        }
    }
}
