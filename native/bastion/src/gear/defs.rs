//! Typed inventory rows derived from the shared data module at build time.
use serde::Deserialize;
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Stores {
    pub artifacts: [Artifact; 4],
    pub artifact_source: usize,
    pub altar_reach: f32,
    pub source: [Source; 7],
    pub loot: Loot,
    pub auto: AutoRules,
    pub legion: LegionRules,
    pub stream: Stream,
    pub quality: [Grade; 5],
    pub affixes: [Trait; 15],
    pub bases: Vec<Base>,
    pub kinds: [Kind; 4],
    pub roll: Scale,
    pub tiers: [Tier; 5],
    pub growth: Growth,
    pub legends: Vec<Legend>,
    pub sets: [Set; 4],
    pub wild: usize,
    pub skill: [Power; 20],
    pub skill_roll: SkillRoll,
    pub wish_weight: usize,
    pub combine: u32,
    pub bonus: [Option<(usize, f32)>; 5],
    pub salvage: [Cost; 5],
    pub bag: Bag,
    pub upgrade: Upgrade,
    pub gems: Gems,
    pub promote: [u32; 5],
    pub reroll: Cost,
    pub items: [Item; 3],
    pub buff: Buff,
    pub awakening: [Awakening; 4],
    pub wave: AwakeWave,
    pub radius: f32,
    pub sell: f32,
    pub slots: [usize; 3],
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Buff {
    pub haste_rate: f32,
    pub haste_spd: f32,
    pub dmg2x_mul: f32,
}
#[derive(Default, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct Item {
    pub gold: i32,
    pub stack: u8,
    pub cd: f32,
    pub group: usize,
    pub heal: f32,
    pub haste: f32,
    pub tp: f32,
    pub tp_heal: f32,
}
pub type Cost = [u32; 12];
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Awakening {
    pub pct: f32,
    pub r: f32,
    pub speed: f32,
    pub life: f32,
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AwakeWave {
    pub targets: usize,
    pub half: f32,
    pub core: f32,
    pub capacity: usize,
    pub splash: f32,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Trait {
    pub key: String,
    pub base: f32,
    pub step: f64,
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Tier {
    pub lv: u8,
    pub lo: f32,
    pub hi: f32,
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Grade {
    pub tier: u8,
    pub affixes: usize,
    pub sell: f32,
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Scale {
    pub lv_base: f64,
    pub lv_step: f64,
    pub primary: f32,
    pub other: f32,
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Base {
    pub slot: usize,
    pub main: Vec<usize>,
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Kind {
    pub weapon: Option<usize>,
    pub bases: Vec<usize>,
    pub legends: Vec<usize>,
    pub special: Vec<usize>,
    pub pools: [Vec<usize>; 6],
    pub gems: [String; 3],
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Power {
    pub v: f32,
    pub step: f32,
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SkillRoll {
    pub purple: f32,
    pub t3_mid: f32,
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
#[derive(Default)]
pub struct Relic {
    pub base: usize,
}
#[derive(Deserialize, Default)]
#[serde(default, rename_all = "camelCase")]
pub struct Set {
    pub key: String,
    pub pieces: [Relic; 3],
    pub crit: f32,
    pub homing: f32,
    pub homing_r: f32,
    pub bld_take: f32,
    pub wall_r: f32,
    pub armor_r: f32,
    pub armor: f32,
    pub haste: f32,
    pub r: f32,
    pub hit: f32,
    pub take: f32,
    pub mul: f32,
    pub dur: f32,
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Growth {
    pub base: usize,
    pub q: usize,
    pub per: u32,
    pub cap: u32,
    pub steal: f32,
}
#[derive(Deserialize, Default)]
#[serde(default, rename_all = "camelCase")]
pub struct Source {
    pub chance: f32,
    pub n: usize,
    pub bonus: u8,
    pub odds: [f32; 5],
    pub pity: bool,
    pub boss: bool,
    pub extra: Cost,
    pub miss: Cost,
    pub gems: usize,
    pub gem_chance: f32,
    pub set: f32,
    pub grow: f32,
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Loot {
    pub lv_min: u8,
    pub lv_max: u8,
    pub orange_from: u8,
    pub pity_after: usize,
    pub orange_night: u32,
    pub orange_boost: f32,
    pub king_floor: usize,
    pub pick_r: f32,
    pub drop_cap: usize,
    pub lock_t: f32,
    pub auto_max: usize,
    pub reclaim_q: usize,
    pub reclaim_min: usize,
    pub area_r: f32,
    pub scatter: f32,
    pub sell_lv_base: f32,
    pub sell_lv_step: f32,
}
/// What the hero's automation may be set to. `period` is seconds between two pulses.
#[derive(Deserialize)]
pub struct AutoRules {
    pub radii: Vec<f32>,
    pub caps: Vec<usize>,
    pub reserves: Vec<u32>,
    pub priorities: Vec<String>,
    pub period: f32,
}
#[derive(Deserialize)]
pub struct LegionRules {
    pub batch: Batch,
    pub costs: Vec<u32>,
    pub dmg: f32,
    pub speed: f32,
}
#[derive(Deserialize)]
pub struct Batch {
    pub scrap: u32,
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Stream {
    pub double: f32,
    pub extra: f32,
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Upgrade {
    pub max: usize,
    pub step: f32,
    pub main: f32,
    pub gem: f32,
    pub caps: [usize; 5],
    pub cost: Vec<Cost>,
    pub odds: Vec<f32>,
    pub tiers: [usize; 4],
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Gems {
    pub weapon: [[f32; 3]; 3],
    pub armor: [f32; 3],
    pub trinket: [[f32; 3]; 3],
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Bag {
    pub top_q: usize,
}
#[derive(Deserialize, Default)]
#[serde(default, rename_all = "camelCase")]
pub struct Legend {
    pub angle: f32,
    pub base: usize,
    pub key: String,
    pub bonus: Vec<(usize, f32)>,
    pub chance: f32,
    pub jumps: usize,
    pub dmg: f32,
    pub r: f32,
    pub heal: f32,
    pub dur: f32,
    pub slow: f32,
    pub dps: f32,
    pub cd: f32,
    pub ward: f32,
    pub take: f32,
    pub step: f32,
    pub max: f32,
    pub delay: f32,
    pub pct: f32,
    pub min_lv: usize,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Artifact {
    pub name: String,
    pub codex_id: String,
    pub base: usize,
    pub q: usize,
    pub hero_lv: u8,
    pub gold: i32,
    pub essence: u32,
    pub effect: Miracle,
}

#[derive(Clone, Copy, Default, Deserialize)]
#[serde(default, rename_all = "camelCase", deny_unknown_fields)]
pub struct Miracle {
    pub jumps: usize,
    pub r: f32,
    pub dmg: f32,
    pub stun: f32,
    pub stomp_r: f32,
    pub burn: f32,
    pub unbowed_dur: f32,
    pub mend: f32,
    pub storm_dur: f32,
    pub storm_r: f32,
    pub nova_r: f32,
    pub freeze_add: f32,
    pub wyrm_dur: f32,
    pub extra_ghoul: usize,
}
