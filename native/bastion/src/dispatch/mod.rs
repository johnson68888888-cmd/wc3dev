//! Battle notices travel with the combat events. Only their underlying rules live in a saved match.
mod night;
mod routes;
#[cfg(test)]
mod tests;
use crate::model::*;
pub use night::{Omen, Vigil, Zone};
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};

#[derive(Deserialize)]
pub struct Settings {
    streak: Chain,
    pub titles: Vec<String>,
    pub hell: Vec<String>,
    radius: [f32; 2],
    tries: u32,
    pub(crate) blizzard: [f32; 2],
}
#[derive(Deserialize)]
struct Chain {
    window: f32,
    show: u32,
    tiers: Vec<Tier>,
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Tier {
    kills: u32,
    name: String,
    dmg_mul: f32,
}
impl Settings {
    pub fn valid(&self) -> bool {
        let s = &self.streak;
        (0.05..=60.).contains(&s.window)
            && s.show > 0
            && (1..=32).contains(&s.tiers.len())
            && s.tiers
                .iter()
                .all(|row| row.kills >= s.show && !row.name.is_empty() && (0. ..=5.).contains(&row.dmg_mul))
            && s.tiers.windows(2).all(|v| v[0].kills < v[1].kills)
            && !self.titles.is_empty()
            && self.titles.iter().chain(&self.hell).all(|s| !s.is_empty() && s.chars().count() <= 32)
            && self.radius[0] > 0.
            && self.radius[1] >= self.radius[0]
            && self.radius[1] <= 128.
            && (1..=32).contains(&self.tries)
            && self.blizzard.iter().all(|v| (0.01..=1.).contains(v))
    }
}
#[derive(Serialize, Clone, Copy, Debug, PartialEq)]
#[serde(tag = "kind", rename_all = "snake_case")]
pub enum Notice {
    Father { stage: u8, p: P },
    Unsealed { by_father: bool },
    Lair { row: usize, gold: i32, up: bool, rebuilt: bool },
    Woken { row: usize, form: usize },
    Due { left: u32, bits: u8 },
    Calamity { row: usize, p: P, gold: i32, born: bool },
    March { bits: u8 },
    Mutation { seat: SeatId, row: usize, ready: bool },
    Streak { seat: SeatId, tier: usize, kills: u32 },
    Growth { seat: SeatId, base: usize },
    Weapon { seat: SeatId, hero: usize },
    Artifact { seat: SeatId, hero: usize, slot: usize },
    Domain { seat: SeatId, row: usize, gold: i32 },
    Night { row: usize, wave: u32, dawn: bool, count: u32 },
}
#[derive(Clone, Copy, Default, Deserialize, Serialize)]
pub struct Streak {
    count: u32,
    until: u32,
}
impl Streak {
    pub(crate) fn empty(&self) -> bool {
        self.count == 0
    }
    pub(crate) fn valid(&self, r: &Rules, t: u32, kills: u32) -> bool {
        if self.empty() {
            self.until == 0
        } else {
            self.count <= kills && self.until > t && self.until <= t.saturating_add(ticks(r.dispatch.streak.window))
        }
    }
    pub(crate) fn expire(&mut self, t: u32) {
        if self.count > 0 && t >= self.until {
            *self = Self::default()
        }
    }
    pub(crate) fn kill(&mut self, r: &Rules, seat: SeatId, t: u32, out: &mut Events) {
        let s = &r.dispatch.streak;
        self.expire(t);
        self.count += 1;
        self.until = t + ticks(s.window);
        if let Some(tier) = s.tiers.iter().position(|row| row.kills == self.count) {
            out.push(t, Event::Dispatch(Notice::Streak { seat, tier, kills: self.count }))
        }
    }
    #[inline]
    pub(crate) fn power(&self, r: &Rules, t: u32) -> f32 {
        if t >= self.until {
            return 1.;
        }
        r.dispatch.streak.tiers.iter().rev().find(|row| row.kills <= self.count).map_or(1., |x| 1. + x.dmg_mul)
    }
    pub(crate) fn summary(&self, r: &Rules, t: u32) -> Value {
        let s = &r.dispatch.streak;
        if self.count < s.show || t >= self.until {
            return Value::Null;
        }
        let tier = s.tiers.iter().rposition(|x| x.kills <= self.count);
        json!({"count":self.count,"tier":tier,"left":self.until-t,"span":ticks(s.window),"power":self.power(r,t)})
    }
}

impl Notice {
    pub(crate) fn visible(self, viewer: SeatId) -> bool {
        match self {
            Self::Night { .. }
            | Self::Woken { .. }
            | Self::Father { .. }
            | Self::Unsealed { .. }
            | Self::Lair { .. }
            | Self::Due { .. }
            | Self::Calamity { .. }
            | Self::March { .. } => true,
            Self::Mutation { seat, .. }
            | Self::Artifact { seat, .. }
            | Self::Domain { seat, .. }
            | Self::Growth { seat, .. }
            | Self::Streak { seat, .. }
            | Self::Weapon { seat, .. } => viewer == seat,
        }
    }
}
impl crate::game::Sim {
    pub(crate) fn weapon_notice(&mut self, r: &Rules, before: usize) {
        let seat = self.s.acting;
        let owner = &self.s.seats[seat];
        if before < r.stores.upgrade.max
            && self.awake(r)
            && let Some(k) = owner.hero
        {
            self.s.emit(Event::Dispatch(Notice::Weapon { seat, hero: k.hero_slot() }));
            self.vow()
        }
    }
}
