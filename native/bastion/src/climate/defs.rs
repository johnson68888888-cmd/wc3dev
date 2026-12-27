//! Weather, fire and night are driven by the same balance tables as the campaign.
use serde::Deserialize;
#[derive(Deserialize)]
pub struct Climate {
    pub mortar: f32,
    pub night: Night,
    pub elites: Elite,
    pub spit: Spit,
    pub fire: Fire,
    pub through: Through,
    pub well: Well,
    pub ember: Ember,
    pub wind: Wind,
    pub rot: Rot,
}
#[derive(Deserialize)]
pub struct Night {
    pub dusk: f32,
    pub len: f32,
    pub spd: f32,
    pub dmg: f32,
    pub sight: f32,
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Elite {
    pub from: u32,
    pub base: u32,
    pub per_wave: u32,
    pub champ_every: u32,
}
#[derive(Deserialize)]
pub struct Spit {
    pub max: u32,
    pub from: u32,
    pub share: f32,
    pub think: f32,
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Fire {
    pub tick: f32,
    pub spread: f32,
    pub burn: f32,
    pub ground: f32,
    pub wind: f32,
    pub water_damp: f32,
    pub water_min: f32,
}
#[derive(Deserialize)]
pub struct Through {
    pub house: ThroughDps,
    pub wall: ThroughDps,
}
#[derive(Deserialize)]
pub struct ThroughDps {
    pub dps: f32,
}
#[derive(Deserialize)]
pub struct Well {
    pub r: f32,
    pub cut: u16,
    pub cool: f32,
}
#[derive(Deserialize)]
pub struct Ember {
    pub odds: f32,
    pub min: f32,
    pub reach: f32,
    pub cone: f32,
}
#[derive(Deserialize)]
pub struct Oscillator {
    pub period: f32,
    pub swing: f32,
}
#[derive(Deserialize)]
pub struct Gusts {
    pub base: f32,
    pub gust: f32,
}
#[derive(Deserialize)]
pub struct Breeze {
    pub clear: Gusts,
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Wind {
    pub turn: [Oscillator; 2],
    pub gust_period: [f32; 2],
    pub weather: Breeze,
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Rot {
    pub burn_block: f32,
}
