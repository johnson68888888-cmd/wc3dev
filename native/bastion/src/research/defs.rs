//! Mirrored from data/research, data/studies, data/units and data/upgrades.
use crate::rules::Cost;
use serde::Deserialize;
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Academies {
    pub subjects: Vec<Subject>,
    pub max: u32,
    pub refine: Refine,
    pub bonus: Bonus,
    pub fx: Manuals,
    pub garrison: Garrison,
    pub ranks: [Rank; 3],
    pub rank_mul: f32,
    pub capital: Cost,
    pub gate: Gate,
    pub wall: Cost,
    pub winter: f32,
    pub shots: Shots,
    pub stone: Stone,
}
#[derive(Deserialize)]
pub struct Subject {
    pub place: crate::kinds::Building,
    pub fees: Vec<(i32, i32, f32)>,
    #[serde(default)]
    pub keep: bool,
}
#[derive(Deserialize)]
pub struct Refine {
    pub gain: f32,
    pub fade: f32,
    pub rise: f32,
    pub top: f32,
    pub seconds: f32,
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Bonus {
    pub speed: f32,
    pub weapon_dmg: [f32; 4],
    pub armor_add: [f32; 4],
    pub armor_hp: [f32; 4],
    pub fort_hp: [f32; 4],
    pub fort_range: [f32; 4],
}
#[derive(Deserialize)]
pub struct Manuals {
    pub shield: Shield,
    pub pierce: Pierce,
    pub barb: Barb,
    pub quiet: Quiet,
    pub merlon: Merlon,
    pub alchemy: Alchemy,
    pub beacon: Beacon,
}
#[derive(Deserialize)]
pub struct Shield {
    pub shot: f32,
    pub taunt: f32,
}
#[derive(Deserialize)]
pub struct Pierce {
    pub armor: f32,
}
#[derive(Deserialize)]
pub struct Barb {
    pub pace: f32,
    pub time: f32,
}
#[derive(Deserialize)]
pub struct Quiet {
    pub noise: f32,
}
#[derive(Deserialize)]
pub struct Merlon {
    pub posts: usize,
}
#[derive(Deserialize)]
pub struct Alchemy {
    pub barren: f32,
}
#[derive(Deserialize)]
pub struct Beacon {
    pub sight: f32,
}
#[derive(Deserialize)]
pub struct Stone {
    pub radius: f32,
    pub duration: f32,
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Shots {
    pub frost_time: f32,
    pub frost_speed: f32,
    pub winter_speed: f32,
}
#[derive(Deserialize)]
pub struct Gate {
    pub gold: i32,
    pub wood: i32,
    pub bt: f32,
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Garrison {
    pub reach: f32,
    pub range: f32,
    pub dmg: f32,
    pub armor: f32,
    pub shot_range: f32,
    pub out: f32,
    pub spread: f32,
}
#[derive(Deserialize, Clone, Copy, Debug)]
pub struct Perch {
    pub x: f32,
    pub y: f32,
    pub z: f32,
    pub yaw: f32,
}
#[derive(Deserialize)]
pub struct Rank {
    pub kills: u32,
    pub dmg: f32,
    pub hp: f32,
    pub crit: f32,
}
