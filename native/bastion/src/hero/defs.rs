//! Typed rules for ability ranks, growth, passives and individual talent perks.
use crate::rules::Cost;
use serde::Deserialize;
use std::collections::BTreeMap;

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HeroRules {
    pub kinds: [Kind; 4],
    pub spells: [Spell; 20],
    pub xp_to: Vec<u32>,
    pub xp_range: f32,
    pub xp_per_hp: f32,
    pub revive: Cost,
    pub per_point: Point,
    pub cap: Limit,
    pub magic: crate::kinds::DamageKind,
    pub perks: Perks,
    pub summon: Summon,
    pub shield: ShieldWall,
    pub body_t: f32,
}
#[derive(Deserialize)]
pub struct Kind {
    pub primary: usize,
    pub base: [f32; 3],
    pub gain: [f32; 3],
    pub talents: [Tier; 4],
}
#[derive(Deserialize)]
pub struct Tier {
    pub at: u8,
    pub picks: [Gift; 2],
}
#[derive(Deserialize, Default)]
#[serde(default, rename_all = "camelCase")]
pub struct Gift {
    pub hp: f32,
    pub dmg: f32,
    pub range: f32,
    pub spd: f32,
    pub armor: f32,
    pub crit: f32,
    pub crit_mul: f32,
    pub rate: Option<f32>,
    pub cd_mul: Option<f32>,
    pub aura_r: f32,
    pub amp: BTreeMap<String, f32>,
    pub perk: Option<Perk>,
}
#[derive(Deserialize, Clone, Copy, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub enum Perk {
    KillHeal,
    Multishot,
    PierceBoom,
    Meteor,
    AuraCrit,
    FrostTip,
    KillReset,
    CritBoom,
    Thorns,
    Aftershock,
    CleaveLeech,
    MendBoost,
    StunBlow,
    Avatar,
    WindNova,
    DashReset,
    BladeWave,
    StormPull,
    FrostArmor,
    GhoulFrenzy,
    NovaShatter,
    SoulHarvest,
    DeathDecay,
    RuneBlade,
    WyrmStorm,
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Perks {
    pub kill_heal: f32,
    pub multishot: Effect,
    pub pierce_boom: Effect,
    pub meteor: Effect,
    pub aura_crit: f32,
    pub frost_tip: Effect,
    pub kill_reset: f32,
    pub crit_boom: Effect,
    pub thorns: Effect,
    pub aftershock: Effect,
    pub cleave_leech: Effect,
    pub mend_boost: f32,
    pub stun_blow: Effect,
    pub avatar: Effect,
    pub wind_nova: Effect,
    pub dash_reset: u32,
    pub blade_wave: Effect,
    pub storm_pull: Effect,
    pub frost_armor: Effect,
    pub ghoul_frenzy: Effect,
    pub nova_shatter: f32,
    pub soul_harvest: Effect,
    pub death_decay: Effect,
    pub rune_blade: f32,
    pub wyrm_storm: Effect,
}
#[derive(Deserialize, Clone, Copy, Default)]
#[serde(default, rename_all = "camelCase")]
pub struct Effect {
    pub r: f32,
    pub dmg: f32,
    pub pct: f32,
    pub n: u32,
    pub hits: u32,
    pub stun: f32,
    pub dur: f32,
    pub tick: f32,
    pub delay: f32,
    pub steal: f32,
    pub chance: f32,
    pub dmg_mul: f32,
    pub scale: f32,
    pub spd: f32,
    pub slow: f32,
    pub hp_mul: f32,
    pub rate_mul: f32,
    pub heal: f32,
    pub dps: f32,
    pub stun_add: f32,
    pub targets: u32,
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Point {
    pub hp: f32,
    pub regen: f32,
    pub armor: f32,
    pub aspd: f32,
    pub mana: f32,
    pub mana_regen: f32,
    pub dmg: f32,
}
#[derive(Deserialize)]
pub struct Limit {
    pub crit: f32,
    pub evade: f32,
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Spell {
    pub key: String,
    pub learn_at: Vec<u8>,
    pub ranks: Vec<Rank>,
    pub mana: f32,
    pub attack: crate::kinds::DamageKind,
    pub affects_buildings: bool,
    pub passive: bool,
    pub point: bool,
    pub auto: Auto,
    #[serde(default)]
    pub release: f32,
    #[serde(default)]
    pub dur: f32,
    pub animation: Option<Animation>,
}
#[derive(Deserialize, Default)]
#[serde(default)]
pub struct Animation {
    pub base: usize,
    pub start: f32,
    pub length: f32,
    pub speed: f32,
    #[serde(rename = "loop")]
    pub repeat: bool,
}
#[derive(Deserialize, Default)]
#[serde(default)]
pub struct Auto {
    pub r: f32,
    pub n: usize,
    pub hurt: f32,
}
#[derive(Clone, Copy, Deserialize, Default)]
#[serde(default, rename_all = "camelCase")]
pub struct Rank {
    pub cd: f32,
    pub dmg: f32,
    pub len: f32,
    pub width: f32,
    pub range: f32,
    pub r: f32,
    pub dps: f32,
    pub dur: f32,
    pub tick: f32,
    pub slow: f32,
    pub rate: f32,
    pub chance: f32,
    pub stun: f32,
    pub heal: f32,
    pub take: f32,
    pub hps: f32,
    pub pct: f32,
    pub spd: f32,
    pub mul: f32,
    pub splash: f32,
    pub refund: f32,
    pub steal: f32,
    pub count: usize,
    pub max: usize,
    pub ring: f32,
    pub rise: f32,
    pub scale: f32,
    pub claw: f32,
    pub burst_r: f32,
    pub burst: f32,
    pub burst_slow: f32,
    pub ghoul_rate: f32,
    pub leash: f32,
    pub arrive: f32,
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Summon {
    pub inherit: Inherit,
    pub per_int: f32,
    pub wyrm_hero_dmg: f32,
    pub souls: Souls,
}
#[derive(Deserialize)]
pub struct Inherit {
    pub hp: f32,
    pub dmg: f32,
    pub armor: f32,
    pub crit: f32,
}
#[derive(Deserialize)]
pub struct Souls {
    pub per: u32,
    pub step: f32,
    pub max: u32,
}
#[derive(Deserialize)]
pub struct Ring {
    pub out: f32,
    pub throw: f32,
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ShieldWall {
    pub land: f32,
    pub bulwark: Ring,
    pub unbowed: Ring,
    pub blast: f32,
    pub burst: f32,
    pub speed: f32,
    pub heavy_speed: f32,
    pub over: f32,
}
