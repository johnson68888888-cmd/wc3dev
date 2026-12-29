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

/// She changes form at these shares of her whole life, once each.
pub const TURNS: [f32; 2] = [0.65, 0.3];
/// Lights of the passive that make it repeat the last pairing.
pub const LIGHTS: u32 = 6;
pub const FROST_LASTS: f32 = 9.;
/// The pictures on the cards.
pub const SWORD: usize = 0;
pub const FLAME: usize = 1;
pub const BOLT: usize = 2;
pub mod deal {
    pub const FLIP: f32 = 0.34;
    pub const SHORT: f32 = 2.;
    pub const SWORD: f32 = 7.;
    pub const WAVE: f32 = 12.;
    pub const HALF: f32 = 2.4;
    pub const LEAP: f32 = 7.;
}
pub mod trap {
    pub const ARM: f32 = 0.45;
    pub const LASTS: f32 = 6.;
    pub const NEAR: f32 = 2.2;
    pub const GRAB: f32 = 7.5;
    pub const CHAINS: usize = 6;
    pub const BLOW: f32 = 0.78;
    pub const R: f32 = 4.4;
    pub const DMG: f32 = 2.;
    pub const PRESS: f32 = 3.4;
}
pub mod seal {
    pub const AHEAD: f32 = 3.4;
    pub const R: f32 = 4.6;
    pub const BURSTS: f32 = 0.95;
    pub const NEAREST: f32 = 4.5;
    pub const FARTHEST: f32 = 13.;
    pub const LAND: f32 = 4.8;
    pub const RIP: f32 = 7.;
    /// The beast's leap: when it lands and tears, and how long it is seen.
    pub const POUNCE: [f32; 3] = [0.6, 1., 1.35];
    pub const POUNCE_LASTS: f32 = 2.6;
}
pub mod five {
    pub const REIGN: [f32; 3] = [0.5, 0.85, 1.4];
    pub const REIGN_LASTS: f32 = 2.4;
    pub const CARD: f32 = 1.2;
    pub const BEAST: f32 = 1.9 - REIGN[0];
    pub const TALL: f32 = 11.;
    pub const BEFORE: f32 = 6.;
    pub const ROAR: f32 = 16.;
    pub const SWEEP: f32 = 12.;
    pub const CAUGHT: f32 = 3.62;
}
pub mod page {
    pub const WIDE: f32 = 13.;
    pub const LONG: f32 = 15.;
    pub const STANDS: f32 = 3.4;
    pub const VOLLEYS: [f32; 3] = [0.3, 0.55, 0.8];
    /// Seconds the leaf is in the air: winter's, thunder's.
    pub const LEAF: [f32; 2] = [0.48, 0.44];
}
/// Peaks on the page of thunder: ahead and right of its middle, and how tall.
pub const PEAKS: [[f32; 3]; 7] = [
    [0.6, 0.4, 6.4],
    [3.8, -3.4, 4.6],
    [4.4, 3.2, 5.],
    [-3.4, -4.2, 4.],
    [-3.9, 3.9, 4.4],
    [-1.2, -1.6, 3.2],
    [1.6, 4.9, 3.],
];
pub mod grimoire {
    pub const WIDE: f32 = 11.;
    pub const LONG: f32 = 17.;
    pub const OPENS: f32 = 0.7;
    pub const STANDS: f32 = 1.25;
    pub const SHUTS: f32 = 2.24;
    pub const SHUT: f32 = 2.6;
}
pub mod stroke {
    pub const FAR: f32 = 16.;
    pub const INK: f32 = 4.2;
    pub const LASTS: f32 = 0.3;
}
/// Who she was, beside her always: where they float.
pub mod trine {
    pub const BACK: f32 = 2.4;
    pub const SIDE: f32 = 4.8;
    pub const UP: f32 = 1.4;
}
pub mod disc {
    pub const FAR: f32 = 20.;
    pub const HALF: f32 = 2.6;
    pub const REAP: f32 = 4.2;
    pub const TURN: f32 = 0.32;
    pub const AGAIN: f32 = 0.46;
    pub const HOME: f32 = 0.72;
}
pub mod well {
    pub const R: f32 = 13.;
    pub const CARDS: usize = 6;
    pub const BLAST: f32 = 9.;
}
pub mod moment {
    pub const R: f32 = 12.;
    pub const PAST: f32 = 13.5;
    pub const CUTS: usize = 13;
    pub const CARDS: usize = 6;
    pub const EVERY: f32 = 0.046;
    pub const GONE: f32 = 0.36;
    pub const BACK: f32 = 1.02;
    pub const SNAP: f32 = 1.5 - GONE;
}
pub mod sun {
    pub const R: f32 = 16.;
    pub const LANE: f32 = 8.;
    pub const HALF: f32 = 1.7;
    pub const DMG: f32 = 9.;
    pub const FED: f32 = 1.35;
    pub const LIFT: f32 = 0.8;
    pub const SNAP: f32 = 1.98;
    pub const DROPS: f32 = 2.24;
    pub const PALM: f32 = 6.;
    pub const LAND: f32 = 2.5;
    /// How far round where one of the cards left standing strikes.
    pub const SHOT: f32 = 3.2;
}
/// The cards the black sun leaves standing, clear of the lanes: degrees round its middle, the picture on it, when it
/// lets go after the fall, and how many blows it is worth.
const WRECK: [(f32, usize, f32, f32); 9] = [
    (72., SWORD, 1., 1.6),
    (252., SWORD, 1., 1.6),
    (108., FLAME, 1.17, 1.6),
    (288., FLAME, 1.17, 1.6),
    (90., BOLT, 1.34, 1.6),
    (270., BOLT, 1.34, 1.6),
    (13., FLAME, 1.5, 1.6),
    (193., FLAME, 1.5, 1.6),
    (167., SWORD, 1.82, 3.2),
];
#[derive(Clone, Copy)]
pub struct Wreck {
    pub ahead: f32,
    pub right: f32,
    pub art: usize,
    pub at: f32,
    pub dmg: f32,
}
pub fn wreck() -> [Wreck; 9] {
    WRECK.map(|(degrees, art, at, dmg)| {
        let (s, c) = crate::math::sin_cos(crate::math::radians(degrees));
        let far = sun::R * if s.abs() > 0.5 { 0.81 } else { 0.69 };
        Wreck { ahead: c * far, right: s * far, art, at, dmg }
    })
}
pub mod echo {
    pub const EVERY: u32 = 3;
    pub const CLONES: f32 = 12.;
    pub const SHARE: f32 = 0.4;
    pub const CALLED: f32 = 15.;
    pub const MOST: usize = 4;
    pub const RECALL: f32 = 26.;
    pub const HEAL: f32 = 0.25;
    pub const SHIELD: f32 = 0.3;
}
/// The two walls of the folding wings: where they start to each side, and how long they are.
pub const WINGS: [f32; 2] = [6.5, 13.];
/// The panes of the court of heaven: ahead of him, to his right, how far each is turned.
pub fn panes() -> [[f32; 3]; 5] {
    [-2., -1., 0., 1., 2.].map(|k: f32| [3. - k.abs() * 0.55, k * 2.3, -k * 0.17])
}
impl Kin {
    /// This form for the soldier `k`, who is `now`: in the player's pay if he already is.
    pub fn like(&self, now: &Kin, k: UnitKind) -> UnitKind {
        if now.hire == Some(k) { self.hire.unwrap_or(self.unit) } else { self.unit }
    }
}
