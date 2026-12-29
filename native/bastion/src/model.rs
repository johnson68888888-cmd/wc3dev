//! Authoritative, serializable campaign state. Asset handles and spatial caches never enter saves.
#[path = "world/point.rs"]
mod point;
pub use point::P;
#[path = "world/units.rs"]
mod units;
pub use crate::events::{Act, Event, Events};
use crate::math;
pub use crate::rules::{Rules, Spec};
pub use crate::seats::SeatId;
use serde::{Deserialize, Serialize};

pub const HZ: u32 = 20;
pub const DT: f32 = 1. / HZ as f32;
// Stable indices for spatial bins and saved fire cells. Actual play boundaries come from State::width.
pub const SIDE: usize = 512;
pub const EDGE: f32 = SIDE as f32 / 2.;
pub use crate::kinds::{Building, DamageKind, Projectile, UnitKind};
pub const HERO: UnitKind = UnitKind::SCOUT;
pub const GHOUL: UnitKind = UnitKind::GHOUL;
#[inline]
pub fn is_hero(k: UnitKind) -> bool {
    let [a, b, c, d] = UnitKind::HEROES;
    k == a || k == b || k == c || k == d
}
pub const SPITTER: UnitKind = UnitKind::SPITTER;
pub const ELITE: UnitKind = UnitKind::ELITE;
pub const CHAMPION: UnitKind = UnitKind::CHAMPION;
pub const KING: UnitKind = UnitKind::KING;
pub const CC: Building = Building::CC;
pub const MILL: Building = Building::MILL;
pub const WAREHOUSE: Building = Building::WAREHOUSE;
pub const MAX_BODIES: usize = 48000;
pub fn ticks(t: f32) -> u32 {
    math::round(t * HZ as f32) as u32
}

#[derive(Clone, Copy, Default, Serialize, Deserialize)]
pub struct Body {
    #[serde(skip)]
    pub(crate) strains: crate::waves::colony::mutations::Traits,
    #[serde(default)]
    pub condition: crate::wild::Condition,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub totem: Option<f32>,
    #[serde(default)]
    pub portal: u16,
    #[serde(default)]
    pub camp: u16,
    #[serde(default)]
    pub power: f32,
    #[serde(default)]
    pub frost_mark: u32,
    #[serde(default, serialize_with = "crate::digest::visual")]
    pub lift: crate::war::Lift,
    #[serde(default)]
    pub weak: u32,
    #[serde(default)]
    pub hide: f32,
    #[serde(default)]
    pub used: f32,
    #[serde(default)]
    pub limit_at: u32,
    pub id: u32,
    pub k: UnitKind,
    pub pos: P,
    pub prev: P,
    pub yaw: f32,
    #[serde(serialize_with = "crate::digest::visual")]
    pub scale: f32,
    pub hp: f32,
    pub max: f32,
    pub cool: u32,
    pub due: u32,
    pub windup: u32,
    pub victim: u32,
    pub target_site: bool,
    pub asleep: bool,
    pub age: u32,
    pub goal: Option<P>,
    pub tolerance: f32,
    pub hold: bool,
    #[serde(serialize_with = "crate::digest::visual")]
    pub phase: f32,
    pub hit: u32,
    pub burn: u32,
    pub swing: u32,
    pub growth: f32,
    pub seat: SeatId,
    pub credit: Option<SeatId>,
    pub stun: u32,
    pub chill: u32,
    pub rise: u32,
    pub expiry: u32,
    pub rank: u8,
    pub slain: bool,
    #[serde(default)]
    pub post: u32,
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    pub heal_off: bool,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub heal_ready: Option<u32>,
    #[serde(default)]
    pub score: u32,
    #[serde(default)]
    pub barb: u32,
    #[serde(default)]
    pub frost: u32,
    #[serde(default)]
    pub winter: u32,
    #[serde(default)]
    pub ash: bool,
    /// Who struck last and what the hero dealt in this step, for the end screen.
    #[serde(skip)]
    pub cause: crate::seats::Cause,
    #[serde(skip)]
    pub hurt: f32,
    /// Only for the picture: whom the next blow is wound up for.
    #[serde(skip)]
    pub aim: crate::strike::Aim,
}
impl Body {
    pub fn heal(&mut self, n: f32) {
        if self.alive() {
            self.hp = (self.hp + n * (1. - self.condition.drain)).min(self.max);
        }
    }
    #[inline]
    pub fn alive(&self) -> bool {
        self.hp > 0.
    }
    #[inline]
    pub fn hero(&self) -> bool {
        is_hero(self.k)
    }
}
#[derive(Default, Serialize, Deserialize, Clone)]
pub struct Site {
    pub seat: SeatId,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub shell: Option<crate::unsealed::Shell>,
    #[serde(default)]
    pub heat: f32,
    #[serde(default)]
    pub crew: Vec<Body>,
    #[serde(default)]
    pub winter: u32,
    #[serde(default)]
    pub deep: bool,
    #[serde(default)]
    pub vertical: bool,
    pub id: u32,
    pub k: Building,
    pub p: P,
    pub hp: f32,
    pub left: u32,
    #[serde(default)]
    pub duration: u32,
    pub queue: Vec<UnitKind>,
    pub trained: u32,
    pub rally: Option<P>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub rally_unit: Option<u32>,
    pub cool: u32,
    pub hit: u32,
    pub repair: Option<f32>,
    pub trees: Vec<usize>,
    pub produced: i32,
    /// Until when a wall of light covers it, and what that has held back since it was last asked.
    #[serde(default, skip_serializing_if = "crate::digest::none")]
    pub cover: u32,
    #[serde(default, skip_serializing_if = "crate::digest::nought")]
    pub held: f32,
    /// The same for a shield of the sky forge, which takes all of a blow.
    #[serde(default, skip_serializing_if = "crate::digest::none")]
    pub screen: u32,
    #[serde(default, skip_serializing_if = "crate::digest::nought")]
    pub screened: f32,
}
impl Site {
    #[inline]
    pub fn ready(&self) -> bool {
        self.hp > 0. && self.left == 0
    }
}
#[derive(Serialize, Deserialize, Clone, Copy)]
pub struct Missile {
    pub seat: SeatId,
    #[serde(default)]
    pub shooter: u32,
    pub src: P,
    pub dst: P,
    #[serde(serialize_with = "crate::digest::visual")]
    pub high: f32,
    #[serde(serialize_with = "crate::digest::visual")]
    pub arc: f32,
    pub due: u32,
    pub fired: u32,
    pub damage: f32,
    pub attack: DamageKind,
    pub id: u32,
    pub splash: f32,
    pub kind: Projectile,
    pub critical: bool,
}
#[derive(Serialize, Deserialize, Clone, Default)]
pub struct Wave {
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub targets: Vec<u32>,
    #[serde(default)]
    pub extra: Vec<(u32, UnitKind)>,
    pub number: u32,
    pub next: u32,
    pub remaining: u32,
    pub count: u32,
    pub start: u32,
    pub king_at: u32,
    #[serde(default, skip_serializing_if = "crate::unsealed::Throne::empty")]
    pub throne: crate::unsealed::Throne,
    pub direction: usize,
}
#[derive(Serialize, Deserialize, Clone)]
pub struct Tree {
    pub p: P,
    pub stock: u16,
}
#[derive(Serialize, Deserialize, Default, Clone)]
pub struct State {
    pub mode: crate::seats::Mode,
    pub seats: crate::seats::Seats,
    pub winner: Option<u8>,
    #[serde(default, skip_serializing_if = "crate::legacy::Journey::empty")]
    pub journey: crate::legacy::Journey,
    pub camps: Vec<crate::frontier::Garrison>,
    #[serde(skip)]
    pub teams: crate::seats::Teams,
    #[serde(skip)]
    pub acting: SeatId,
    #[serde(default)]
    pub wilderness: Vec<crate::wild::Ancient>,
    #[serde(default, skip_serializing_if = "crate::deeds::House::fresh")]
    pub house: crate::deeds::House,
    #[serde(default, skip_serializing_if = "crate::deeds::sky::War::fresh")]
    pub war_of_forge: crate::deeds::sky::War,
    #[serde(default, skip_serializing_if = "crate::deeds::arcane::Realm::fresh")]
    pub realm: crate::deeds::arcane::Realm,
    #[serde(default, skip_serializing_if = "crate::deeds::doom::Doom::fresh")]
    pub doom: crate::deeds::doom::Doom,
    #[serde(default, skip_serializing_if = "crate::deeds::horde::Band::fresh")]
    pub band: crate::deeds::horde::Band,
    #[serde(default)]
    pub tactics: crate::tactics::Tactics,
    #[serde(default)]
    pub trip: Option<crate::world::defs::Expedition>,
    #[serde(default)]
    pub war: crate::war::War,
    #[serde(default, skip_serializing_if = "crate::unsealed::Seal::empty")]
    pub seal: crate::unsealed::Seal,
    #[serde(default)]
    pub land: crate::climate::Land,
    pub step: u32,
    pub streams: crate::random::Streams,
    pub next_id: u32,
    pub difficulty: f32,
    #[serde(skip)]
    pub events: Events,
    #[serde(serialize_with = "crate::waves::clocks")]
    pub waves: Vec<Wave>,
    pub units: Vec<Body>,
    pub sites: Vec<Site>,
    pub shots: Vec<Missile>,
    pub end: i32,
    pub trees: Vec<Tree>,
    pub heavy: bool,
    #[serde(default)]
    pub trial: bool,
    #[serde(default)]
    pub matchup: crate::wild::Aspect,
}
impl State {
    pub fn next(&mut self) -> u32 {
        self.next_id += 1;
        self.next_id
    }
    pub fn soldier_count(&self) -> usize {
        self.units.iter().filter(|u| u.seat == self.acting && u.alive()).count()
            + self.sites.iter().filter(|b| b.seat == self.acting).map(|b| b.crew.len()).sum::<usize>()
    }
}
