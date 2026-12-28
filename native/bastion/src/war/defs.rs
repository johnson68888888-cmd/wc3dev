//! Form-local dimensions are scaled once, when resolving a hit. The entire move clock uses seconds from the clips.
use crate::model::UnitKind;
use serde::Deserialize;

#[derive(Deserialize)]
pub struct Council {
    pub forms: [Form; 7],
    pub lineup: Vec<UnitKind>,
    pub drill: [Start; 5],
    pub hard: Hard,
    pub bond: Bond,
    pub wounds: Wounds,
    pub spoils: Spoils,
    pub siege: crate::kinds::DamageKind,
    pub slab: Slab,
    pub fault: Fault,
    pub vigil: Vigil,
    pub jaws: Jaws,
    pub beats: Beats,
    pub decree: Decree,
    pub cleave: Fan,
    pub talons: Fan,
    pub bite: Bite,
    pub fury: Fury,
}
#[derive(Deserialize)]
pub struct Form {
    pub scale: f32,
    pub turn: f32,
    pub speed: f32,
    pub reach: f32,
    pub sight: f32,
    pub rest: f32,
    pub weight: Weight,
    pub taste: Taste,
    pub clips: Vec<Clip>,
    pub damage: f32,
}
#[derive(Deserialize)]
pub struct Start {
    pub x: f32,
    pub z: f32,
    pub hp: f32,
    pub yaw: f32,
    pub target: usize,
}
#[derive(Deserialize)]
pub struct Weight {
    pub man: f32,
    pub house: f32,
    pub hero: f32,
}
#[derive(Deserialize)]
pub struct Taste {
    pub shot: f32,
    pub front: f32,
    pub hero: f32,
    pub wall: f32,
    pub work: f32,
    pub house: f32,
    pub gun: f32,
}
#[derive(Deserialize)]
pub struct Clip {
    pub key: crate::deeds::doom::Stunt,
    pub seconds: f32,
    /// Where its poses begin in the baked body, and how many there are.
    pub start: u32,
    pub frames: u32,
    #[serde(default)]
    pub wait: f32,
    pub hits: Vec<f32>,
    pub at: Vec<[f32; 3]>,
    pub sounds: Vec<(f32, String)>,
}
#[derive(Deserialize)]
pub struct Hard {
    pub life: Vec<f32>,
    pub might: Vec<f32>,
    pub guards: [usize; 5],
    pub wound: f32,
    pub slowed: f32,
    pub calm: f32,
    pub mends: f32,
    pub duel: Window,
}
#[derive(Deserialize)]
pub struct Window {
    pub share: f32,
    pub within: f32,
}
#[derive(Deserialize)]
pub struct Bond {
    pub might: f32,
    pub hide: f32,
    pub wrath: f32,
    pub haste: f32,
}
#[derive(Deserialize)]
pub struct Wounds {
    pub of: f32,
    pub most: f32,
}
#[derive(Deserialize)]
pub struct Spoils {
    pub xp: u32,
    pub gold: i32,
    pub nest: i32,
    pub rolls: usize,
}
#[derive(Deserialize)]
pub struct Slab {
    pub high: f32,
    pub long: f32,
    pub wide: f32,
    pub near: f32,
    pub far: f32,
    pub heave: f32,
    pub slam: f32,
    pub share: f32,
    pub crush: f32,
    pub wall: f32,
    pub toss: f32,
    pub rim: f32,
    pub spill: f32,
}
#[derive(Deserialize)]
pub struct Fault {
    pub from: f32,
    pub to: f32,
    pub half: f32,
    pub share: f32,
    pub safe: f32,
    pub wide: f32,
    pub slam: f32,
    pub pane: f32,
}
#[derive(Deserialize)]
pub struct Vigil {
    pub r: f32,
    pub lands: f32,
    pub breaks: f32,
    pub share: f32,
    pub wave: f32,
    pub burst: f32,
}
#[derive(Deserialize)]
pub struct Jaws {
    pub near: f32,
    pub far: f32,
    pub r: f32,
    pub throat: f32,
    pub opens: f32,
    pub still: f32,
    pub bite: f32,
    pub share: f32,
    pub swallow: f32,
    pub daze: f32,
    pub drag: f32,
}
#[derive(Deserialize)]
pub struct Beats {
    pub r: f32,
    pub jolt: f32,
    pub daze: f32,
    pub from: f32,
    pub to: f32,
    pub half: f32,
    pub flight: f32,
    pub share: f32,
    pub wall: f32,
    pub toss: f32,
    pub echo: f32,
    pub back: f32,
    pub recoil: f32,
}
#[derive(Deserialize)]
pub struct Decree {
    pub r: f32,
    pub shares: [f32; 2],
    pub lane: Lane,
}
#[derive(Deserialize)]
pub struct Lane {
    #[serde(default)]
    pub toss: f32,
    #[serde(default)]
    pub push: f32,
    pub from: f32,
    pub to: f32,
    pub half: f32,
    pub share: f32,
}
#[derive(Deserialize)]
pub struct Fan {
    pub reach: f32,
    pub fan: f32,
    pub share: f32,
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Bite {
    pub reach: f32,
    pub fan: f32,
    pub share: f32,
    pub sunder: f32,
    pub sunder_time: f32,
}
#[derive(Deserialize)]
pub struct Fury {
    pub jab: Lane,
    pub rip: Lane,
    pub slam: Slam,
}
#[derive(Deserialize)]
pub struct Slam {
    pub r: f32,
    pub share: f32,
    pub toss: f32,
}
