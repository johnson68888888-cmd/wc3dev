//! Offline replay uses exactly the same command parser, stock rows, pack order, terrain and standing trees.
use crate::{Catalog, Options, Preset, Session};
use serde::{Deserialize, de::IgnoredAny};
use std::{fs, path::Path};

#[derive(Deserialize)]
struct Forest(IgnoredAny, Vec<(f64, f64, f64, f64, f64, bool)>);
impl Session {
    pub fn from_bake(content: &Catalog, data: &Path) -> Result<Self, String> {
        let read = |name: &str| fs::read(data.join(name)).map_err(|e| format!("{name} {e}"));
        let Forest(_, crowns) =
            serde_json::from_slice(&read("forest.json")?).map_err(|e| format!("forest.json {e}"))?;
        let trunks = crowns.into_iter().filter(|t| !t.5).flat_map(|t| [t.0 as f32, t.2 as f32]).collect::<Vec<_>>();
        let bytes = read("terrain.bin")?;
        let (raw, pad) = bytes.as_chunks::<4>();
        if !pad.is_empty() {
            return Err("terrain.bin 高度数据格式错误".into());
        }
        let terrain = raw.iter().map(|b| f32::from_le_bytes(*b)).collect::<Vec<_>>();
        if terrain.iter().chain(&trunks).any(|v| !v.is_finite()) {
            return Err("地形坐标越界".into());
        }
        Ok(Self::new(content, &trunks, &terrain, data.into()))
    }
}
#[derive(Deserialize)]
struct Header {
    preset: Preset,
}
impl Catalog {
    pub fn for_recording(data: &Path, mods: &Path, text: &str) -> Result<Self, String> {
        let Header { preset: p } = serde_json::from_str(text).map_err(|e| format!("回放预设无效 {e}"))?;
        let options = Options {
            waves: Some(p.waves),
            first_wave: Some(p.first_wave),
            income_mul: Some(p.income_mul),
            zombie_hp: Some(p.zombie_hp),
            loot_rate: Some(p.loot_rate),
            horde: Some(p.horde),
            allies: Some(p.allies),
        };
        let content = Self::configure(data, mods, &p.key, options)?;
        crate::persistence::check_header(&content.rules, text).map_err(|e| e.replace("存档", "回放"))?;
        Ok(content)
    }
}
#[cfg(test)]
mod tests {
    use crate::{digest, tests::setup};
    use serde_json::json;
    #[test]
    fn trace_the_first_changed_phase_and_reject_the_mismatched_replay() {
        let (r, mut g) = setup();
        for _ in 0..54 {
            g.step(&r)
        }
        g.command(&r, r#"{"op":"skip"}"#).unwrap();
        for _ in 0..153 {
            g.step(&r)
        }
        let before = g.save();
        let good = g.recording().unwrap();
        let (a, ok) = g.reconstruct(&r, &good, Some(1..=100), |_| {}).unwrap();
        assert!(ok.is_none());
        assert_eq!(a.history.checks.iter().map(|x| x.step).collect::<Vec<_>>(), [100, 200]);
        let mut bad: serde_json::Value = serde_json::from_str(&good).unwrap();
        bad["orders"] = json!([]);
        let changed = bad.to_string();
        let err = g.replay(&r, &changed, |_| {}).unwrap_err();
        assert!(err.contains("100"), "{err}");
        assert_eq!(before, g.save());
        let (b, why) = g.reconstruct(&r, &changed, Some(1..=100), |_| {}).unwrap();
        let one = crate::Report::from_game(&a, None);
        let two = crate::Report::from_game(&b, why);
        let mismatch = two.compare(&one.csv).unwrap_err();
        assert!(mismatch.contains("55,inputs,"), "{mismatch}");
        assert!(matches!(two.mismatch,Some(e) if e.contains("100")));
        assert_eq!(digest::full(&a.s), digest::full(&g.s));
        println!("{err}  {mismatch}");
    }
    #[test]
    fn hashes_survive_saving_midway_and_check_trailing_input() {
        let (r, mut g) = setup();
        for _ in 0..135 {
            g.step(&r)
        }
        let save = g.save();
        let mut restore = crate::game::Sim::default();
        restore.load(&r, &save).unwrap();
        for _ in 0..85 {
            g.step(&r);
            restore.step(&r)
        }
        assert_eq!(g.history.checks.len(), 2);
        assert_eq!(g.recording(), restore.recording());
        g.command(&r, r#"{"op":"skip"}"#).unwrap();
        let mut data: serde_json::Value = serde_json::from_str(&g.recording().unwrap()).unwrap();
        data["orders"] = json!([]);
        let err = restore.replay(&r, &data.to_string(), |_| {}).unwrap_err();
        assert!(err.contains("220"), "{err}")
    }
}
