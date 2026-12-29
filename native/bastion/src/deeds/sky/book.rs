//! The machines of the sky forge as data. tools/sky.mjs writes the row from the web game's own tables.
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
    Dose { share most }
    Verdict { drawn falls blade from long bursts shuts }
    Invert { lift down r turns }
    End { night still press cast land burst r sun arm rolls }
    Cannon { at lasts long }
    Starfall { leave strike }
}
#[derive(Clone, Deserialize)]
pub struct Mend {
    pub weld: Dose,
    pub dome: Dose,
}
#[derive(Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Deserialize, Serialize, Debug)]
pub enum Feat {
    Attack,
    AttackL,
    Skill,
    Shot,
    Breath,
    Clap,
    Cannon,
    Wake,
    Ascend,
    Sleep,
    Dive,
    Verdict,
    Invert,
    End,
    Born,
}
impl Feat {
    /// Neither wounds nor stuns reach the emperor while he sleeps, wakes or changes.
    pub fn sealed(self) -> bool {
        matches!(self, Feat::Sleep | Feat::Wake | Feat::Ascend | Feat::Born)
    }
    pub fn common(self) -> bool {
        matches!(self, Feat::Attack | Feat::AttackL | Feat::Shot) || self == Feat::Sleep
    }
}
/// A stretch of a clip in which the machine itself travels: from, to, and metres, or up to its mark.
#[derive(Clone, Deserialize)]
pub struct Dash {
    pub from: f32,
    pub to: f32,
    pub way: Option<f32>,
}
#[derive(Clone, Deserialize)]
pub struct Clip {
    pub act: Feat,
    pub seconds: f32,
    pub hits: Vec<f32>,
    /// Fist or muzzle at each beat: ahead, up, right.
    pub at: Vec<[f32; 3]>,
    pub dash: Vec<Dash>,
    pub base: f32,
    pub frames: f32,
    pub sound: Vec<(f32, usize)>,
}
#[derive(Clone, Copy, PartialEq, Eq, Debug, Deserialize)]
pub enum Role {
    Guard,
    Falcon,
    Wolf,
    Healer,
    Scorpion,
    Arbiter,
    Titan,
    Drake,
    Emperor,
    Ascended,
}
#[derive(Clone, Deserialize)]
pub struct Machine {
    pub unit: UnitKind,
    /// The same machine in the player's pay.
    pub hire: Option<UnitKind>,
    pub role: Role,
    pub body: f32,
    pub high: f32,
    pub reach: f32,
    pub rest: f32,
    pub wait: f32,
    pub cast: f32,
    /// It strikes left and right in turn.
    pub hands: bool,
    pub clips: Vec<Clip>,
    /// The great moves in the order he uses them, and how near his mark must be.
    pub great: Vec<(Feat, f32)>,
}
impl Plays for Machine {
    fn kinds(&self) -> impl Iterator<Item = UnitKind> {
        std::iter::once(self.unit).chain(self.hire)
    }
}
impl Machine {
    pub fn clip(&self, act: Feat) -> &Clip {
        self.clips.iter().find(|c| c.act == act).unwrap_or(&self.clips[0])
    }
    pub fn has(&self, act: Feat) -> bool {
        self.clips.iter().any(|c| c.act == act)
    }
    /// A second blow for marks further off, and from where to where.
    pub fn far(&self) -> Option<(Feat, f32, f32)> {
        match self.role {
            Role::Scorpion => Some((Feat::Shot, 5., 20.)),
            Role::Drake => Some((Feat::Breath, 4., 12.)),
            _ => None,
        }
    }
    /// The moves the laboratory shows one by one.
    pub fn slots(&self) -> Vec<Feat> {
        if self.great.is_empty() { vec![Feat::Skill] } else { self.great.iter().map(|g| g.0).collect() }
    }
}
#[derive(Clone, Deserialize)]
pub struct Forge {
    pub mend: Mend,
    pub crown: f32,
    /// Share of his life at which the first form gives way, and the second of its last clip at which the next begins.
    pub turns: f32,
    pub swap: f32,
    pub verdict: Verdict,
    pub invert: Invert,
    pub end: End,
    pub cannon: Cannon,
    pub starfall: Starfall,
    pub machines: Roster<Machine>,
    pub yard: super::Yard,
    pub sounds: Vec<String>,
    /// What is heard when something happens: by its size, from the greatest down.
    pub heard: std::collections::BTreeMap<super::Omen, Vec<(f32, Option<usize>)>>,
}
impl Forge {
    /// The first form of the soldier `k`, which is the one that was hired.
    pub fn first(&self, k: UnitKind) -> Option<UnitKind> {
        let m = self.machine(k).filter(|m| m.role == Role::Ascended)?;
        Some(self.form(Role::Emperor)?.like(m, k))
    }
    pub fn machine(&self, k: UnitKind) -> Option<&Machine> {
        self.machines.of(k)
    }
    pub fn form(&self, role: Role) -> Option<&Machine> {
        self.machines.iter().find(|m| m.role == role)
    }
}
impl Machine {
    /// This form for the soldier `k`, who is `now`: in the player's pay if he already is.
    pub fn like(&self, now: &Machine, k: UnitKind) -> UnitKind {
        if now.hire == Some(k) { self.hire.unwrap_or(self.unit) } else { self.unit }
    }
}
