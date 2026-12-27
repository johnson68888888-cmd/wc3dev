//! Layouts use the same sorted data arrays as the offline generator.
use crate::model::P;
use serde::{Deserialize, Serialize};
#[derive(Deserialize)]
pub struct Entry {
    pub layer: crate::frontier::defs::Layer,
    #[serde(default)]
    pub sides: Vec<usize>,
    pub n: usize,
    pub id: String,
    pub home: P,
    pub starts: Vec<P>,
    pub map: Description,
    pub trunks: usize,
    /// Set for a land laid out in this session, which has no file.
    #[serde(skip)]
    pub made: Option<std::sync::Arc<super::forge::Land>>,
}
#[derive(Deserialize)]
pub struct Description {
    pub seed: u32,
    pub biome: String,
    pub spawn: String,
}
#[derive(Serialize, Deserialize, Clone, Copy, PartialEq)]
pub struct Expedition {
    #[serde(with = "crate::kinds::fixed::lands")]
    pub key: usize,
    pub n: usize,
    pub seed: u32,
    pub cold: bool,
    pub fog: bool,
    pub sky: usize,
}
#[derive(Deserialize)]
pub struct Clime {
    pub weather: [Weather; 4],
    pub cold: f32,
    pub edge: Band,
    pub jitter: f32,
    pub height: Height,
    pub vision: Sight,
}
#[derive(Deserialize, Clone, Copy)]
pub struct Height {
    pub diff: f32,
    pub bonus: f32,
    pub penalty: f32,
}
#[derive(Deserialize, Clone, Copy)]
pub struct Band {
    pub inner: f32,
    pub outer: f32,
    pub side: f32,
    pub far: f32,
}
#[derive(Deserialize, Clone, Copy)]
#[serde(rename_all = "camelCase")]
pub struct Sight {
    pub cell: usize,
    pub step: u32,
    pub fire_light: f32,
}
#[derive(Deserialize, Clone, Copy)]
#[serde(rename_all = "camelCase")]
pub struct Weather {
    pub z_spd: f32,
    pub s_spd: f32,
    pub sight: f32,
    pub z_see: f32,
    pub fire_spread: f32,
    pub fire_heat: f32,
    pub fire_burn: f32,
}
impl Entry {
    pub fn has_towns(&self) -> bool {
        (3..=8).contains(&self.starts.len())
            && self
                .starts
                .iter()
                .enumerate()
                .all(|(i, &p)| p.in_grid(self.n) && self.starts[..i].iter().all(|q| q.dist2(p) >= 56. * 56.))
    }
    pub fn trip(&self, key: usize, fog: bool, sky: usize) -> Expedition {
        Expedition { key, n: self.n, seed: self.map.seed, cold: self.map.biome == "snow", fog, sky }
    }
}
impl Expedition {
    pub fn matches(&self, d: &Entry) -> bool {
        self.n == d.n && self.seed == d.map.seed && self.cold == (d.map.biome == "snow") && self.sky < 4
    }
}
