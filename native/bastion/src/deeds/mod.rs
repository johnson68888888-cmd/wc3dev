//! The sunken court and the shared state and dispatch for faction moves.
mod scene;
pub use scene::{Dome, Scene};
mod beats;
use beats::Beats;
pub mod arcane;
mod book;
mod currents;
pub mod doom;
pub mod horde;
mod missiles;
mod perform;
pub mod show;
pub mod sky;
mod strikes;
#[cfg(test)]
mod tests;
mod tide;
use crate::{game::Sim, math, model::*};
pub use book::*;
use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, BTreeSet};

/// Breath of an unled fighter between two skills, seconds.
const REST: f32 = 0.9;
const DENTS: usize = 6;

#[derive(Clone, Copy, PartialEq, Eq, Deserialize, Serialize, Debug)]
pub enum Kind {
    Lance,
    Pearl,
    Spear,
    Pierce,
    Arc,
    Mine,
    Mend,
    Slam,
    Eddy,
    Walls,
    Spill,
    Backflow,
    Depths,
}
/// Water at work. It outlives its caster once it is `loose`.
#[derive(Clone, Deserialize, Serialize)]
pub struct Cast {
    pub serial: u32,
    pub kind: Kind,
    pub by: u32,
    pub k: UnitKind,
    pub seat: SeatId,
    pub mark: u32,
    pub start: u32,
    pub p: P,
    pub y: f32,
    pub yaw: f32,
    pub v: [f32; 3],
    /// Its own second at which it landed, went off or was cut short; below 0 while it runs.
    pub end: f32,
    pub cut: bool,
    pub loose: bool,
    pub stage: u32,
    pub struck: BTreeSet<u32>,
    /// Points it leapt through: x, height, z, second.
    pub path: Vec<[f32; 4]>,
    pub size: f32,
}
#[derive(Clone, Copy, Deserialize, Serialize)]
pub struct Splash {
    pub at: u32,
    pub serial: u32,
    pub p: P,
    pub y: f32,
    pub size: f32,
    pub yaw: f32,
    pub kind: Drip,
}
#[derive(Clone, Copy, PartialEq, Eq, Deserialize, Serialize)]
pub enum Drip {
    Burst,
    Heal,
    Sunder,
    Block,
    Ring,
    /// Only felt: the cast itself shows it.
    Boom,
    Step,
}
#[derive(Clone, Deserialize, Serialize)]
pub struct Performer {
    pub id: u32,
    pub act: Option<Move>,
    pub start: u32,
    beats: usize,
    mark: u32,
    aim: P,
    wait: BTreeMap<Move, u32>,
    rest: u32,
    left: bool,
    /// Out of its hand: the spear flies.
    pub thrown: bool,
    foot: bool,
    guard: f32,
    veil_end: u32,
    dents: Vec<(f32, u32)>,
}
#[derive(Clone, Default, Deserialize, Serialize)]
pub struct House {
    pub performers: Vec<Performer>,
    pub casts: Vec<Cast>,
    marks: BTreeMap<u32, (u32, u32)>,
    splashes: Vec<Splash>,
    serial: u32,
}
/// The row of `id` in a list with one row for each body. Such lists follow the order of arrival, which the ids rise
/// with, so halving finds nearly every row. The few out of order are looked for one by one.
pub fn place<T>(rows: &[T], id: u32, key: impl Fn(&T) -> u32) -> Option<usize> {
    rows.binary_search_by_key(&id, &key).ok().or_else(|| rows.iter().position(|row| key(row) == id))
}
#[derive(Clone, Copy)]
struct Foe {
    i: usize,
    id: u32,
    p: P,
    r: f32,
}
#[derive(Clone, Copy, Deserialize, Serialize)]
struct Who {
    id: u32,
    k: UnitKind,
    seat: SeatId,
}
impl Performer {
    fn new(id: u32) -> Self {
        Self {
            id,
            act: None,
            start: 0,
            beats: 0,
            mark: 0,
            aim: P(0., 0.),
            wait: BTreeMap::new(),
            rest: 0,
            left: false,
            thrown: false,
            foot: false,
            guard: 0.,
            veil_end: 0,
            dents: vec![],
        }
    }
    /// In the laboratory only the asked move is ready.
    pub fn rehearse(&mut self, f: &Fighter, slot: Option<usize>) {
        for (i, d) in f.skills.iter().enumerate() {
            self.wait.insert(d.key, if slot == Some(i) { 0 } else { u32::MAX });
        }
    }
}
impl House {
    /// Nobody of a house has appeared yet: a save has nothing to say about it.
    pub fn fresh(&self) -> bool {
        self.serial == 0 && self.idle()
    }
    pub fn idle(&self) -> bool {
        self.casts.is_empty() && self.performers.is_empty()
    }
}
impl State {
    fn seconds(&self, since: u32) -> f32 {
        (self.step - since) as f32 * DT
    }
    fn who(&self, b: &Body) -> Who {
        Who { id: b.id, k: b.k, seat: b.seat }
    }
    fn splash(&mut self, kind: Drip, p: P, y: f32, size: f32, yaw: f32) {
        self.house.serial += 1;
        self.house.splashes.push(Splash { at: self.step, serial: self.house.serial, p, y, size, yaw, kind });
    }
    fn cast(&mut self, kind: Kind, by: Who, p: P, yaw: f32) -> &mut Cast {
        self.house.serial += 1;
        self.house.casts.push(Cast {
            serial: self.house.serial,
            kind,
            by: by.id,
            k: by.k,
            seat: by.seat,
            mark: 0,
            start: self.step,
            p,
            y: 0.,
            yaw,
            v: [0.; 3],
            end: -1.,
            cut: false,
            loose: false,
            stage: 0,
            struck: BTreeSet::new(),
            path: vec![],
            size: 1.,
        });
        self.house.casts.last_mut().unwrap()
    }
}
impl Sim {
    /// Bodies just summoned or already dead are outside the live grid.
    fn place_of(&self, id: u32) -> Option<usize> {
        self.near.index_of(&id).copied().or_else(|| place(&self.s.units, id, |u| u.id))
    }
    /// Whoever has moves of its own gets a performer.
    pub fn assemble(&mut self, r: &Rules) {
        self.assemble_forge(r);
        self.assemble_court(r);
        self.assemble_band(r);
        for u in self.s.units.iter().filter(|u| u.alive() && r.tide.fighter(u.k).is_some()) {
            if place(&self.s.house.performers, u.id, |m| m.id).is_none() {
                self.s.house.performers.push(Performer::new(u.id))
            }
        }
    }
    pub fn deeds(&mut self, r: &Rules) {
        if self.s.step.is_multiple_of(10) {
            self.assemble(r)
        }
        self.forge(r);
        self.step_court(r);
        self.step_band(r);
        if self.s.house.idle() {
            return;
        }
        let mut crew = std::mem::take(&mut self.s.house.performers);
        crew.retain_mut(|m| {
            let Some(&i) = self.near.index_of(&m.id) else { return false };
            if !self.s.units[i].alive() {
                self.break_off(m);
                return false;
            }
            self.perform(r, m, i);
            true
        });
        self.s.house.performers = crew;
        let mut casts = std::mem::take(&mut self.s.house.casts);
        for n in 0..casts.len() {
            missiles::flow(self, r, &mut casts, n)
        }
        let now = self.s.step;
        casts.retain(|c| c.end < 0. || (now - c.start) as f32 * DT <= c.end + show::linger(c.kind));
        casts.append(&mut self.s.house.casts);
        self.s.house.casts = casts;
        self.s.house.splashes.retain(|s| now - s.at < 2 * HZ);
        self.s.house.marks.retain(|_, m| m.1 > now);
    }
}
