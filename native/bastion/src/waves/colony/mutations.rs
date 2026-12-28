//! Spawning-pool research is paid for on acceptance. It lives with the director,
//! while the permanent result applies to old and new members of the same horde.
use super::*;
use crate::dispatch::Notice;
mod choose;
pub(super) use choose::{Counters, Defense};
mod harm;
pub use harm::Hit;
#[cfg(test)]
mod tests;

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Kind {
    Hide,
    Siege,
    Fireproof,
    Infection,
    Coldbone,
    Rotblood,
    Giantnest,
    Hatch,
}
use Kind::*;
const KEYS: [Kind; 8] = [Hide, Siege, Fireproof, Infection, Coldbone, Rotblood, Giantnest, Hatch];

#[derive(Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
pub struct Row {
    pub kind: Kind,
    pub name: String,
    pub icon: String,
    pub tip: String,
    pub essence: i32,
    pub time: u32,
    factor: Option<f32>,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields, rename_all = "camelCase")]
pub struct Chart {
    pub limit: [usize; 2],
    caldera: UnitKind,
    sample: f32,
    defenses: f32,
    fire: f32,
    army: f32,
    army_weight: f32,
    pub ram_share: f32,
    pub ram_cost: i32,
    chill: f32,
    shots: usize,
    pub brood: i32,
    pub elders: [UnitKind; 2],
    pub ram: UnitKind,
    pub rows: [Row; 8],
}
impl Chart {
    pub(super) fn valid(&self, r: &Rules) -> bool {
        self.limit.iter().all(|n| (1..=KEYS.len()).contains(n))
            && self.limit[0] <= self.limit[1]
            && [self.sample, self.defenses, self.fire, self.army].iter().all(|v| (0.1..=10000.).contains(v))
            && [self.army_weight, self.chill, self.ram_share].iter().all(|v| (0.0..=1.).contains(v))
            && [self.ram_cost, self.brood].iter().all(|v| (1..=10000).contains(v))
            && (1..=16).contains(&self.shots)
            && self.ram == r.legion.crowd.ram.unit
            && self.elders[0] != self.elders[1]
            && self.elders.iter().all(|&u| r.legion.kin.iter().any(|e| e.unit == u))
            && self.rows.iter().zip(KEYS).all(|(row, k)| {
                row.kind == k
                    && (1..=3600).contains(&row.time)
                    && (1..=10000).contains(&row.essence)
                    && !row.name.is_empty()
                    && !row.tip.is_empty()
                    && !row.icon.is_empty()
                    && match (k, row.factor) {
                        (Hatch, None) => true,
                        (Siege | Infection | Giantnest, Some(q)) => (1.0..=10.).contains(&q),
                        (Hide | Coldbone | Fireproof | Rotblood, Some(q)) => (0.0..=1.).contains(&q),
                        _ => false,
                    }
            })
    }
    pub fn cap(&self, difficulty: f32) -> usize {
        self.limit[usize::from(difficulty >= crate::waves::HELL)]
    }
}

#[derive(Clone, Copy, Default)]
pub(crate) struct Traits(u8);
impl Traits {
    fn add(&mut self, k: Kind) {
        self.0 |= 1 << (k as usize);
    }
    pub fn has(self, k: Kind) -> bool {
        self.0 & (1 << (k as usize)) != 0
    }
    pub fn factor(self, r: &Rules, k: Kind) -> f32 {
        if self.has(k) { r.colony.mutations.rows[k as usize].factor.unwrap_or(1.) } else { 1. }
    }
    pub fn shots(self, r: &Rules) -> usize {
        if self.has(Giantnest) { r.colony.mutations.shots } else { 1 }
    }
}

#[derive(Clone, Copy, Serialize, Deserialize)]
pub struct Job {
    pub kind: Kind,
    pub pool: u32,
    pub end: u32,
}
#[derive(Clone, Default, Serialize, Deserialize)]
pub struct Research {
    pub done: Vec<Kind>,
    pub jobs: Vec<Job>,
    pub born: Vec<(u32, u32)>,
    pub lost: u32,
}
impl Research {
    pub(super) fn empty(&self) -> bool {
        self.jobs.is_empty() && self.done.is_empty() && self.born.is_empty() && self.lost == 0
    }
    pub(crate) fn traits(&self) -> Traits {
        let mut m = Traits::default();
        for &k in &self.done {
            m.add(k)
        }
        m
    }
    fn known(&self, k: Kind) -> bool {
        self.done.contains(&k) || self.jobs.iter().any(|j| j.kind == k)
    }
    fn room(&self, r: &Rules, s: &State) -> bool {
        self.done.len() + self.jobs.len() < r.colony.mutations.cap(s.difficulty)
    }
    pub(super) fn valid(&self, r: &Rules, s: &State, full: bool) -> bool {
        let m = &r.colony.mutations;
        let site = |id, k| s.sites.iter().any(|b| b.id == id && b.k == k && b.seat == s.acting && b.ready());
        (full || self.empty())
            && self.done.len() + self.jobs.len() <= m.cap(s.difficulty)
            && self.lost <= s.next_id
            && self.done.iter().enumerate().all(|(i, k)| !self.done[..i].contains(k))
            && self.jobs.iter().enumerate().all(|(i, j)| {
                !self.done.contains(&j.kind)
                    && s.step < j.end
                    && j.end <= s.step + HZ * m.rows[j.kind as usize].time
                    && site(j.pool, B::POOL)
                    && self.jobs[..i].iter().all(|p| p.pool != j.pool && p.kind != j.kind)
            })
            && (self.done.contains(&Hatch) || self.born.is_empty())
            && self.born.len() <= s.sites.len()
            && self.born.iter().enumerate().all(|(i, &(door, id))| {
                site(door, B::NEST)
                    && self.born[..i].iter().all(|&(d, j)| d != door && j != id)
                    && s.units.iter().any(|u| u.id == id && u.seat == s.acting && m.elders.contains(&u.k) && u.alive())
            })
    }
}

impl State {
    fn strain_notice(&mut self, p: P, kind: Kind, ready: bool) {
        let viewers = self.alive_cities().filter(|&id| self.visible_to(id, p)).fold(0, |m, id| m | id.bit());
        for seat in crate::seats::members(viewers) {
            self.emit(Event::Dispatch(Notice::Mutation { seat, row: kind as usize, ready }));
        }
    }
    pub(crate) fn strains(&self, id: SeatId) -> Traits {
        self.seats[id].colony.as_ref().map_or_else(Traits::default, |c| c.research.traits())
    }
    // The bit set on a body is derived. Only the director's completed research is saved.
    pub(crate) fn restore_strains(&mut self) {
        for src in &self.mode.waves {
            let m = self.strains(src.seat);
            for u in &mut self.units {
                if u.seat == src.seat {
                    u.strains = m;
                }
            }
        }
    }
}
impl Sim {
    pub(super) fn start_strain(&mut self, r: &Rules, c: &mut Colony, pool: u32, kind: Kind) -> Answer {
        let s = &self.s;
        let Some(b) = s.sites.iter().find(|b| b.id == pool && b.seat == s.acting && b.k == B::POOL && b.ready()) else {
            return Err("孵化池不可用");
        };
        if !c.full
            || c.fallen
            || !c.research.room(r, s)
            || c.research.known(kind)
            || c.research.jobs.iter().any(|j| j.pool == pool)
        {
            return Err("无法研究这项变异");
        }
        let row = &r.colony.mutations.rows[kind as usize];
        let cost = [row.essence, 0, 0];
        if !c.can_pay(cost) {
            return Err("腐肉不足");
        }
        c.pay(cost);
        c.research.jobs.push(Job { pool, kind, end: s.step + HZ * row.time });
        self.s.strain_notice(b.p, kind, false);
        Ok(())
    }
    pub(super) fn incubation(&mut self, id: SeatId, c: &mut Colony) {
        let s = &mut self.s;
        let n = c.research.done.len();
        c.research.jobs.retain(|j| {
            if j.end > s.step {
                return true;
            }
            if let Some(b) = s.sites.iter().find(|b| b.id == j.pool && b.seat == id && b.k == B::POOL && b.ready()) {
                c.research.done.push(j.kind);
                s.strain_notice(b.p, j.kind, true);
            }
            false
        });
        if n != c.research.done.len() {
            let m = c.research.traits();
            for u in &mut s.units {
                if u.seat == id {
                    u.strains = m
                }
            }
        }
    }
}
