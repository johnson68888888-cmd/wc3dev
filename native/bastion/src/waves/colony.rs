//! Directors use their own colony, sightings, payroll and queue. The scheduled waves remain independent.
mod defs;
mod expansion;
mod growth;
mod layout;
mod legion;
pub(crate) mod mutations;
mod orders;
mod reports;
mod soil;
mod tables;
#[cfg(test)]
mod tests;
mod troops;
mod validate;
use crate::data::profile::Horde;
use crate::research::Answer;
use crate::{game::Sim, math, model::*, random::Dice, seats::Controller};
use Building as B;
pub use defs::{Industry, Level};
pub use expansion::{muster::Drill, outworks::Defences, rites::Rites};
use serde::{Deserialize, Serialize};
type Goods = [i32; 3];

pub fn nest(k: Building) -> bool {
    matches!(k, B::NEST | B::HIVE)
}
#[derive(Clone, Serialize, Deserialize)]
pub struct Colony {
    pub full: bool,
    pub goods: Goods,
    remainder: Goods,
    dice: Dice,
    next: u32,
    training: u32,
    pub built: u32,
    pub sent: u32,
    pub raids: u32,
    pub spent: i32,
    pub fallen: bool,
    pub objective: Option<P>,
    pub announced: u32,
    pub planned: Option<usize>,
    pub fire: [f32; 4],
    pub worth: [f32; 4],
    #[serde(default, skip_serializing_if = "std::collections::BTreeMap::is_empty")]
    casts: std::collections::BTreeMap<u32, legion::Casting>,
    reports: Vec<reports::Report>,
    #[serde(default, skip_serializing_if = "mutations::Research::empty")]
    pub research: mutations::Research,
    #[serde(skip)]
    sighted: mutations::Counters,
    army: [f32; 4],
    pub hatch: Vec<Hatch>,
    rot: Vec<Claim>,
    gathering: Vec<(u32, u32)>,
    pub king_out: bool,
    lane: Option<(u32, P, u32)>,
    consumed: i32,
    #[serde(default, skip_serializing_if = "expansion::Expansion::idle")]
    expansion: expansion::Expansion,
}
#[derive(Clone, Serialize, Deserialize)]
pub struct Hatch {
    door: u32,
    at: u32,
    kind: UnitKind,
    batch: u32,
}
#[derive(Clone, Serialize, Deserialize)]
struct Claim {
    owner: u32,
    p: P,
    size: f32,
    grown: f32,
    since: u32,
    lost: u32,
}
#[derive(Clone, Copy, Serialize, Deserialize)]
#[serde(tag = "act", rename_all = "snake_case")]
pub enum Action {
    Plan,
    Mutate { pool: u32, kind: mutations::Kind },
    Train { home: u32 },
    Grow { site: Building, p: P, home: u32 },
    Study { lab: u32, kind: expansion::rites::Discipline },
    Brood { temple: u32 },
    Raid { final_push: bool },
    Guard { home: u32 },
    Wall { side: u8 },
    Marshal { home: u32 },
}

impl Rules {
    pub(crate) fn horde_tier(&self, difficulty: f32) -> usize {
        self.levels.iter().rposition(|l| difficulty >= l.v).unwrap_or(0)
    }
}
impl Colony {
    fn new(r: &Rules, seed: u32, id: SeatId) -> Self {
        let full = matches!(r.preset.horde, Horde::Full | Horde::Auto);
        Self {
            full,
            goods: if full { r.colony.start } else { [0; 3] },
            remainder: [0; 3],
            next: HZ * r.colony.open,
            training: 0,
            built: 0,
            sent: 0,
            raids: 0,
            spent: 0,
            dice: Dice::horde(seed, id),
            fallen: false,
            announced: 0,
            planned: None,
            fire: [0.; 4],
            worth: [0.; 4],
            casts: Default::default(),
            reports: Vec::new(),
            research: Default::default(),
            sighted: Default::default(),
            army: [0.; 4],
            objective: None,
            hatch: Vec::new(),
            rot: Vec::new(),
            gathering: Vec::new(),
            king_out: false,
            lane: None,
            consumed: 0,
            expansion: Default::default(),
        }
    }
    pub(crate) fn release_all(&mut self, now: u32) {
        self.gathering.clear();
        for h in &mut self.hatch {
            h.at = now;
            h.batch = now
        }
    }
    pub(crate) fn can_pay(&self, goods: Goods) -> bool {
        self.goods.iter().zip(goods).all(|(&v, c)| v >= c)
    }
    pub(crate) fn pay(&mut self, goods: Goods) {
        for (v, c) in self.goods.iter_mut().zip(goods) {
            *v -= c
        }
        self.spent += goods[0];
    }
    fn reserve(&self, r: &Rules) -> i32 {
        let keep = if r.colony.expansion && !self.expansion.rites.known.is_empty() {
            r.muster.learned
        } else {
            r.colony.troops.keep
        };
        keep + if self.lane.is_some() { r.colony.plot(B::NEST).unwrap().goods[0] } else { 0 }
    }
    fn collect(&mut self, r: &Rules, s: &State, id: SeatId) {
        let d = &r.colony;
        let mut gains = [0; 3];
        for b in s.sites.iter().filter(|b| b.seat == id && b.ready()) {
            match b.k {
                B::NEST => {
                    gains[0] += (d.flesh as f32 * self.research.traits().factor(r, mutations::Kind::Giantnest)) as i32
                }
                B::HIVE => gains[0] += d.flesh,
                B::FLESH => gains[0] += d.produce[0],
                B::BONE => gains[1] += d.produce[1],
                B::SOUL => gains[2] += d.produce[2],
                _ => {}
            }
        }
        let cap = r.colony.room(s, id);
        let rate = d.rate[r.horde_tier(s.difficulty)];
        for (i, income) in gains.into_iter().enumerate() {
            let amount = income * rate + self.remainder[i];
            self.remainder[i] = amount % 100;
            self.goods[i] = (self.goods[i] + amount / 100).min(cap[i]);
        }
        self.consumed = 0;
    }
}
impl Sim {
    // This path is only used for a real expedition, never the art stage or the mass fixture.
    pub(crate) fn found_colonies(&mut self, r: &Rules) {
        let endless = self.s.endless(r);
        if !endless && (r.preset.horde == Horde::Off || r.preset.horde == Horde::Auto && self.s.difficulty <= 0.) {
            return;
        }
        for i in 0..self.s.mode.waves.len() {
            let id = self.s.mode.waves[i].seat;
            if self.s.mode.slot(id).controller != Controller::Director {
                continue;
            }
            let mut c = Colony::new(r, self.s.land.seed, id);
            if endless && !c.full {
                c.goods = r.colony.start;
                c.full = true;
            }
            if c.full {
                self.found_nests(r, id, &mut c);
                c.full = !c.rot.is_empty();
            }
            self.s.seats[id].colony = Some(Box::new(c));
        }
    }
    pub(crate) fn colony_step(&mut self, r: &Rules) {
        if self.s.step.is_multiple_of(HZ) {
            for a in &mut self.s.seats.0 {
                a.rended.retain(|_, (until, _)| *until > self.s.step);
            }
        }
        for i in 0..self.s.mode.waves.len() {
            let id = self.s.mode.waves[i].seat;
            let Some(mut c) = self.s.seats[id].colony.take() else { continue };
            if !c.research.jobs.is_empty() {
                self.incubation(id, &mut c);
            }
            let step = self.s.step;
            let w = &self.s.waves[i];
            let warning =
                !self.s.last_wave(r, w.number) && w.next <= step + r.wave.warn_before * HZ && c.announced <= w.number;
            let done = self.s.last_wave(r, w.number);
            let think = step >= c.next;
            if think {
                if !c.casts.is_empty() {
                    c.casts.retain(|&id, _| self.s.units.iter().any(|u| u.id == id && u.alive()));
                }
                c.next = step + ticks(r.colony.think[r.horde_tier(self.s.difficulty)]);
            }
            if think || warning {
                self.as_seat(id, |g| g.observe_horde(r, i, &mut c));
            }
            self.run_colony(r, id, &mut c, step);
            let build = c.full && !c.fallen && !done;
            let surge = build && think && self.s.night(r) && c.goods[0] >= c.reserve(r) + r.colony.troops.surge;
            self.s.seats[id].colony = Some(c);
            if warning {
                let _ = self.direct_horde(r, id, Action::Plan);
                if build {
                    let final_push = self.s.last_wave(r, self.s.waves[i].number + 1);
                    let _ = self.direct_horde(r, id, Action::Raid { final_push });
                }
            } else if surge {
                let _ = self.direct_horde(r, id, Action::Raid { final_push: false });
            }
            if build {
                self.nest_guards(r, id);
            }
            if think && build {
                self.as_seat(id, |g| g.develop(r, i));
            }
        }
    }
    fn run_colony(&mut self, r: &Rules, id: SeatId, c: &mut Colony, step: u32) {
        if c.full && !c.fallen {
            self.grow_sites(r, id, c);
            self.collect_pit(r, id, c);
            if step.is_multiple_of(HZ * r.income) {
                c.collect(r, &self.s, id);
            }
        }
        if c.full {
            self.expansion_step(r, id, c);
        }
        if c.full && step.is_multiple_of(HZ * r.colony.rot.tick) {
            self.rot_step(r, id, c);
        }
        if !c.hatch.is_empty() || !c.gathering.is_empty() {
            self.hatch(r, id, c)
        }
    }
    pub fn horde_action(&mut self, r: &Rules, cmd: Action) -> Answer {
        let id = self.s.acting;
        let i = self.s.mode.waves.iter().position(|src| src.seat == id).ok_or("无效的尸潮席位")?;
        let mut c = self.s.seats[id].colony.take().ok_or("该席位没有统帅")?;
        let result = match cmd {
            Action::Plan => self.plan_side(r, i, &mut c),
            Action::Mutate { pool, kind } => self.start_strain(r, &mut c, pool, kind),
            _ if !c.full || c.fallen || self.s.last_wave(r, self.s.waves[i].number) => Err("尸巢不再扩张"),
            Action::Train { home } => self.reinforce(r, &mut c, home),
            Action::Grow { site, p, home } => self.raise_site(r, &mut c, site, p, home),
            Action::Study { lab, kind } => self.study(r, &mut c, lab, kind),
            Action::Brood { temple } => self.brood(r, &mut c, temple),
            Action::Raid { final_push } => self.buy_party(r, &mut c, None, final_push),
            Action::Guard { home } => self.buy_party(r, &mut c, Some(home), false),
            Action::Wall { side } => self.raise_wall(r, &mut c, side),
            Action::Marshal { home } => self.call_marshal(r, &mut c, home),
        };
        self.s.seats[id].colony = Some(c);
        result
    }
}
