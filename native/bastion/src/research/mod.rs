//! Technologies and projects are faction-wide. A building owns the timer, resources are committed at the start.
use crate::math;
mod crew;
pub mod defs;
mod job;
mod power;
mod veteran;
use crate::{game::Sim, gear::Legion, hero::Stats, model::*};
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
pub const WEAPON: usize = 0;
pub const ARMOR: usize = 1;
pub const FORT: usize = 2;
pub const SHIELD: usize = 3;
pub const PIERCE: usize = 4;
pub const BARB: usize = 5;
pub const ALCHEMY: usize = 6;
pub const QUIET: usize = 7;
pub const BEACON: usize = 8;
pub const MILITIA: usize = 9;
pub const MERLON: usize = 10;
pub const OIL: usize = 11;
pub const PROJECT: usize = 12;
const TOPICS: usize = 19;
pub const TOWER: Building = Building::TOWER;
pub const WOOD: Building = Building::WOOD;
pub const STONE: Building = Building::STONE;
pub const DOCK: Building = Building::DOCK;
pub const WELL: Building = Building::WELL;
pub const BRAZIER: Building = Building::BRAZIER;
pub const FROST: Building = Building::FROST;
pub const GATE: Building = Building::GATE;
pub type Answer = Result<(), &'static str>;

#[derive(Serialize, Deserialize, Clone, Copy)]
pub struct Job {
    pub site: u32,
    #[serde(with = "crate::kinds::fixed::subjects")]
    pub topic: usize,
    pub pick: Option<u8>,
    pub begin: u32,
    pub end: u32,
    pub gold: i32,
    pub wood: i32,
}
#[derive(Serialize, Deserialize, Clone, Default)]
pub struct Knowledge {
    pub levels: [u32; TOPICS],
    pub picked: [Option<u8>; 3],
    pub jobs: Vec<Job>,
    #[serde(default, skip_serializing_if = "Legion::off")]
    pub legion: Legion,
    #[serde(skip)]
    pub boost: Buffs,
}
#[derive(Serialize, Clone, Copy)]
pub struct Buffs {
    pub damage: f32,
    pub rate: f32,
    pub armor: f32,
    pub hp: f32,
    pub wall: f32,
    pub range: f32,
}
impl Default for Buffs {
    fn default() -> Self {
        Self { damage: 1., rate: 1., armor: 0., hp: 1., wall: 1., range: 0. }
    }
}
impl Knowledge {
    pub fn active(&self, k: usize) -> bool {
        self.levels[k] > 0
    }
    pub fn project(k: Building) -> Option<usize> {
        Some(match k {
            CC => 12,
            Building::HOUSE => 13,
            MILL => 14,
            DOCK => 15,
            TOWER => 16,
            Building::BALLISTA => 17,
            Building::CATAPULT => 18,
            _ => return None,
        })
    }
    pub fn level(&self, k: Building) -> usize {
        Self::project(k).map_or(0, |i| self.levels[i] as usize)
    }
    pub fn design<'a>(&self, r: &'a Rules, k: Building) -> &'a Spec {
        let lv = self.level(k);
        if lv == 0 { &r.buildings[k] } else { &r.designs[k][lv - 1] }
    }
    pub fn max_hp(&self, r: &Rules, k: Building) -> f32 {
        math::round(self.design(r, k).hp * self.boost.wall)
    }
    pub fn seats(&self, r: &Rules, k: Building) -> usize {
        self.design(r, k).garrison + if k == TOWER && self.active(MERLON) { r.studies.fx.merlon.posts } else { 0 }
    }
    pub fn busy(&self, id: u32) -> bool {
        self.jobs.iter().any(|job| job.site == id && job.topic < PROJECT)
    }
    pub fn price(&self, r: &Rules, key: usize) -> Option<(i32, i32, f32)> {
        let def = r.studies.subjects.get(key)?;
        let n = self.levels[key];
        if key >= 3 || n < r.studies.max {
            return def.fees.get(n as usize).copied();
        }
        let (g, w, _) = def.fees.last()?;
        let d = &r.studies.refine;
        let cost = (1. + d.rise * (n + 1 - r.studies.max) as f32).min(d.top);
        Some((math::round(*g as f32 * cost) as i32, math::round(*w as f32 * cost) as i32, d.seconds))
    }
    pub fn choice(&self, r: &Rules, key: usize) -> bool {
        key < 3 && self.levels[key] + 1 == r.studies.max
    }
    pub fn refresh(&mut self, r: &Rules) {
        let n = r.studies.max;
        let b = &r.studies.bonus;
        let refine = |k: usize| {
            let f = &r.studies.refine;
            1. + f.gain * math::powf(self.levels[k].saturating_sub(n) as f32, f.fade)
        };
        let branch = |k: usize, j: u8| -> usize {
            if self.levels[k] >= n && self.picked[k] != Some(j) {
                n as usize - 1
            } else {
                self.levels[k].min(n) as usize
            }
        };
        self.boost = Buffs {
            damage: (1. + b.weapon_dmg[branch(WEAPON, 0)]) * refine(WEAPON),
            rate: if self.picked[WEAPON] == Some(1) { 1. / (1. + b.speed) } else { 1. },
            hp: (1. + b.armor_hp[branch(ARMOR, 1)]) * refine(ARMOR),
            armor: b.armor_add[branch(ARMOR, 0)],
            wall: (1. + b.fort_hp[branch(FORT, 0)]) * refine(FORT),
            range: b.fort_range[branch(FORT, 1)],
        }
    }
    pub fn valid(&self, r: &Rules, s: &State) -> bool {
        if self.jobs.len() > TOPICS || !self.legion.valid(&r.stores) {
            return false;
        }
        for (k, &v) in self.levels.iter().enumerate() {
            if k < 3 {
                if v > 100_000
                    || (v >= r.studies.max) != self.picked[k].is_some()
                    || self.picked[k].is_some_and(|j| j > 1)
                {
                    return false;
                }
            } else if v as usize > r.studies.subjects[k].fees.len() {
                return false;
            }
        }
        self.jobs.iter().enumerate().all(|(i, j)| {
            let Some((g, w, t)) = self.price(r, j.topic) else { return false };
            !self.jobs[..i]
                .iter()
                .any(|q| q.topic == j.topic || q.site == j.site && q.topic < PROJECT && j.topic < PROJECT)
                && j.pick.is_some() == self.choice(r, j.topic)
                && j.pick.is_none_or(|n| n < 2)
                && j.begin <= s.step
                && j.end > s.step
                && j.end - j.begin == ticks(t)
                && j.gold == g
                && j.wood == w
                && s.sites.iter().any(|b| {
                    b.seat == s.acting && b.ready() && b.id == j.site && b.k == r.studies.subjects[j.topic].place
                })
        })
    }
}
