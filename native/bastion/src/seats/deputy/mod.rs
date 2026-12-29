//! The human seat keeps the same commander as any other city. These settings narrow its authority.
use super::{Domain, Mind, Orders};
use crate::{game::Sim, model::*, orders::Order, research::Answer};
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
mod authority;
mod blueprint;
mod ownership;
mod panel;
mod upkeep;
pub(crate) use panel::Marked;
mod policy;
#[cfg(test)]
mod tests;
pub use blueprint::Plot;
pub(crate) use blueprint::{Draft, Sketch};
pub use policy::{Clock, Delay, Goals, Policy, Style};

#[derive(Clone, Default, Serialize, Deserialize)]
#[serde(default, deny_unknown_fields)]
pub(crate) struct Update {
    pub level: Option<u8>,
    pub on: Option<bool>,
    pub reserve: Option<i32>,
    pub style: Option<Style>,
    pub keep: Option<usize>,
    pub delay: Option<Delay>,
}
#[derive(Clone, Serialize, Deserialize)]
pub struct Control {
    pub style: Style,
    pub delay: Delay,
    pub reserve: i32,
    pub keep: usize,
    pub next_city: u32,
    pub next_hero: u32,
    pub phase: usize,
    pub retreat: bool,
    pub level: u8,
    pub choose: bool,
    pub previous: Option<bool>,
    pub plans: Vec<Plot>,
    pub graded: bool,
    pub full_steps: u32,
    pub ruins: Vec<(u32, Plot)>,
    pub reviewing: bool,
    held: BTreeMap<u32, ownership::Held>,
}
impl Default for Control {
    fn default() -> Self {
        Self {
            next_city: 0,
            next_hero: 0,
            phase: 0,
            retreat: false,
            style: Style::Balanced,
            delay: Delay::default(),
            reserve: 0,
            keep: 0,
            level: 1,
            choose: true,
            previous: None,
            plans: Vec::new(),
            reviewing: false,
            graded: false,
            full_steps: 0,
            ruins: Vec::new(),
            held: BTreeMap::new(),
        }
    }
}
impl Control {
    pub(crate) fn delegated(&self, step: u32) -> bool {
        self.full_steps > step / 2
    }
    pub fn valid(&self, s: &State, r: &Rules) -> bool {
        let d = &r.deputy;
        self.phase < 4
            && self.next_city < 101_000_000
            && self.next_hero < 101_000_000
            && (1..=4).contains(&self.level)
            && d.delays.contains(&self.delay)
            && d.private_gold.contains(&self.reserve)
            && self.keep < d.keeps.len()
            && self.plans.len() <= d.max_plans
            && self.full_steps <= s.step
            && self.ruins.len() <= s.next_id as usize
            && self.ruins.iter().all(|(t, q)| *t <= s.step && q.valid(s, r))
            && (!self.reviewing || !self.plans.is_empty())
            && self
                .plans
                .iter()
                .enumerate()
                .all(|(i, p)| p.valid(s, r) && self.plans[..i].iter().all(|q| !p.overlap(r, q)))
            && self.held.iter().all(|(&id, h)| id != 0 && id <= s.next_id && h.since.is_none_or(|t| t <= s.step))
            && self.previous.is_none_or(|_| s.seats[s.acting].ai.level() == 4)
    }
}
impl Mind {
    pub(crate) fn control(&mut self) -> &mut Control {
        self.control.get_or_insert_with(Default::default)
    }
    pub(crate) fn level(&self) -> i8 {
        let on = |d| self.deputy.enabled(d);
        match (on(Domain::Economy), on(Domain::City), on(Domain::Recruit), on(Domain::Army)) {
            (false, false, false, false) => 0,
            (true, false, false, false) => 1,
            (true, true, false, false) => 2,
            (true, true, true, false) => 3,
            (true, true, true, true) if on(Domain::Hero) => 4,
            _ => -1,
        }
    }
    pub(crate) fn money(&self, r: &Rules) -> (i32, i32) {
        let Some(a) = &self.control else { return (0, 0) };
        let keep = &r.deputy.keeps[a.keep];
        (if a.level >= 3 { keep.gold.max(a.reserve) } else { keep.gold }, keep.wood)
    }
    pub(crate) fn goals<'a>(&self, r: &'a Rules) -> Option<&'a Goals> {
        (!self.deputy.off()).then(|| &r.deputy.styles[self.control.as_ref().map_or(0, |a| a.style as usize)])
    }
    pub(crate) fn synchronize(&mut self, seat: SeatId, step: u32) {
        if !self.deputy.off() && self.next <= step {
            self.next = Orders::next_turn(seat, step);
        }
        let full = self.level() == 4;
        let active = self.deputy.enabled(Domain::Hero);
        let c = self.control();
        if full {
            if c.previous.is_none() {
                c.previous = Some(active);
                c.reviewing = false
            }
        } else if let Some(previous) = c.previous.take() {
            self.deputy.set(Domain::Hero, previous);
        }
        if self.level() == 0 {
            self.control().ruins.clear()
        }
        let d = self.deputy;
        self.control().held.retain(|_, v| v.scope(d));
    }
}
impl Update {
    fn validate(&self, r: &Rules) -> Answer {
        let p = &r.deputy;
        if self.level.is_some_and(|n| !(1..=4).contains(&n))
            || self.reserve.is_some_and(|v| !p.private_gold.contains(&v))
            || self.keep.is_some_and(|k| k >= p.keeps.len())
            || self.delay.is_some_and(|v| !p.delays.contains(&v))
        {
            return Err("副官选项无效");
        }
        if self.level.is_none()
            && self.on.is_none()
            && self.keep.is_none()
            && self.reserve.is_none()
            && self.style.is_none()
            && self.delay.is_none()
        {
            return Err("请选择副官选项");
        }
        Ok(())
    }
}
impl Sim {
    pub(crate) fn configure_deputy(&mut self, r: &Rules, u: Update) -> Answer {
        u.validate(r)?;
        let seat = self.s.acting;
        let m = &mut self.s.seats[seat].ai;
        let level = m.level();
        let hero = m.deputy.enabled(Domain::Hero);
        let d = m.control();
        if let Some(v) = u.style {
            d.style = v
        }
        if let Some(v) = u.reserve {
            d.reserve = v
        }
        if let Some(v) = u.keep {
            d.keep = v
        }
        if let Some(v) = u.delay {
            d.delay = v
        }
        if let Some(v) = u.level {
            d.level = v
        }
        let tier = d.level;
        if u.on.is_some() || u.level.is_some() {
            d.graded = true;
            let on = u.on.unwrap_or(level != 0 || tier == 4);
            if on && tier == 4 {
                if level != 4 {
                    d.previous = Some(hero);
                    d.reviewing = false
                }
                m.deputy.set(Domain::Hero, true);
            }
            for (i, kind) in [Domain::Economy, Domain::City, Domain::Recruit, Domain::Army].into_iter().enumerate() {
                m.deputy.set(kind, on && i < usize::from(tier));
            }
        }
        m.synchronize(seat, self.s.step);
        Ok(())
    }
    pub(crate) fn hero_pilot(&mut self, on: Option<bool>, choose: Option<bool>) -> Answer {
        let seat = self.s.acting;
        let m = &mut self.s.seats[seat].ai;
        if on.is_none() && choose.is_none() {
            return Err("请选择英雄托管选项");
        }
        if on == Some(false) && m.level() == 4 {
            return Err("全托管期间由副官指挥英雄");
        }
        if let Some(v) = choose {
            m.control().choose = v
        }
        if let Some(v) = on {
            m.deputy.set(Domain::Hero, v);
            m.control().retreat = false
        }
        m.synchronize(seat, self.s.step);
        Ok(())
    }
    pub(crate) fn priest_heal(&mut self, r: &Rules, units: Vec<u32>, on: bool) -> Answer {
        let targets = self.unit_indices(units)?;
        let mut changed = false;
        for i in targets {
            let u = &mut self.s.units[i];
            if u.seat == self.s.acting && r.units[u.k].skill == crate::rules::Skill::Heal {
                u.heal_off = !on;
                changed = true;
            }
        }
        if changed { Ok(()) } else { Err("请选择己方治疗单位") }
    }
}
