//! A seat owns one independent economy, technology tree, vision mask, hero, inventory and controller memory.
mod ai;
pub use ai::{Domain, Orders, Ping, Siege};
mod columns;
pub(crate) mod deputy;
mod drill;
pub(crate) mod lobby;
pub use columns::{Course, Source};
mod mode;
pub use lobby::Lobby;
mod ledger;
mod outcome;
mod tally;
use crate::model::*;
pub use mode::*;
use serde::{Deserialize, Serialize};
use std::ops::{Index, IndexMut};
pub use tally::Cause;
#[derive(Serialize, Deserialize, Clone, Default)]
pub struct Mind {
    pub next: u32,
    pub actions: u32,
    pub home: u32,
    #[serde(default, skip_serializing_if = "Orders::off")]
    pub deputy: Orders,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub control: Option<Box<deputy::Control>>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub plan: Option<Box<ai::Plan>>,
}
#[derive(Serialize, Deserialize, Clone, Default)]
pub struct Seat {
    pub gold: i32,
    pub wood: i32,
    pub kills: u32,
    #[serde(default, skip_serializing_if = "crate::dispatch::Streak::empty")]
    pub streak: crate::dispatch::Streak,
    pub deaths: u32,
    pub leader: crate::hero::Champion,
    pub hero: Option<UnitKind>,
    pub kit: crate::gear::Kit,
    pub tech: crate::research::Knowledge,
    pub eyes: crate::world::vision::Eyes,
    pub frontier: crate::frontier::Territory,
    pub ai: Mind,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub colony: Option<Box<crate::waves::colony::Colony>>,
    #[serde(default, skip_serializing_if = "std::collections::BTreeMap::is_empty")]
    pub rended: std::collections::BTreeMap<u32, (u32, f32)>,
    pub grants: u16,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub ping: Option<Ping>,
    pub eliminated: bool,
    #[serde(default, serialize_with = "crate::digest::visual")]
    pub record: ledger::Record,
    #[serde(skip)]
    pub sheet: crate::hero::Sheet,
}
#[derive(Clone, Default, Serialize, Deserialize)]
pub struct Seats(pub Vec<Seat>);
impl Index<SeatId> for Seats {
    type Output = Seat;
    #[inline]
    fn index(&self, id: SeatId) -> &Seat {
        &self.0[id.index()]
    }
}
impl IndexMut<SeatId> for Seats {
    #[inline]
    fn index_mut(&mut self, id: SeatId) -> &mut Seat {
        &mut self.0[id.index()]
    }
}
impl State {
    pub fn live_seats(&self) -> impl Iterator<Item = SeatId> + use<> {
        let mut mask = self.teams.guided;
        for id in members(mask) {
            if self.seats[id].eliminated {
                mask &= !id.bit()
            }
        }
        members(mask)
    }
    pub fn base(&self, id: SeatId) -> Option<&Site> {
        self.sites.iter().find(|b| b.seat == id && b.k == CC && b.hp > 0.)
    }
    pub fn raider(&self) -> SeatId {
        self.mode.waves[0].seat
    }
    pub fn guards(&self) -> SeatId {
        self.mode.guards.expect("guard source")
    }
    /// Every seat the viewer fights, one bit each.
    pub fn foes(&self) -> u32 {
        self.teams.foes(self.acting).into()
    }
    pub fn enemy(&self, owner: SeatId) -> bool {
        self.teams.hostile(self.acting, owner)
    }
    pub fn friendly(&self, owner: SeatId) -> bool {
        self.teams.friendly(self.acting, owner)
    }
    pub fn controlled(&self) -> u16 {
        self.mode.seats.iter().map(|s| if self.controls(s.id) { s.id.bit() } else { 0 }).fold(0, |a, b| a | b)
    }
    pub fn controls(&self, owner: SeatId) -> bool {
        self.acting == owner || (self.friendly(owner) && self.acting.in_set(self.seats[owner].grants))
    }
}
impl crate::game::Sim {
    pub fn seed_seats(&mut self, r: &Rules, seed: u32) {
        for i in 0..self.s.mode.seats.len() {
            let cfg = &self.s.mode.seats[i];
            let (seat, p) = (cfg.id, cfg.spawn);
            let mut owner = Seat::default();
            owner.kit.seed(seed, seat);
            owner.ai.next = 1 + i as u32;
            if cfg.base {
                // Full selection in the allied army drill. Real matches start without delegated control.
                if self.s.heavy && self.s.combined() && seat != self.s.acting && self.s.friendly(seat) {
                    owner.grants = self.s.acting.bit();
                }
                owner.gold = r.preset.start_gold;
                owner.wood = r.preset.start_wood;
                let id = self.s.next();
                owner.ai.home = id;
                self.s.sites.push(Site { seat, id, k: CC, p, hp: r.buildings[CC].hp, ..Default::default() });
            }
            self.s.seats.0.push(owner);
        }
    }
    pub fn each_commander(&mut self, r: &Rules, run: fn(&mut Self, &Rules)) {
        for id in self.s.live_seats() {
            self.as_seat(id, |sim| run(sim, r));
        }
    }
    pub fn as_seat<T>(&mut self, id: SeatId, action: impl FnOnce(&mut Self) -> T) -> T {
        let before = std::mem::replace(&mut self.s.acting, id);
        let result = action(self);
        self.s.acting = before;
        result
    }
}
#[cfg(test)]
mod column_tests;
#[cfg(test)]
pub(crate) mod lobby_tests;
#[cfg(test)]
mod tests;
