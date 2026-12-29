//! The horde's lasting wounds, cries and passive effects.
use super::*;
#[derive(Clone, Deserialize)]
pub struct Sunder {
    pub most: f32,
    pub time: f32,
}
#[derive(Clone, Deserialize)]
pub struct Pool {
    pub ticks: u32,
    pub every: f32,
    pub r: f32,
}
#[derive(Clone, Deserialize)]
pub struct Ail {
    pub sunder: Sunder,
    /// Share of the pace left to somebody bound.
    pub bind: f32,
    pub pool: Pool,
}
#[derive(Clone, Deserialize)]
pub struct Howl {
    pub pace: f32,
    pub time: f32,
}
#[derive(Clone, Deserialize)]
pub struct Cry {
    pub r: f32,
    pub amount: f32,
    pub push: f32,
}
#[derive(Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Passive {
    pub low: f32,
    pub hide: f32,
    pub scent: f32,
    pub howl: Howl,
    pub cry: Cry,
    pub bleed_time: f32,
}
#[derive(Clone, Deserialize)]
pub struct Blades {
    pub leave: Vec<f32>,
    pub speed: f32,
    pub reach: f32,
}
