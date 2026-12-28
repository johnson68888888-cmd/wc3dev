//! Shared map-layer rules and per-layout anchors, in the source layout's order.
use crate::model::P;
use serde::Deserialize;
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Frontier {
    pub every: u32,
    pub boons: Boons,
    pub r: f32,
    pub beacon_fire: FireMount,
    pub campfire: FireMount,
    pub take_t: f32,
    pub lose_t: f32,
    pub mine: Mine,
    pub lumber: Forest,
    pub tower: Tower,
    pub shrine: Spring,
    pub trap: Trap,
    pub gem: Stone,
    pub iron: Iron,
    pub arcane: Arcane,
    pub camps: Camps,
    pub chiefs: [crate::kinds::UnitKind; 3],
    pub layer: LayerRule,
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Boons {
    pub canyon: f32,
    pub grove: f32,
    pub court: f32,
    pub sky: f32,
    pub arcane: f32,
    pub march_share: f32,
    pub stele: f32,
    pub offset: f32,
    pub whole: Prize,
    pub march: Prize,
}
#[derive(Deserialize)]
pub struct Prize {
    pub gold: i32,
    pub loot: usize,
    pub rolls: usize,
}
impl Boons {
    pub fn valid(&self) -> bool {
        [self.canyon, self.court, self.sky, self.arcane, self.march_share, self.stele]
            .iter()
            .all(|x| (0. ..=1.).contains(x))
            && (0. ..=1000.).contains(&self.grove)
            && (0. ..=50.).contains(&self.offset)
            && [&self.whole, &self.march]
                .iter()
                .all(|p| p.loot < 7 && (0..=1000000).contains(&p.gold) && (1..=32).contains(&p.rolls))
    }
    pub fn reward(&self, d: &Domain) -> Option<f32> {
        let value = match d.id.as_str() {
            "canyon" => self.canyon,
            "grove" => self.grove,
            "court" => self.court,
            "sky" => self.sky,
            "arcane" => self.arcane,
            _ => return None,
        };
        Some(if d.march { value * self.march_share } else { value })
    }
}
#[derive(Deserialize)]
pub struct FireMount {
    pub height: f32,
    pub size: f32,
    pub spread: f32,
}
#[derive(Deserialize)]
pub struct Mine {
    pub gold: i32,
}
#[derive(Deserialize)]
pub struct Forest {
    pub wood: i32,
}
#[derive(Deserialize)]
pub struct Tower {
    pub range: f32,
    pub dmg: f32,
    pub period: f32,
}
#[derive(Deserialize)]
pub struct Spring {
    pub r: f32,
    pub heal: f32,
}
#[derive(Deserialize)]
pub struct Trap {
    pub r: f32,
    pub crowd: usize,
    pub dmg: f32,
    pub stun: f32,
    pub cd: f32,
}
#[derive(Deserialize)]
pub struct Iron {
    pub cd: f32,
    pub scrap: u32,
}
#[derive(Deserialize)]
pub struct Stone {
    pub cd: f32,
}
#[derive(Deserialize)]
pub struct Arcane {
    pub mine: Crystal,
}
#[derive(Deserialize)]
pub struct Crystal {
    pub shard: f32,
}
#[derive(Deserialize)]
pub struct Layer {
    pub sites: Vec<Landmark>,
    pub camps: Vec<Camp>,
    #[serde(default)]
    pub domains: Vec<Domain>,
    #[serde(default)]
    pub nights: Vec<crate::dispatch::Omen>,
    #[serde(default)]
    pub zones: Vec<crate::dispatch::Zone>,
}
/// The ground of one neutral power, planned by the map generator: circles, landmarks and camps.
#[derive(Deserialize)]
pub struct Domain {
    pub id: String,
    pub x: f32,
    pub z: f32,
    pub r: f32,
    pub whole: bool,
    pub march: bool,
    pub held: Vec<Round>,
    pub sites: Vec<usize>,
    pub camps: Vec<usize>,
}
#[derive(Deserialize)]
pub struct Round {
    pub x: f32,
    pub z: f32,
    pub r: f32,
}
#[derive(Deserialize)]
pub struct Block {
    pub x: i32,
    pub z: i32,
    pub w: i32,
    pub h: i32,
}
#[derive(Deserialize, PartialEq, Eq, Clone, Copy)]
#[serde(rename_all = "lowercase")]
pub enum Kind {
    Mine,
    Lumber,
    Beacon,
    Shrine,
    Tower,
    Trap,
    Cache,
    Stele,
    Seat,
}
#[derive(Deserialize)]
pub struct Landmark {
    pub x: f32,
    pub z: f32,
    pub kind: Kind,
    pub skin: String,
    pub boxes: Vec<Block>,
    pub reach: f32,
    pub vision: f32,
    pub hall: bool,
    pub watch: i32,
    #[serde(default)]
    pub gold: i32,
    pub drop: Option<usize>,
}
impl Landmark {
    pub fn p(&self) -> P {
        P(self.x, self.z)
    }
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LayerRule {
    pub camp_near: f32,
    pub boss_hp: f32,
    pub boss_sc: f32,
}
#[derive(Deserialize)]
pub struct Camps {
    pub radius: f32,
    pub leash: f32,
    pub home: f32,
    pub tiers: Vec<Tier>,
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Tier {
    pub guards: Vec<crate::kinds::UnitKind>,
    pub hp_mul: f32,
    pub pow: f32,
    pub leader_pow: f32,
    pub gold: i32,
    pub xp: u32,
}
#[derive(Deserialize)]
pub struct Camp {
    pub id: Option<String>,
    pub x: f32,
    pub z: f32,
    pub tier: usize,
    pub wild: Option<String>,
    pub hall: Option<String>,
    pub members: Vec<crate::kinds::UnitKind>,
    #[serde(default)]
    pub turn: i32,
    #[serde(default)]
    pub boss: bool,
}
impl Camp {
    pub fn p(&self) -> P {
        P(self.x, self.z)
    }
}
