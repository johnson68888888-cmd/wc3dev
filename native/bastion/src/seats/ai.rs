//! One scheduled commander for AI seats and the opt-in deputy. Proposals never mutate the world.
use super::*;
use crate::{game::Sim, math, orders::Order, tactics::Intent};
mod army;
mod assistance;
mod budget;
mod city;
mod defenses;
mod doctrine;
pub use doctrine::Siege;
mod economy;
mod hero;
mod recruit;
mod sense;
mod strategy;
use budget::{Bid, Proposals};
use sense::View;
#[cfg(test)]
mod games;
#[cfg(test)]
mod tests;

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Domain {
    Economy,
    City,
    Recruit,
    Hero,
    Army,
}
#[derive(Clone, Copy, Default, Serialize, Deserialize, Debug, PartialEq, Eq)]
#[serde(transparent)]
pub struct Orders([bool; 5]);
impl Orders {
    pub fn off(&self) -> bool {
        self.0 == [false; 5]
    }
    pub fn enabled(&self, d: Domain) -> bool {
        self.0[d as usize]
    }
    pub fn set(&mut self, d: Domain, on: bool) {
        self.0[d as usize] = on
    }
    pub fn next_turn(id: SeatId, t: u32) -> u32 {
        t + 1 + (12 + id.0 as u32 - t % 12) % 12
    }
}
#[derive(Clone, Copy, Serialize, Deserialize)]
pub struct Ping {
    pub step: u32,
    pub p: P,
    pub help: bool,
}
#[derive(Clone, Copy, Default, Serialize, Deserialize, PartialEq, Eq, Debug)]
#[serde(rename_all = "snake_case")]
pub(super) enum Task {
    #[default]
    Home,
    Guard,
    Scout,
    Capture,
    Camp,
    Assist,
    Regroup,
    Advance,
    Retreat,
}
#[derive(Clone, Copy, Serialize, Deserialize)]
pub(super) struct Intel {
    id: u32,
    p: P,
    base: bool,
    armed: bool,
    seen: u32,
}
#[derive(Default, Clone, Serialize, Deserialize)]
pub struct Plan {
    pub turns: u32,
    pub last: u32,
    pub(super) task: Task,
    pub point: P,
    pub issued: u32,
    pub scout: u32,
    pub scout_due: u32,
    pub patrol: u32,
    pub hero_due: u32,
    pub army_due: u32,
    pub request_due: u32,
    pub rally: u32,
    pub previous: [i32; 2],
    pub demand: [i32; 2],
    pub measured: u32,
    pub work: [u32; 5],
    pub missions: [u32; 9],
    intel: Vec<Intel>,
    plots: Vec<(u32, usize)>,
}
impl Mind {
    pub fn valid(&self, s: &State) -> bool {
        self.next < 101_000_000
            && self.home <= s.next_id
            && self.plan.as_ref().is_none_or(|m| {
                m.turns <= s.step
                    && m.last <= s.step
                    && m.measured <= s.step
                    && m.issued <= s.step
                    && m.scout <= s.next_id
                    && m.point.inside()
                    && m.intel.len() <= 96
                    && m.plots.len() <= 1024
                    && m.plots.iter().all(|&(t, c)| t <= s.step && c < SIDE * SIDE)
                    && m.intel.iter().all(|i| i.id <= s.next_id && i.seen <= s.step && s.inside(i.p))
                    && m.previous.iter().all(|v| (0..=100_000_000).contains(v))
                    && m.demand.iter().all(|v| (0..=100_000_000).contains(v))
            })
    }
}
struct Pace {
    interval: u32,
    scouts: u32,
    count: usize,
    level: u8,
}
impl Pace {
    fn for_level(level: u8) -> Self {
        // All periods are multiples of twelve. A seat always keeps its own turn, even on a difficulty change.
        let (interval, scouts, count) = match level {
            1 => (72, 52, 1),
            2 => (60, 37, 2),
            3 => (48, 26, 3),
            4 => (24, 17, 4),
            _ => (12, 12, 5),
        };
        Self { interval, scouts: scouts * HZ, count, level }
    }
}
impl Sim {
    pub fn think(&mut self, r: &Rules) {
        for id in self.s.live_seats() {
            if self.s.seats[id].ai.control.is_some() && self.s.seats[id].ai.level() == 4 {
                self.s.seats[id].ai.control().full_steps += 1;
            }
            let a = &self.s.seats[id];
            if a.ai.next > self.s.step || (!id.in_set(self.s.teams.ai) && a.ai.deputy.off()) {
                continue;
            }
            self.as_seat(id, |g| g.commander(r));
        }
    }
    fn commander(&mut self, r: &Rules) {
        let id = self.s.acting;
        let cfg = self.s.mode.slot(id);
        let slots = if cfg.controller == Controller::Ai { Orders([true; 5]) } else { self.s.seats[id].ai.deputy };
        let human = cfg.controller == Controller::Human;
        let mut pace = Pace::for_level(if human { 3 } else { cfg.ai_level });
        let (city_turn, hero_turn) = if human { self.schedule_duties(r, &mut pace) } else { (true, true) };
        let mut plan = self.s.seats[id].ai.plan.take().unwrap_or_default();
        self.s.seats[id].ai.next = self.s.step + pace.interval;
        plan.turns += 1;
        plan.plots.retain(|(t, _)| self.s.step.saturating_sub(*t) < 120 * HZ);
        if let Some(view) = View::gather(self, r, &pace, &mut plan) {
            let mut proposals = Proposals::default();
            for (domain, propose) in MODULES {
                if slots.enabled(domain) && (if domain == Domain::Hero { hero_turn } else { city_turn }) {
                    proposals.domain = domain;
                    propose(&view, &mut proposals)
                }
            }
            let orders = proposals.allocate(&view);
            self.carry_out(r, &mut plan, orders, pace.count);
        }
        self.s.seats[id].ai.plan = Some(plan);
    }
    fn carry_out(&mut self, r: &Rules, plan: &mut Plan, orders: Vec<Bid>, limit: usize) {
        let t = self.s.step;
        let mut count = 0;
        let id = self.s.acting;
        for bid in orders {
            if count >= limit {
                break;
            }
            let count_before = self.s.sites.len();
            if self.ai_order(r, bid.cmd, bid.domain).is_ok() {
                // Don't keep feeding builders to an exposed plot that was just destroyed.
                plan.plots.extend(self.s.sites.iter().skip(count_before).map(|b| (t, b.p.cell())));
                plan.last = t;
                plan.work[bid.domain as usize] += 1;
                bid.success.apply(plan, t);
                self.s.seats[id].ai.actions += 1;
                count += 1;
            }
        }
    }
}
type Advice = fn(&View<'_>, &mut Proposals);
const MODULES: [(Domain, Advice); 5] = [
    (Domain::Economy, economy::advise),
    (Domain::City, city::advise),
    (Domain::Recruit, recruit::advise),
    (Domain::Hero, hero::advise),
    (Domain::Army, army::advise),
];
