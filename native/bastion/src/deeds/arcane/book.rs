//! The arcane court as data: tools/arcane.mjs writes each fighter's clips from the web game's own tables. The master's
//! moves in numbers stand here beside the beats they hang on: metres, seconds, and damage in her ordinary blows.
use crate::kinds::{
    Building, UnitKind,
    roster::{Plays, Roster},
};
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;

#[derive(Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Deserialize, Serialize, Debug)]
pub enum Verse {
    Attack,
    Skill,
    Lay,
    Summon,
    Winter,
    Thunder,
    Pull,
    Flash,
    Wall,
    Wind,
    Ground,
    Prison,
    Law,
    Charge,
    Lock,
    Pierce,
    Mirror,
    Call,
    Ultimate,
    Change,
    Arise,
}
impl Verse {
    /// Becoming another: no wound reaches her.
    pub fn turning(self) -> bool {
        matches!(self, Verse::Change | Verse::Arise)
    }
}
#[derive(Clone, Copy, PartialEq, Eq, Deserialize, Debug)]
pub enum Id {
    Witch,
    Goddess,
    Empress,
    Pyre,
    Frost,
    Archon,
    Thunder,
    Weaver,
    Flame,
    Storm,
    Rime,
    Archer,
    Rune,
    Dawn,
}
#[derive(Clone, Deserialize)]
pub struct Clip {
    pub act: Verse,
    pub seconds: f32,
    pub hits: Vec<f32>,
    /// Head of the weapon at each beat: ahead, up, right.
    pub at: Vec<[f32; 3]>,
    pub base: f32,
    pub frames: f32,
    pub sound: Vec<(f32, usize)>,
}
/// How far off the mark may be, and seconds before it comes again. A `great` one is stopped by nothing but death.
#[derive(Clone, Copy, Deserialize)]
pub struct Way {
    pub act: Verse,
    pub cast: f32,
    pub wait: f32,
    pub great: bool,
}
#[derive(Clone, Deserialize)]
pub struct Kin {
    pub unit: UnitKind,
    /// The same fighter in the player's pay.
    pub hire: Option<UnitKind>,
    pub id: Id,
    pub body: f32,
    pub high: f32,
    pub tall: f32,
    pub rest: f32,
    /// The first is the ordinary blow, the last the greatest.
    pub moves: Vec<Way>,
    pub clips: Vec<Clip>,
}
impl Plays for Kin {
    fn kinds(&self) -> impl Iterator<Item = UnitKind> {
        std::iter::once(self.unit).chain(self.hire)
    }
}
impl Kin {
    pub fn clip(&self, act: Verse) -> &Clip {
        self.clips.iter().find(|c| c.act == act).unwrap_or(&self.clips[0])
    }
    pub fn great(&self, act: Verse) -> bool {
        self.moves.iter().any(|m| m.act == act && m.great)
    }
    pub fn beat(&self, act: Verse, k: usize) -> f32 {
        self.clip(act).hits[k]
    }
    pub fn lord(&self) -> bool {
        matches!(self.id, Id::Witch | Id::Goddess | Id::Empress)
    }
}
#[derive(Clone, Deserialize)]
pub struct Court {
    pub kin: Roster<Kin>,
    pub sounds: Vec<String>,
    pub heard: BTreeMap<super::Sign, usize>,
    pub towers: Vec<super::Plan>,
}
impl Court {
    /// The first form of the soldier `k`, which is the one that was hired.
    pub fn first(&self, k: UnitKind) -> Option<UnitKind> {
        let m = self.mage(k).filter(|m| matches!(m.id, Id::Goddess | Id::Empress))?;
        Some(self.of(Id::Witch).like(m, k))
    }
    pub fn mage(&self, k: UnitKind) -> Option<&Kin> {
        self.kin.of(k)
    }
    pub fn tower(&self, k: Building) -> Option<&super::Plan> {
        self.towers.iter().find(|t| t.site == k)
    }
    pub fn plan(&self, id: super::Tower) -> &super::Plan {
        self.towers.iter().find(|t| t.id == id).expect("the court has all its towers")
    }
    pub fn of(&self, id: Id) -> &Kin {
        self.kin.iter().find(|m| m.id == id).expect("the court is whole")
    }
}
impl Kin {
    /// This form for the soldier `k`, who is `now`: in the player's pay if he already is.
    pub fn like(&self, now: &Kin, k: UnitKind) -> UnitKind {
        if now.hire == Some(k) { self.hire.unwrap_or(self.unit) } else { self.unit }
    }
}
