//! Imported spell geometry. Distances in the furnace's mask are in rig-local units.
use serde::Deserialize;
#[derive(Deserialize, Default)]
#[serde(default, rename_all = "camelCase")]
pub struct Spell {
    pub duration: f32,
    pub contact: f32,
    pub sound: Vec<(f32, String)>,
    pub poses: Vec<f32>,
    pub damage: f32,
    pub mul: f32,
    pub cooldown: f32,
    pub crowd: i32,
    pub daze: f32,
    pub knock: f32,
    pub sunder: f32,
    pub sunder_time: f32,
    pub wave: f32,
    pub radius: f32,
    pub near: f32,
    pub far: f32,
    pub half: f32,
    pub bite: Bite,
    pub run: f32,
    pub chest: f32,
    pub dash: f32,
}
#[derive(Deserialize, Default)]
pub struct Bite {
    pub long: f32,
    pub daze: f32,
}
#[derive(Deserialize)]
pub struct Wilderness {
    pub magic: crate::kinds::DamageKind,
    pub chaos: crate::kinds::DamageKind,
    pub scale: f32,
    pub fire: [Spell; 3],
    pub stag: [Spell; 3],
    pub heat: Heat,
    pub forge: Forge,
    pub rift: Rift,
    pub targets: [[f32; 2]; 3],
    pub bolide: Bolide,
    pub nova: Nova,
    pub blow: Blow,
    pub thirst: Thirst,
    pub choose: Choice,
}
#[derive(Deserialize)]
pub struct Heat {
    pub radius: f32,
    pub interval: f32,
    pub flat: f32,
    pub fraction: f32,
}
#[derive(Deserialize)]
pub struct Forge {
    pub recover: f32,
    pub arena: f32,
    pub reach: f32,
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Rift {
    pub x: f32,
    pub z: f32,
    pub half_width: f32,
    pub length: f32,
    pub travel: f32,
}
#[derive(Deserialize)]
pub struct Bolide {
    pub delay: f32,
    pub radius: f32,
}
#[derive(Deserialize)]
pub struct Nova {
    pub radius: f32,
    pub travel: f32,
}
#[derive(Deserialize)]
pub struct Blow {
    pub stun: f32,
    pub knock: f32,
}
#[derive(Deserialize)]
pub struct Thirst {
    pub radius: f32,
    pub spd: f32,
    pub heal: f32,
}
#[derive(Deserialize)]
pub struct Choice {
    pub think: u32,
    pub recover: f32,
    pub hero: i32,
    pub far: f32,
    pub knot: f32,
    pub clear: f32,
}
