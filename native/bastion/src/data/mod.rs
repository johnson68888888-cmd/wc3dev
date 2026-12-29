//! Atomic, ordered overlays. Every proposed source, including the base, passes the same validation.
mod build;
#[cfg(test)]
mod games;
#[cfg(test)]
mod parity;
pub mod profile;
mod references;
mod roles;
mod source;
#[cfg(test)]
mod tests;
mod validate;
use crate::kinds::fixed::LANDS;
use crate::world::forge::{self, Land};
use crate::{
    kinds::{ArmorKind, Building, DamageKind, Keys, Source, UnitKind},
    model::{Rules, Spec},
};
use serde_json::Value;
use source::{Layer, Row};
use std::{collections::BTreeMap, path::Path, sync::Arc};
type Rows = BTreeMap<(String, String), Row>;
type Assets = BTreeMap<String, Arc<[u8]>>;
pub struct Catalog {
    pub(crate) rules: Arc<Rules>,
    pub screen: String,
    pub presets: BTreeMap<String, profile::Preset>,
    pub notices: Vec<String>,
    assets: Assets,
    tables: Tables,
}
#[derive(Clone, Default)]
struct Tables {
    land: Option<Arc<Land>>,
    rows: Rows,
    sources: Vec<Source>,
    assets: Assets,
}
impl Catalog {
    pub fn image(&self, key: &str) -> &[u8] {
        self.assets.get(key).map_or(&[], AsRef::as_ref)
    }
    pub fn load(root: &Path, mods: &Path) -> Result<Self, String> {
        Self::configure(root, mods, "core:standard", profile::Options::default())
    }
    pub fn configure(root: &Path, mods: &Path, preset: &str, options: profile::Options) -> Result<Self, String> {
        let core = source::load(root, "core")?;
        let (mut data, mut result) = Tables::default().apply(core)?;
        let mut notes = Vec::new();
        let active = source::active(mods).unwrap_or_else(|e| {
            notes.push(e);
            vec![]
        });
        for id in active {
            let attempt = source::load(mods, &id).and_then(|layer| data.apply(layer));
            match attempt {
                Ok((next, game)) => {
                    data = next;
                    result = game
                }
                Err(message) => notes.push(format!("已跳过模组 {id}  {message}")),
            }
        }
        let profile = result.presets.get(preset).ok_or_else(|| format!("未知世界预设 {preset}"))?.with(options)?;
        if Some(&profile) != result.rules.keys.profile.as_ref() {
            result = data.resolve(Some(profile))?;
        }
        result.notices = notes;
        result.tables = data;
        Ok(result)
    }
    /// The authored battlefields, which lend a new one their landmarks.
    pub fn donors(&self) -> Vec<Value> {
        LANDS.iter().filter_map(|k| self.tables.get("maps", k).ok()).map(|row| row.data.clone()).collect()
    }
    pub fn land(&self) -> Option<Arc<Land>> {
        self.tables.land.clone()
    }
    pub fn lay_out(donors: &[Value], spec: &forge::Spec) -> Result<Land, String> {
        forge::forge(spec, donors)
    }
    pub fn draw(&self, scene: &crate::deeds::Scene, back: f32, ink: &mut crate::deeds::show::Ink) {
        scene.draw(&self.rules, back, ink)
    }
    /// The same for the forge. Returns the hardest blow since the last picture: x, z, power.
    pub fn blaze(
        &self,
        scene: &crate::deeds::Scene,
        back: f32,
        dt: f32,
        s: &mut crate::deeds::show::storm::Storm,
    ) -> [f32; 3] {
        let lag = back * crate::model::DT;
        s.time = scene.step as f32 * crate::model::DT - lag;
        let felt = crate::deeds::show::forge::draw(s, &scene.stage, scene.step, &self.rules.sky, lag, dt);
        crate::deeds::show::arcane::draw(s, &scene.court, scene.step, &self.rules.arcane, lag);
        let houses = std::mem::take(&mut s.houses);
        crate::deeds::show::arcane::halls::draw(s, &houses);
        s.houses = houses;
        crate::deeds::show::doom::draw(s, &scene.doom, scene.step, lag);
        if s.jolt[2] > felt[2] { s.jolt } else { felt }
    }
    /// The great moves that the client's skill library paints.
    pub fn lent(&self, scene: &crate::deeds::Scene, back: f32) -> Vec<crate::deeds::show::arcane::lent::Row> {
        let lag = back * crate::model::DT;
        crate::deeds::show::arcane::lent::lent(&scene.court, scene.step, &self.rules.arcane, lag)
    }
    /// The same for the horde camp.
    pub fn raid(&self, scene: &crate::deeds::Scene, back: f32, k: &mut crate::deeds::show::horde::Kit) {
        crate::deeds::show::horde::draw(k, &scene.camp, scene.step, &self.rules.legion, back)
    }
    /// The same rules with one more battlefield, listed last.
    pub fn settle(mut self, land: Arc<Land>) -> Result<Self, String> {
        self.tables.land = Some(land);
        let mut next = self.tables.resolve(self.rules.keys.profile.clone())?;
        next.notices = self.notices;
        next.tables = self.tables;
        Ok(next)
    }
}
fn extend(base: &mut Value, patch: &Value) {
    if let (Some(to), Some(from)) = (base.as_object_mut(), patch.as_object()) {
        for (k, v) in from {
            if let Some(prev) = to.get_mut(k) {
                extend(prev, v)
            } else {
                to.insert(k.clone(), v.clone());
            }
        }
    } else {
        *base = patch.clone()
    }
}
impl Tables {
    fn get(&self, table: &str, key: &str) -> Result<&Row, String> {
        self.rows.get(&(table.into(), key.into())).ok_or_else(|| format!("core/{table}.jsonl:1 缺少 {key}"))
    }
    fn listed<'a>(&'a self, table: &'a str) -> impl Iterator<Item = (&'a str, &'a Row)> {
        self.rows.iter().filter(move |((t, _), _)| t == table).map(|((_, k), row)| (k.as_str(), row))
    }
    fn apply(&self, layer: Layer) -> Result<(Self, Catalog), String> {
        let source = &layer.source.key;
        if self.sources.iter().any(|v| &v.key == source) {
            return Err(format!("{source}/manifest.json:1 来源重复"));
        }
        let mut next = self.clone();
        next.assets.extend(layer.assets);
        for ((t, k), mut row) in layer.rows {
            let existing = self.rows.get(&(t.clone(), k.clone()));
            let new = existing.is_none();
            if new && k.split_once(':').unwrap().0 != source {
                return Err(format!("{} 新行 {k} 必须使用来源 {source}", row.file));
            }
            let parent = if let Some(x) = row.data.as_object_mut().unwrap().remove("extends") {
                if !new || !matches!(t.as_str(), "units" | "buildings" | "presets") {
                    return Err(format!("{} 无法继承", row.file));
                }
                let id = x.as_str().ok_or_else(|| format!("{} extends 必须是 key", row.file))?;
                Some(self.get(&t, id).map_err(|_| format!("{} 无效继承 {id}", row.file))?)
            } else {
                existing
            };
            if !self.sources.is_empty() {
                validate::patch(&t, &row, parent)?;
            }
            if let Some(parent) = parent {
                let mut data = parent.data.clone();
                extend(&mut data, &row.data);
                row.data = data;
            }
            next.rows.insert((t, k), row);
        }
        next.sources.push(layer.source);
        let game = next.resolve(None)?;
        Ok((next, game))
    }
    fn keys(&self, profile: profile::Preset) -> Result<Arc<Keys>, String> {
        let mut ids = Keys { sources: self.sources.clone(), profile: Some(profile), ..Keys::default() };
        for (t, list) in [("units", &mut ids.units), ("buildings", &mut ids.buildings)] {
            for k in list.iter() {
                self.get(t, k)?;
            }
            for (k, row) in self.listed(t) {
                if list.iter().any(|v| v == k) {
                    continue;
                }
                if list.len() >= 4096 {
                    return Err(format!("{} {t} 数量过多", row.file));
                }
                list.push(k.to_owned())
            }
        }
        Ok(Arc::new(ids))
    }
}
