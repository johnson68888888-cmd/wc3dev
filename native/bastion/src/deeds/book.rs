//! The moves of the sunken court as data. tools/deeds.mjs writes the row from the web game's own tables.
use crate::kinds::{
    UnitKind,
    roster::{Plays, Roster},
};
use serde::{Deserialize, Serialize};
macro_rules! numbers {
    ($($name:ident { $($f:ident)* })*) => {
        $(#[derive(Clone, Default, Deserialize)]
        pub struct $name { $(pub $f: f32,)* })*
    };
}
numbers! {
    Crown { full lasts r dmg pull }
    Shot { speed r splash part }
    Eddy { r pull time dmg shut stun core slow }
    Walls { length half from dmg push stun }
    Veil { hp lasts r push dmg }
    Depths { ahead from to half pull gulp slap slap_at slap_r stun push }
    Hammer { cone side push }
    Slam { ahead core dmg fan length speed wave push stun }
    Spear { speed r }
    Pierce { speed r dmg length fade push }
    Shear { dash reach dmg sunder lasts }
    Arc { leap jumps hop fade }
    Mines { count spread fly fuse r dmg link hop after wake stun }
}
#[derive(Clone, Default, Deserialize)]
pub struct Mend {
    pub heal: Vec<f32>,
    pub leap: f32,
    pub hop: f32,
}
#[derive(Clone, Default, Deserialize)]
pub struct Whale {
    pub nose: f32,
    pub seconds: f32,
    pub bite: f32,
    pub slap: f32,
    pub lunge: f32,
    /// How far along the lane, how high and how steep it is, every twentieth of a second.
    pub path: Vec<[f32; 3]>,
}
impl Whale {
    pub fn at(&self, w: f32) -> [f32; 3] {
        let f = (w * 20.).clamp(0., (self.path.len() - 1) as f32);
        let (a, b) = (self.path[f as usize], self.path[(f as usize + 1).min(self.path.len() - 1)]);
        std::array::from_fn(|i| a[i] + (b[i] - a[i]) * crate::math::fract(f))
    }
}
#[derive(Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Deserialize, Serialize, Debug)]
#[serde(rename_all = "lowercase")]
pub enum Move {
    Blow,
    Left,
    Eddy,
    Walls,
    Veil,
    Depths,
    Slam,
    Mend,
    Pierce,
    Shear,
    Mines,
}
#[derive(Clone, Deserialize)]
pub struct Deed {
    pub key: Move,
    pub cd: f32,
    pub range: f32,
    pub crowd: f32,
    /// Second of the clip from which the aim is fixed.
    pub lock: f32,
    pub seconds: f32,
    pub hits: Vec<f32>,
    /// The weapon's head at each beat: ahead, up, right.
    pub tip: Vec<[f32; 3]>,
    pub base: f32,
    pub frames: f32,
    /// Seconds of the clip at which one of the house's sounds starts.
    pub sound: Vec<(f32, usize)>,
}
#[derive(Clone, Deserialize)]
pub struct Fighter {
    pub unit: UnitKind,
    /// The same fighter in the player's pay.
    pub hire: Option<UnitKind>,
    /// Ranged ones give ground to anybody nearer than this.
    pub keep: f32,
    pub blow: Deed,
    pub skills: Vec<Deed>,
}
impl Plays for Fighter {
    fn kinds(&self) -> impl Iterator<Item = UnitKind> {
        std::iter::once(self.unit).chain(self.hire)
    }
}
impl Fighter {
    pub fn deed(&self, key: Move) -> &Deed {
        self.skills.iter().find(|d| d.key == key).unwrap_or(&self.blow)
    }
    pub fn reach(&self) -> f32 {
        self.skills.iter().fold(self.blow.range, |a, d| a.max(d.range))
    }
}
#[derive(Clone, Deserialize)]
pub struct Tide {
    pub crown: Crown,
    pub lance: Shot,
    pub eddy: Eddy,
    pub walls: Walls,
    pub veil: Veil,
    pub depths: Depths,
    pub hammer: Hammer,
    pub slam: Slam,
    pub pearl: Shot,
    pub mend: Mend,
    pub spear: Spear,
    pub pierce: Pierce,
    pub shear: Shear,
    pub arc: Arc,
    pub mines: Mines,
    pub whale: Whale,
    pub fighters: Roster<Fighter>,
    pub sounds: Vec<String>,
}
impl Tide {
    pub fn fighter(&self, k: UnitKind) -> Option<&Fighter> {
        self.fighters.of(k)
    }
    /// The beat of a move of the court, for whoever plays it.
    pub fn beat(&self, key: Move, i: usize) -> f32 {
        self.fighters.iter().flat_map(|f| &f.skills).find(|d| d.key == key).map_or(0., |d| d.hits[i])
    }
    /// How far each of the two walls still stands from the middle.
    pub fn gap(&self, t: f32) -> f32 {
        let u = ((t - self.walls.from) / (self.beat(Move::Walls, 0) - self.walls.from)).clamp(0., 1.);
        self.walls.half * (1. - u * u)
    }
}
