//! Native world settings. A complete preset is required even when a match overrides no values.
use super::*;
use crate::math;
use serde::{Deserialize, Serialize};
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Horde {
    Auto,
    Off,
    Commander,
    Full,
}
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Density {
    Sparse,
    Normal,
    Dense,
    Lush,
}
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Spread {
    Off,
    Low,
    Normal,
}
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Cycle {
    pub day: u32,
    pub night: u32,
}
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields, rename_all = "camelCase")]
pub struct Preset {
    pub key: String,
    pub name: String,
    pub waves: u32,
    pub first_wave: u32,
    pub income_mul: f32,
    pub zombie_hp: f32,
    pub loot_rate: f32,
    pub horde: Horde,
    pub allies: bool,
    pub wave_gap: u32,
    pub night_len: f32,
    pub wood_per_tree: u16,
    pub start_gold: i32,
    pub start_wood: i32,
    pub terr_mul: f32,
    pub build_speed: f32,
    pub fire_spread: Spread,
    pub start_rangers: usize,
    pub camp_mul: f32,
    pub hero_xp_mul: f32,
    pub endless: bool,
    pub day_cycle: Option<Cycle>,
    pub trees: Density,
}
/// The only seven player-adjustable rule values. Mode switches stay outside this group.
#[derive(Default, Debug, Clone, Serialize, Deserialize)]
#[serde(default, deny_unknown_fields, rename_all = "camelCase")]
pub struct Options {
    pub waves: Option<u32>,
    pub first_wave: Option<u32>,
    pub income_mul: Option<f32>,
    pub zombie_hp: Option<f32>,
    pub loot_rate: Option<f32>,
    pub horde: Option<Horde>,
    pub allies: Option<bool>,
}
impl Preset {
    pub fn with(&self, o: Options) -> Result<Self, String> {
        let mut result = self.clone();
        macro_rules! patch{($($k:ident),+)=>{$(if let Some(v)=o.$k{result.$k=v;})+};}
        patch!(waves, first_wave, income_mul, zombie_hp, loot_rate, horde, allies);
        result.validate()?;
        Ok(result)
    }
    fn validate(&self) -> Result<(), String> {
        let invalid = |k: &str| format!("{} 的 {k} 越界", self.key);
        if self.name.is_empty() || self.name.len() > 120 {
            return Err(invalid("name"));
        }
        for (k, n, start, end) in [
            ("waves", self.waves, 1, 1000),
            ("firstWave", self.first_wave, 1, 7200),
            ("waveGap", self.wave_gap, 1, 7200),
            ("startRangers", self.start_rangers as u32, 1, 1000),
        ] {
            if !(start..=end).contains(&n) {
                return Err(invalid(k));
            }
        }
        if self.start_rangers > 1000
            || !(0..=1_000_000).contains(&self.start_gold)
            || !(0..=1_000_000).contains(&self.start_wood)
        {
            return Err(invalid("开局资源"));
        }
        for (k, v) in [
            ("incomeMul", self.income_mul),
            ("zombieHp", self.zombie_hp),
            ("lootRate", self.loot_rate),
            ("nightLen", self.night_len),
            ("buildSpeed", self.build_speed),
            ("campMul", self.camp_mul),
            ("heroXpMul", self.hero_xp_mul),
        ] {
            if !(0.01..=100.).contains(&v) {
                return Err(invalid(k));
            }
        }
        if !(0. ..=100.).contains(&self.terr_mul) {
            return Err(invalid("terrMul"));
        }
        if let Some(c) = self.day_cycle
            && (!(30..=600).contains(&c.day) || !(30..=600).contains(&c.night))
        {
            return Err(invalid("dayCycle"));
        }
        Ok(())
    }
}
impl Tables {
    pub(super) fn profiles(&self) -> Result<BTreeMap<String, Preset>, String> {
        for name in ["core:standard", "core:builder", "core:arcade", "core:hardcore"] {
            self.get("presets", name)?;
        }
        self.listed("presets")
            .map(|(id, row)| {
                if row.data.get("dayCycle").is_none() {
                    return Err(format!("{} 缺少 dayCycle", row.file));
                }
                let p: Preset = build::parse(&row.data, row)?;
                p.validate().map_err(|e| format!("{} {e}", row.file))?;
                Ok((id.to_owned(), p))
            })
            .collect()
    }
}

impl Preset {
    pub fn stock(&self) -> u16 {
        if self.wood_per_tree == 0 { u16::MAX } else { self.wood_per_tree }
    }
    pub fn build_ticks(&self, seconds: f32) -> u32 {
        crate::model::ticks(seconds / self.build_speed).max(1)
    }
    pub fn zone(&self, normal: f32) -> f32 {
        if self.terr_mul == 0. { f32::INFINITY } else { math::square(normal * self.terr_mul) }
    }
}
impl Rules {
    pub fn configure_profile(&mut self) {
        let p = &self.preset;
        self.climate.night.len = p.day_cycle.map_or(self.climate.night.len * p.night_len, |c| c.night as f32);
        let factor = match p.fire_spread {
            Spread::Off => 0.,
            Spread::Low => 0.4,
            Spread::Normal => 1.,
        };
        self.climate.fire.spread *= factor;
        self.climate.ember.odds *= factor;
        self.build.heat_rate *= factor;
    }
    pub fn final_wave(&self, n: u32) -> bool {
        !self.preset.endless && n >= self.waves
    }
}
