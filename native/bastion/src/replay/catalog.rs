//! Inspect the unqualified header before the worker decodes source-qualified unit and terrain keys.
use super::*;
use crate::{Catalog, Options, Preset, Spec};
use serde_json::{Value, json};
use std::{fs, path::Path};

#[derive(Deserialize)]
struct Start {
    #[serde(rename = "type")]
    kind: String,
    map: Option<String>,
}
#[derive(Deserialize)]
struct Header {
    version: u8,
    preset: Preset,
    land: Option<Spec>,
    until: u32,
    difficulty: f32,
    opening: Start,
}
impl Header {
    fn check(&self) -> Result<(), &'static str> {
        if self.version != persistence::VERSION {
            return Err("回放版本不符");
        }
        let custom = self.opening.map.as_deref() == Some(crate::world::CUSTOM);
        if custom && self.land.is_none() {
            return Err("回放未记录自定义地图的生成参数");
        }
        if !custom && self.land.is_some() {
            return Err("回放地图参数不符");
        }
        if self.until >= 100_000_000
            || !matches!(self.opening.kind.as_str(), "arena" | "expedition" | "trial" | "siege")
        {
            return Err("回放参数无效");
        }
        Ok(())
    }
    fn options(&self) -> Options {
        let p = &self.preset;
        Options {
            waves: Some(p.waves),
            first_wave: Some(p.first_wave),
            income_mul: Some(p.income_mul),
            zombie_hp: Some(p.zombie_hp),
            loot_rate: Some(p.loot_rate),
            horde: Some(p.horde),
            allies: Some(p.allies),
            endless: Some(p.endless),
        }
    }
}

impl Catalog {
    pub fn for_recording(data: &Path, mods: &Path, text: &str) -> Result<Self, String> {
        let header: Header = serde_json::from_str(text).map_err(|e| format!("回放预设无效 {e}"))?;
        header.check()?;
        let mut content = Self::configure(data, mods, &header.preset.key, header.options())?;
        persistence::check_header(&content.rules, text).map_err(|e| e.replace("存档", "回放"))?;
        if let Some(spec) = header.land {
            let land = Self::lay_out(&content.donors(), &spec)?;
            content = content.settle(std::sync::Arc::new(land))?;
        }
        Ok(content)
    }
}

fn inspect(path: &Path) -> Result<Value, &'static str> {
    let file = fs::File::open(path).map_err(|_| "回放无法读取")?;
    let header: Header = serde_json::from_reader(std::io::BufReader::new(file)).map_err(|_| "回放文件格式无效")?;
    header.check()?;
    let mut options = json!(header.options());
    if let Some(land) = header.land {
        options["land"] = json!(land)
    }
    Ok(json!({"rules":{"preset":header.preset.key,"options":options},"name":header.preset.name,
        "level":header.difficulty, "until":header.until,"kind":header.opening.kind,"map":header.opening.map}))
}
pub fn replay_info(path: &Path) -> String {
    inspect(path).unwrap_or_else(|error| json!({"error":error})).to_string()
}
