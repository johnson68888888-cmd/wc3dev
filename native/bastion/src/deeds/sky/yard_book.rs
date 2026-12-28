//! The sixteen machine buildings as data: six power plants and ten towers. tools/sky-yard.mjs writes the row.
use crate::kinds::{Building, UnitKind};
use serde::{Deserialize, Serialize};

#[derive(Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Deserialize, Serialize, Debug)]
pub enum Mech {
    P01,
    P02,
    P03,
    P04,
    P05,
    P06,
    T01,
    T02,
    T03,
    T04,
    T05,
    T06,
    T07,
    T08,
    T09,
    T10,
}
pub use Mech::*;
impl Mech {
    pub fn gun(self) -> bool {
        self >= T01
    }
    /// They loose upward and need no clear line.
    pub fn lofted(self) -> bool {
        matches!(self, T04 | T05 | T07 | T08 | T09)
    }
    /// Its place in the line for current: shields are spared longest, plants stand last.
    pub(super) fn place(self) -> u8 {
        match self {
            P06 => 0,
            P05 => 2,
            P03 => 3,
            P04 => 4,
            P01 | P02 => 5,
            _ => 1,
        }
    }
}
/// What must be held to raise it.
#[derive(Clone, Copy, PartialEq, Eq, Deserialize, Debug)]
#[serde(rename_all = "lowercase")]
pub enum Tier {
    Basic,
    High,
    Dragon,
}
/// A cut part: whose it moves with (-1: nobody's) and where its hinge sits there, nose along +x.
#[derive(Clone, Deserialize)]
pub struct Part {
    pub name: String,
    pub up: i32,
    pub at: [f32; 3],
}
/// Points are ahead, up and to the right of its foot.
#[derive(Clone, Deserialize)]
pub struct Work {
    pub site: Building,
    pub id: Mech,
    /// What it gives, or below 0 what it draws.
    pub power: i32,
    pub tier: Tier,
    /// One firing cycle and the seconds in it at which something leaves the barrel.
    pub cycle: f32,
    pub fire: Vec<f32>,
    pub turn: f32,
    pub speed: f32,
    pub hinge: [f32; 3],
    pub mouths: Vec<[f32; 3]>,
    pub parts: Vec<Part>,
    pub sound: Vec<(f32, usize)>,
}
macro_rules! numbers {
    ($($name:ident { $($f:ident)* })*) => {
        $(#[derive(Clone, Default, Deserialize)]
        pub struct $name { $(pub $f: f32,)* })*
    };
}
numbers! {
    Mender { r heal hurt }
    Overload { r rush lasts wait }
    Shock { r line wide tick dmg pace slowed }
    Shelter { r bears calm mend down close }
    Gatling { rate spread }
    Leaps { hop leaps keep }
    Salvo { rockets gap wide }
    Climb { lift over dive high }
    Wrath { lasts tick reach ember }
}
#[derive(Clone, Deserialize)]
pub struct Yard {
    /// Current the shrine gives while it is held, and seconds a machine that was cut off stays off at least.
    pub shrine: i32,
    pub cut: f32,
    /// Metres of the field to one of the model.
    pub size: f32,
    pub mender: Mender,
    pub overload: Overload,
    pub shock: Shock,
    pub ward: Shelter,
    pub storm: Gatling,
    pub chain: Leaps,
    pub salvo: Salvo,
    pub siege: Climb,
    pub doom: Wrath,
    pub works: Vec<Work>,
    /// Machines on legs and wings that a repair station looks after.
    pub mends: Vec<UnitKind>,
}
impl Yard {
    pub fn work(&self, k: Building) -> Option<&Work> {
        self.works.iter().find(|w| w.site == k)
    }
    pub fn plan(&self, id: Mech) -> &Work {
        self.works.iter().find(|w| w.id == id).unwrap()
    }
}
