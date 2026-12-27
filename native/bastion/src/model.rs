//! Authoritative, serializable campaign state. Asset handles and spatial caches never enter saves.
pub use crate::rules::{Rules, Spec};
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
pub fn hostile(r: &Rules, k: UnitKind) -> bool {
    !r.units[k].defender
}
pub const KING: UnitKind = UnitKind::KING;
pub const CC: Building = Building::CC;
pub const MILL: Building = Building::MILL;
pub const WAREHOUSE: Building = Building::WAREHOUSE;
pub const MAX_BODIES: usize = 48000;
pub fn ticks(t: f32) -> u32 {
    (t * HZ as f32).round() as u32
}

#[derive(Clone, Copy, Debug, Default, Serialize, Deserialize, PartialEq)]
pub struct P(pub f32, pub f32);
impl P {
    pub fn dist2(self, v: P) -> f32 {
        (self.0 - v.0).powi(2) + (self.1 - v.1).powi(2)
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
        self.offset(yaw.sin() * d, yaw.cos() * d)
    }
    pub fn aim(self, p: P) -> f32 {
        (p.0 - self.0).atan2(p.1 - self.1)
    }
}

#[derive(Clone, Copy, Default, Serialize, Deserialize)]
pub struct Body {
    #[serde(default)]
    pub condition: crate::wild::Condition,
    #[serde(default)]
    pub platoon: u16,
    #[serde(default)]
    pub portal: u16,
    #[serde(default)]
    pub camp: u16,
    #[serde(default)]
    pub power: f32,
    #[serde(default)]
    pub frost_mark: u32,
    #[serde(default)]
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
    pub selected: bool,
    pub goal: Option<P>,
    pub tolerance: f32,
    pub hold: bool,
    pub phase: f32,
    pub hit: u32,
    pub burn: u32,
    pub swing: u32,
    pub growth: f32,
    pub side: u8,
    pub stun: u32,
    pub chill: u32,
    pub rise: u32,
    pub expiry: u32,
    pub rank: u8,
    pub slain: bool,
    #[serde(default)]
    pub post: u32,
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
    pub fn ally(&self) -> bool {
        self.side == 0
    }
    pub fn hero(&self) -> bool {
        self.ally() && is_hero(self.k)
    }
}
#[derive(Default, Serialize, Deserialize, Clone)]
pub struct Site {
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
    pub cool: u32,
    pub hit: u32,
    pub repair: bool,
    pub trees: Vec<usize>,
    pub produced: i32,
}
impl Site {
    pub fn ready(&self) -> bool {
        self.hp > 0. && self.left == 0
    }
}
#[derive(Serialize, Deserialize, Clone, Copy)]
pub struct Missile {
    #[serde(default)]
    pub shooter: u32,
    pub src: P,
    pub dst: P,
    pub high: f32,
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
    #[serde(default)]
    pub extra: Vec<(u32, UnitKind)>,
    pub number: u32,
    pub next: u32,
    pub remaining: u32,
    pub count: u32,
    pub start: u32,
    pub king_at: u32,
    pub direction: usize,
}
#[derive(Serialize, Deserialize, Clone)]
pub struct Tree {
    pub p: P,
    pub stock: u16,
}
#[derive(Serialize, Deserialize, Default, Clone)]
pub struct State {
    #[serde(default)]
    pub wilderness: Vec<crate::wild::Ancient>,
    #[serde(default)]
    pub tactics: crate::tactics::Tactics,
    #[serde(default)]
    pub frontier: crate::frontier::Territory,
    pub eyes: crate::world::vision::Eyes,
    #[serde(default)]
    pub trip: Option<crate::world::defs::Expedition>,
    #[serde(default)]
    pub kit: crate::gear::Kit,
    #[serde(default)]
    pub war: crate::war::War,
    #[serde(default)]
    pub land: crate::climate::Land,
    #[serde(default)]
    pub tech: crate::research::Knowledge,
    pub step: u32,
    pub rng: u32,
    pub next_id: u32,
    pub difficulty: f32,
    pub gold: i32,
    pub wood: i32,
    pub kills: u32,
    pub deaths: u32,
    pub leader: crate::hero::Champion,
    pub cues: Vec<crate::effects::Cue>,
    pub cue_id: u32,
    pub selected: u32,
    pub wave: Wave,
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
    pub hero: Option<UnitKind>,
    pub log: Vec<(u32, String)>,
}
impl State {
    pub fn next(&mut self) -> u32 {
        self.next_id += 1;
        self.next_id
    }
    pub fn rand(&mut self) -> f32 {
        let mut x = self.rng;
        x ^= x << 13;
        x ^= x >> 17;
        x ^= x << 5;
        self.rng = x;
        (x >> 8) as f32 / 16777216.
    }
    pub fn soldier_count(&self) -> usize {
        self.units.iter().filter(|u| u.ally() && u.alive()).count()
            + self.sites.iter().map(|b| b.crew.len()).sum::<usize>()
    }
    pub fn spawn(&mut self, r: &Rules, k: UnitKind, pos: P, sleep: bool) {
        let d = &r.units[k];
        let hostile = hostile(r, k);
        let growth =
            if hostile && k != KING && !crate::war::lord(k) { self.wave.number.saturating_sub(1) as f32 } else { 0. };
        let hp =
            if d.veteran(k) { (d.hp * self.tech.boost.hp).round() } else { d.hp * (1. + growth * r.wave.hp_per_wave) };
        let hp = if d.scales_with_waves { hp * r.preset.zombie_hp } else { hp };
        let b = Body {
            id: self.next(),
            k,
            pos,
            prev: pos,
            hp,
            max: hp,
            growth,
            asleep: sleep,
            side: hostile as u8,
            yaw: if hostile { pos.aim(P(0., 0.)) } else { 0. },
            scale: d.scale[0] + self.rand() * (d.scale[1] - d.scale[0]),
            phase: self.rand(),
            ..Body::default()
        };
        if d.wild.active() {
            self.wilderness.push(crate::wild::Ancient::new(b.id, d.wild))
        }
        self.units.push(b);
    }
}
