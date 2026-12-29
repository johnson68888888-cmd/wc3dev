//! The horde camp: troops and elites with a plain blow and skills that dive, burrow, sew, drag and wail. This file runs
//! one of them. blows.rs says whom a contact strikes and what it leaves behind, show/horde how it looks.
mod stage;
pub use stage::*;
mod afflictions;
mod leaders;
pub use leaders::*;
mod raid;
pub use afflictions::*;
mod marks;
pub use marks::{After, Left, Mark};
mod monsters;
pub use monsters::Crowd;
mod blows;
mod book;
mod crowd;
#[cfg(test)]
mod crowd_tests;
#[cfg(test)]
mod father_tests;
#[cfg(test)]
mod helper_tests;
mod king;
#[cfg(test)]
mod king_tests;
mod lords;
#[cfg(test)]
mod lords_tests;
#[cfg(test)]
mod tests;
use super::*;
use crate::events::Event;

pub use book::*;
pub use crowd::{Rabble, Scar, Trace};
pub use king::Wound;

/// An attacker is not carried nearer than its reach less this.
const SLACK: f32 = 0.15;
/// Radius of an ordinary body. What a greater one has beyond it adds to every reach.
pub(crate) const PLAIN: f32 = 0.34;
/// Breath between two rounds in the laboratory.
const PAUSE: f32 = 1.;

#[derive(Clone, Deserialize, Serialize)]
pub struct Raider {
    pub id: u32,
    /// Index of the move it is in.
    pub act: Option<usize>,
    /// Seconds into the move, and a step ago: a contact falls due between the two.
    pub t: f32,
    was: f32,
    ready: Vec<u32>,
    /// How far ahead the blow lands.
    pub reach: f32,
    /// The ground a rush crosses.
    pub leap: P,
    struck: BTreeSet<(u32, u32)>,
    /// Moves that hit, and what they laid on each victim.
    #[serde(default)]
    count: u32,
    #[serde(default)]
    stacks: BTreeMap<u32, lords::Stack>,
    #[serde(default, skip_serializing_if = "king::Rage::calm")]
    pub rage: king::Rage,
    /// Who stood where when the father stopped his clock, and how whole he was himself.
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    past: Vec<(u32, P)>,
    #[serde(default, skip_serializing_if = "nil")]
    whole: f32,
}
/// The last cry of a siren: where, and when.
#[derive(Clone, Copy, Deserialize, Serialize)]
pub struct Cried {
    pub p: P,
    pub at: u32,
}
/// A lament of the father or a blow of the king that came down: which, where, how he stood to it, and when.
#[derive(Clone, Copy, Deserialize, Serialize)]
pub struct Verse {
    pub n: usize,
    pub p: P,
    pub yaw: f32,
    pub reach: f32,
    pub at: u32,
    /// The king's: `n` is one of `king::Scar`.
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    pub king: bool,
}
#[derive(Clone, Default, Deserialize, Serialize)]
pub struct Band {
    pub raiders: Vec<Raider>,
    pub after: Vec<After>,
    pub cries: Vec<Cried>,
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub verses: Vec<Verse>,
    marks: BTreeMap<u32, Mark>,
    #[serde(default)]
    pub rabble: Rabble,
}
impl Band {
    /// Metres that whoever `id` is about to send back has walked by now, for the test map.
    pub fn astray(&self, id: u32) -> Option<f32> {
        let m = self.raiders.iter().find(|m| m.id == id && !m.past.is_empty())?;
        Some(1.7 * (m.t - 0.5).clamp(0., 1.6))
    }
    pub fn fresh(&self) -> bool {
        self.raiders.is_empty()
            && self.after.is_empty()
            && self.cries.is_empty()
            && self.verses.is_empty()
            && self.marks.is_empty()
            && self.rabble.fresh()
    }
    pub fn mark(&self, id: u32) -> Option<&Mark> {
        self.marks.get(&id)
    }
    /// Whether it is a witch, who calls the dead.
    pub fn summons(&self, id: u32) -> bool {
        self.rabble.summons(id)
    }
    /// Whether the next round of this one begins with the coming step.
    pub fn rested(&self, id: u32, t: u32) -> bool {
        self.raiders.iter().any(|m| m.id == id && m.act.is_none() && m.ready.iter().max() == Some(&(t + 1)))
    }
    pub fn hushed(&self, id: u32, t: u32) -> bool {
        self.mark(id).is_some_and(|m| m.hush > t)
    }
    /// Armour broken off this body.
    pub fn broken(&self, id: u32, t: u32) -> f32 {
        self.mark(id).filter(|m| m.sunder > t).map_or(0., |m| m.broken)
    }
}
/// Somebody a leader has before him: where, how high off the ground, and whether threads hold him.
#[derive(Clone, Copy)]
pub struct Prey {
    pub p: P,
    pub lift: f32,
    pub hung: bool,
}
/// Seconds a victim is drawn up into the net.
const HOIST: f32 = 0.92;
fn nil(v: &f32) -> bool {
    *v == 0.
}
impl Raider {
    fn new(id: u32) -> Self {
        Self {
            id,
            act: None,
            t: 0.,
            was: 0.,
            ready: vec![],
            reach: 0.,
            leap: P(0., 0.),
            struck: BTreeSet::new(),
            count: 0,
            stacks: BTreeMap::new(),
            rage: king::Rage::default(),
            past: vec![],
            whole: 0.,
        }
    }
}
impl Sim {
    pub(super) fn assemble_band(&mut self, r: &Rules) {
        for u in self.s.units.iter().filter(|u| u.alive() && r.legion.kin(u.k).is_some()) {
            if place(&self.s.band.raiders, u.id, |m| m.id).is_none() {
                self.s.band.raiders.push(Raider::new(u.id))
            }
        }
    }
    pub(super) fn step_band(&mut self, r: &Rules) {
        self.step_rabble(r);
        if self.s.band.fresh() {
            return;
        }
        let mut crew = std::mem::take(&mut self.s.band.raiders);
        crew.retain_mut(|m| {
            // The dead are no longer among the near ones.
            let i = self.near.index_of(&m.id).copied().or_else(|| self.s.units.iter().position(|u| u.id == m.id));
            let Some(i) = i else { return false };
            let u = self.s.units[i];
            let kin = r.legion.kin(u.k);
            if !u.alive() {
                if kin.is_some_and(|k| k.id == "E06") {
                    self.last_cry(r, &u)
                }
                return false;
            }
            if let Some(creed) = kin.and_then(|k| k.creed.as_ref()) {
                self.fester(r, creed, m, self.s.who(&u))
            }
            self.raid(r, m, i);
            true
        });
        self.s.band.raiders = crew;
        self.fall_due(r);
        self.tend_marks(r)
    }
    /// What a howl, the scent of blood and torn sinews make of its pace.
    pub fn driven(&self, r: &Rules, u: &Body) -> f32 {
        let band = &self.s.band;
        if u.k == UnitKind::KING {
            return self.s.fury(r, u);
        }
        if band.marks.is_empty() {
            return 1.;
        }
        let t = self.s.step;
        let (own, l) = (band.mark(u.id), &r.legion);
        let slow = if own.is_some_and(|m| m.bind > t) { l.ail.bind } else { 1. };
        let howled = if own.is_some_and(|m| m.howled > t) { l.passive.howl.pace } else { 1. };
        let hunts = band.mark(u.victim).is_some_and(|m| m.bleed > t) && l.kin(u.k).is_some_and(|k| k.id == "E04");
        slow * if hunts { howled.max(l.passive.scent) } else { howled }
    }
}
