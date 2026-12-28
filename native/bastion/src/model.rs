//! Authoritative, serializable campaign state. Asset handles and spatial caches never enter saves.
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
pub fn is_hero(k: UnitKind) -> bool {
    UnitKind::HEROES.contains(&k)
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

#[derive(Clone, Copy, Debug, Default, Serialize, Deserialize, PartialEq)]
pub struct P(pub f32, pub f32);
impl P {
    pub fn dist2(self, v: P) -> f32 {
        math::square(self.0 - v.0) + math::square(self.1 - v.1)
    }
    pub fn offset(self, x: f32, z: f32) -> Self {
        Self(self.0 + x, self.1 + z)
    }
    pub fn inside(self) -> bool {
        self.0.abs() < EDGE && self.1.abs() < EDGE
    }
    pub fn cell(self) -> usize {
        let index = |a: f32| ((a + EDGE) as usize).min(SIDE - 1);
        index(self.0) + index(self.1) * SIDE
    }
    pub fn center(i: usize) -> Self {
        P((i % SIDE) as f32 - EDGE + 0.5, (i / SIDE) as f32 - EDGE + 0.5)
    }
    pub fn along(self, yaw: f32, d: f32) -> Self {
        self.offset(math::sin(yaw) * d, math::cos(yaw) * d)
    }
    /// How far `q` lies from the straight way to `p`.
    pub fn to_segment(self, p: P, q: P) -> f32 {
        let (dx, dz) = (p.0 - self.0, p.1 - self.1);
        let t = ((q.0 - self.0) * dx + (q.1 - self.1) * dz) / (dx * dx + dz * dz).max(0.001);
        let t = t.clamp(0., 1.);
        math::sqrt(q.dist2(self.offset(dx * t, dz * t)))
    }
    pub fn aim(self, p: P) -> f32 {
        math::atan2(p.0 - self.0, p.1 - self.1)
    }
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
    pub fn alive(&self) -> bool {
        self.hp > 0.
    }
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
    pub fn spawn(&mut self, r: &Rules, seat: SeatId, k: UnitKind, pos: P, sleep: bool) {
        let n = self.mode.waves.iter().position(|c| c.seat == seat).unwrap_or(0);
        self.spawn_at(r, seat, k, pos, sleep, self.waves.get(n).map_or(0, |w| w.number));
    }
    pub(crate) fn spawn_wave(&mut self, r: &Rules, seat: SeatId, k: UnitKind, pos: P, n: u32) {
        self.spawn_at(r, seat, k, pos, false, n);
    }
    fn spawn_at(&mut self, r: &Rules, seat: SeatId, k: UnitKind, pos: P, sleep: bool, n: u32) {
        let d = &r.units[k];
        let autonomous = !self.teams.guided(seat);
        let growth = if d.scales_with_waves && k != KING && !crate::war::lord(k) {
            self.growth_wave(r, n).saturating_sub(1) as f32
        } else {
            0.
        };
        let hp = if d.veteran(k) {
            math::round(d.hp * self.seats[seat].tech.boost.hp)
        } else {
            d.hp * (1. + growth * self.wave_growth(r).0)
        };
        let hp = if d.scales_with_waves { hp * r.preset.zombie_hp * self.journey.enemy_hp(r, k) } else { hp };
        let id = self.next();
        let mut look = crate::random::Dice::appearance(self.land.seed, id);
        let b = Body {
            strains: self.strains(seat),
            id,
            k,
            pos,
            prev: pos,
            hp,
            max: hp,
            growth,
            asleep: sleep,
            hide: self.seats[seat].frontier.won.ward(r),
            seat,
            yaw: if autonomous { pos.aim(P(0., 0.)) } else { 0. },
            scale: d.scale[0] + look.unit() * (d.scale[1] - d.scale[0]),
            phase: look.unit(),
            ..Body::default()
        };
        if d.wild.active() {
            self.wilderness.push(crate::wild::Ancient::new(b.id, d.wild))
        }
        self.units.push(b);
    }
}
