//! Those who serve the pale widow: a guard, a warlock and an executioner. They step out of her coffins, walk like
//! everybody else, and have a plain blow and one great skill each. Both they and the coffins can be struck.
use super::*;
use crate::kinds::UnitKind;
use crate::war::Blow;
mod orders;
pub use orders::befall;

/// How wide the guard stabs and the executioner mows.
const STAB: f32 = 1.1;
const MOWS: f32 = 1.35;
/// Out of the coffin: he stands in it until `FROM`, and is `FAR` metres before it at `TO`.
mod steps {
    pub const FROM: f32 = 0.28;
    pub const TO: f32 = 0.95;
    pub const FAR: f32 = 6.;
    /// Nobody strikes him before that.
    pub const OPEN: f32 = 0.5;
}
/// Three rushes of the guard; each throws a crescent of blood `RUNS` metres on.
pub mod moons {
    pub const RUSH: f32 = 3.6;
    /// Seconds a rush takes, up to its blow.
    pub const QUICK: f32 = 0.12;
    pub const RUNS: f32 = 13.;
    pub const HALF: f32 = 3.1;
    pub const OVER: f32 = 0.3;
    pub const SHARE: f32 = 0.5;
}
/// The warlock's star of blood goes to pieces over the crowd: spears for `LASTS` seconds, then they burst.
pub mod star {
    pub const R: f32 = 6.4;
    pub const HIGH: f32 = 10.5;
    pub const FALLS: f32 = 0.3;
    pub const LASTS: f32 = 0.45;
    pub const SHARE: f32 = 0.85;
    pub const BURSTS: f32 = 1.15;
    pub const BURST: f32 = 0.5;
}
/// The executioner leaps on the thick of them from second `UP`; what he hooks he draws in, and it bursts.
pub mod harvest {
    pub const UP: f32 = 0.3;
    pub const HIGH: f32 = 9.;
    pub const R: f32 = 7.;
    pub const SHARE: f32 = 1.1;
    pub const DRAWS: f32 = 0.32;
    pub const BURSTS: f32 = 0.42;
    pub const BURST: f32 = 0.8;
}
/// Her skirt on the ground: how far it reaches behind and before her, how wide it is, how fast one steps aside.
mod skirt {
    pub const BACK: f32 = -5.;
    pub const AHEAD: f32 = 1.;
    pub const R: f32 = 5.;
    pub const SPEED: f32 = 9.;
}
const TURN: f32 = 4.;

#[derive(Clone, Deserialize)]
pub struct Act {
    pub seconds: f32,
    pub hits: Vec<f32>,
}
/// One of the three as data, in the widow's metres. `wait` and `skill`: seconds between two blows and two skills;
/// `from`: how close he must be for the skill; `fall`: how long he takes to die.
#[derive(Clone, Deserialize)]
pub struct Servitor {
    pub unit: UnitKind,
    pub reach: f32,
    pub share: f32,
    pub wait: f32,
    pub skill: f32,
    pub from: f32,
    pub strike: Act,
    pub feat: Act,
    pub emerge: f32,
    pub fall: f32,
}
#[derive(Clone, Copy, PartialEq, Eq, Deserialize, Serialize, Debug)]
pub enum Task {
    Rest,
    Emerge,
    Strike,
    Feat,
}
#[derive(Clone, Deserialize, Serialize)]
pub struct Servant {
    pub id: u32,
    /// Which of the three, by his place among the coffins.
    pub who: usize,
    /// His lady, or himself in the laboratory.
    pub by: u32,
    h: Hand,
    /// When he goes back to what he came from.
    until: u32,
    pub act: Task,
    pub t: f32,
    was: f32,
    /// Seconds until the next blow and the next skill. They run while he is at nothing.
    rest: f32,
    skill: f32,
    mark: u32,
    /// Where his skill is aimed, and where he stood as it began.
    aim: P,
    left: P,
}
/// What the picture needs of one of them, alive or dead. `fell`: seconds since then, below 0 while he lives.
#[derive(Clone)]
pub struct Attendant {
    pub who: usize,
    pub act: Task,
    pub t: f32,
    pub p: P,
    pub prev: P,
    pub fell: f32,
}
impl crate::kinds::roster::Plays for Servitor {
    fn kinds(&self) -> impl Iterator<Item = UnitKind> {
        std::iter::once(self.unit)
    }
}
impl Servitor {
    fn act(&self, of: Task) -> Option<&Act> {
        match of {
            Task::Strike => Some(&self.strike),
            Task::Feat => Some(&self.feat),
            _ => None,
        }
    }
    fn seconds(&self, of: Task) -> f32 {
        self.act(of).map_or(self.emerge, |a| a.seconds)
    }
}
impl Book {
    pub fn servitor(&self, k: UnitKind) -> Option<(usize, &Servitor)> {
        self.servants.place(k).map(|i| (i, &self.servants[i]))
    }
}
impl Servant {
    /// How far through the leap of the executioner's skill at second `t`, 0..1.
    fn leapt(&self, d: &Servitor, t: f32) -> f32 {
        if self.who != HEADSMAN || self.act != Task::Feat {
            return 0.;
        }
        ((t - harvest::UP) / (d.feat.hits[0] - harvest::UP)).clamp(0., 1.)
    }
}
/// Their places in the row of coffins, from her left to her right.
pub const WARLOCK: usize = 0;
pub const HEADSMAN: usize = 1;
pub const GUARD: usize = 2;

impl State {
    fn servant_by_id(&self, id: u32) -> Option<&Servant> {
        let rows = &self.doom.servants;
        place(rows, id, |s| s.id).map(|i| &rows[i])
    }
    fn servant_of(&self, r: &Rules, u: &Body) -> Option<&Servant> {
        r.doom.servitor(u.k)?;
        self.servant_by_id(u.id).filter(|s| s.act != Task::Rest)
    }
    /// First pose and number of poses of each move as tools/retinue.mjs bakes them.
    pub fn servant_pose(&self, r: &Rules, u: &Body) -> Option<(f32, f32)> {
        let s = self.servant_of(r, u)?;
        let (first, n) = match s.act {
            Task::Strike => (80., 32.),
            Task::Feat => (112., 44.),
            _ => (156., 24.),
        };
        let over = r.doom.servants[s.who].seconds(s.act);
        let at = |t: f32| first + (n - 1.) * (t / over).clamp(0., 1.);
        Some((at(s.t), at(s.t) - at(s.was)))
    }
    /// Metres the leaping executioner is off the ground, and a step ago.
    pub fn servant_lift(&self, r: &Rules, u: &Body) -> Option<(f32, f32)> {
        let s = self.servant_of(r, u)?;
        let d = &r.doom.servants[s.who];
        let high = |t: f32| {
            let u = s.leapt(d, t);
            harvest::HIGH * s.h.k * 4. * u * (1. - u)
        };
        (s.act == Task::Feat && s.who == HEADSMAN).then(|| (high(s.t), high(s.was)))
    }
    pub(super) fn attendants(&self, r: &Rules, out: &mut Vec<Attendant>) {
        out.clear();
        if self.doom.serial == 0 {
            return;
        }
        for u in self.units.iter().filter(|u| self.visible(u.pos)) {
            let Some((who, _)) = r.doom.servitor(u.k) else { continue };
            let s = self.servant_by_id(u.id);
            let (act, t) = s.map_or((Task::Rest, 0.), |s| (s.act, s.t));
            let fell = if u.alive() { -1. } else { u.age as f32 * DT };
            out.push(Attendant { who, act, t, p: u.pos, prev: u.prev, fell })
        }
    }
}
impl Doom {
    /// Those in the middle of a blow or a feat.
    pub fn busy(&self) -> impl Iterator<Item = u32> {
        self.servants.iter().filter(|s| matches!(s.act, Task::Strike | Task::Feat)).map(|s| s.id)
    }
    /// Whether the next round of this one begins with the coming step, in the laboratory.
    pub fn rested(&self, id: u32) -> bool {
        self.servants.iter().any(|s| s.id == id && s.act == Task::Rest && s.skill > 0. && s.skill <= DT)
    }
}
impl Sim {
    /// He or it is gone without anybody's credit.
    fn sink(&mut self, id: u32) {
        if let Some(i) = self.place_of(id).filter(|&i| self.s.units[i].alive()) {
            let u = &mut self.s.units[i];
            u.hp = 0.;
            u.credit = None
        }
    }
    /// All she called before goes as she calls again.
    pub(super) fn dismiss(&mut self, by: u32) {
        let d = &self.s.doom;
        let hers = d.servants.iter().filter(|s| s.by == by).map(|s| s.id);
        let ids: Vec<u32> = hers.chain(d.coffins.iter().filter(|c| c.by == by).map(|c| c.id)).collect();
        for id in ids {
            self.sink(id)
        }
    }
    /// The lid falls: he who lies in it steps out.
    pub(super) fn step_out(&mut self, r: &Rules, c: &Coffin) {
        if self.s.units.len() >= MAX_BODIES {
            return;
        }
        let p = if self.field.free(c.p) { c.p } else { self.field.opening(c.p).unwrap_or(c.p) };
        self.s.spawn(r, c.h.seat, r.doom.servants[c.who].unit, p, false);
        let u = self.s.units.last_mut().unwrap();
        (u.yaw, u.hide, u.cool) = (c.yaw, 1., self.s.step + 3);
        let id = u.id;
        self.enlist(id, c.who, c.by, c.h, c.at + ticks(summon::LASTS), Task::Emerge)
    }
    fn enlist(&mut self, id: u32, who: usize, by: u32, h: Hand, until: u32, act: Task) {
        // The skills of the three do not all come at once.
        // On show it answers at once.
        let skill = if self.staged() && by == id { 0. } else { 0.3 + 0.5 * [2., 0., 1.][who] };
        let at = P(0., 0.);
        let h = Hand { id, ..h };
        let own = Servant { id, who, by, h, until, act, t: 0., was: 0., rest: 0., skill, mark: 0, aim: at, left: at };
        self.s.doom.serial += 1;
        self.s.doom.servants.push(own)
    }
    pub(super) fn attend(&mut self, r: &Rules) {
        if self.staged() {
            self.exhibit_servants(r)
        }
        if self.s.doom.servants.is_empty() {
            return;
        }
        let mut all = std::mem::take(&mut self.s.doom.servants);
        all.retain_mut(|s| {
            let stays = self.serve(r, s);
            if !stays {
                self.sink(s.id);
                self.call_off(s.id)
            }
            stays
        });
        self.s.doom.servants = all
    }
    /// One that stands in the laboratory by himself is his own master.
    fn exhibit_servants(&mut self, r: &Rules) {
        let alone = |u: &&Body| u.alive() && self.s.servant_by_id(u.id).is_none();
        let new: Vec<_> =
            self.s.units.iter().filter(alone).filter_map(|u| Some((*u, r.doom.servitor(u.k)?.0))).collect();
        for (u, who) in new {
            let h = Hand { id: u.id, seat: u.seat, form: war::VIGIL, might: 1., k: r.war.forms[war::VIGIL].scale };
            self.enlist(u.id, who, u.id, h, u32::MAX, Task::Rest)
        }
    }
}
