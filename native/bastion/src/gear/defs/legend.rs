//! Legendary equipment, artifacts and miracle tables.
use super::*;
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
