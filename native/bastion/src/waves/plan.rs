//! Wave composition and scaling tables.
use crate::kinds::UnitKind;
use serde::Deserialize;
#[derive(Deserialize)]
pub struct WavePlan {
    pub number: u32,
    pub count: u32,
    pub unit: UnitKind,
    pub spread: f32,
}
#[derive(Deserialize)]
pub struct Mix {
    pub from: u32,
    pub base: f32,
    #[serde(rename = "perWave")]
    pub per_wave: f32,
}
#[derive(Deserialize)]
pub struct Scale {
    pub base: f32,
    #[serde(rename = "perWave")]
    pub per_wave: f32,
    #[serde(rename = "final")]
    pub last: f32,
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Stage {
    pub min: u16,
    pub max: u16,
    pub min_dist: f32,
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Waves {
    pub cooperation: [f32; crate::seats::COMMANDERS],
    pub twin: [crate::seats::Course; 2],
    pub stage: Stage,
    pub size: Scale,
    pub spread: Scale,
    pub runners: Mix,
    pub fats: Mix,
    pub two_sides_from: u32,
    pub warn_before: u32,
    pub boss_delay: u32,
    pub hp_per_wave: f32,
    pub dmg_per_wave: f32,
    pub night_hp_per_wave: f32,
    pub night_dmg_per_wave: f32,
    pub hell_hp_per_wave: f32,
    pub hell_dmg_per_wave: f32,
    pub armor_per_wave: f32,
}
