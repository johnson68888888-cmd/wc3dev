//! Compile resolved tables into game rules and the client catalog.
use super::*;
use serde_json::json;
const REQUIRED: &str = "climateMap stores war climate studies wild tide sky arcane doom legion champion \
        levels flight soldier burn distance income build zombie sleep storage ministry armor_k soft \
        matrix frontier siege colony rites muster outworks deputy dispatch legacy unsealed";
use crate::kinds::fixed::LANDS;

pub(super) fn parse<T: serde::de::DeserializeOwned>(v: &Value, row: &Row) -> Result<T, String> {
    serde_path_to_error::deserialize(v).map_err(|e| format!("{} {} {e}", row.file, row.data["key"]))
}
fn identity(row: &mut Value) {
    row["uid"] = row["key"].take();
    row["key"] = row["art"].take()
}
impl Tables {
    fn unit_spec(&self, row: &Row) -> Result<Value, String> {
        let mut v = row.data.clone();
        let delta = v.as_object_mut().unwrap().remove("siege").unwrap();
        let changes = delta.as_object().ok_or_else(|| format!("{} 演练覆盖必须是对象", row.file))?;
        if !changes.is_empty() {
            let mut drill = v.clone();
            extend(&mut drill, &delta);
            let mut full = drill.clone();
            full["siege"] = json!({});
            validate::spec(&Row { file: row.file.clone(), data: full }, true, &self.assets)?;
            v["simultaneous"] = drill;
        }
        let _: Spec = parse(&v, row)?;
        Ok(v)
    }
    fn actors(&self, root: &mut Value, keys: &Keys) -> Result<(), String> {
        let mut troops = Vec::new();
        let mut add = Vec::new();
        for id in &keys.units {
            let row = self.get("units", id)?;
            validate::spec(row, true, &self.assets)?;
            if let Some(k) = row.data.get("trainAt") {
                let site: Building = parse(k, row)?;
                add.push((site, id))
            }
            troops.push(self.unit_spec(row)?)
        }
        let mut sites = Vec::new();
        let mut designs = Vec::new();
        for id in &keys.buildings {
            let row = self.get("buildings", id)?;
            validate::spec(row, false, &self.assets)?;
            let mut v = row.data.clone();
            let mut levels = Vec::new();
            let diffs = v.as_object_mut().unwrap().remove("upgrades").unwrap();
            for delta in diffs.as_array().ok_or_else(|| format!("{} 无效升级行", row.file))? {
                if !delta.is_object() {
                    return Err(format!("{} 无效的升级行", row.file));
                }
                let mut spec = v.clone();
                extend(&mut spec, delta);
                let mut full = spec.clone();
                full["upgrades"] = json!([]);
                validate::spec(&Row { file: row.file.clone(), data: full }, false, &self.assets)?;
                let _: Spec = parse(&spec, row)?;
                levels.push(spec);
            }
            let _: Spec = parse(&v, row)?;
            sites.push(v);
            designs.push(Value::Array(levels))
        }
        for (site, id) in add {
            let train = sites[site.index()]["train"].as_array_mut().unwrap();
            if !train.iter().any(|v| v.as_str() == Some(id)) {
                train.push(json!(id))
            }
        }
        root["units"] = Value::Array(troops);
        root["buildings"] = Value::Array(sites);
        root["designs"] = Value::Array(designs);
        Ok(())
    }
    fn formation(&self) -> Result<Value, String> {
        let mut ids = vec![Value::Null; 14000];
        for (key, row) in self.listed("formation") {
            let _: UnitKind = parse(&row.data["key"], row)?;
            let positions: Vec<usize> = parse(&row.data["rows"], row)?;
            for i in positions {
                if i >= ids.len() || !ids[i].is_null() {
                    return Err(format!("{} 阵型位置无效 {i}", row.file));
                }
                ids[i] = json!(key)
            }
        }
        if ids.iter().any(Value::is_null) {
            return Err("core/formation.jsonl:1 缺少阵型".into());
        }
        Ok(Value::Array(ids))
    }
    fn matrix(&self, root: &mut Value) -> Result<(), String> {
        let mut matrix = vec![];
        for d in DamageKind::ALL {
            let a = DamageKind::BASE[d.index()];
            let mut row = vec![];
            for p in ArmorKind::ALL {
                let b = ArmorKind::BASE[p.index()];
                let scale = root["matrix"][a][b].as_f64().filter(|v| (0.0..=100.0).contains(v)).ok_or_else(|| {
                    format!("{} 缺少伤害倍率 {a}/{b}", self.get("rules", "core:matrix").unwrap().file)
                })?;
                row.push(scale)
            }
            matrix.push(row)
        }
        root["matrix"] = json!(matrix);
        Ok(())
    }
    fn waves(&self, root: &mut Value) -> Result<(), String> {
        let curve = self.get("waves", "core:curve")?;
        validate::curve(curve)?;
        root["wave"] = curve.data.clone();
        let mut schedules = BTreeMap::new();
        for (key, row) in self.listed("waves") {
            if key == "core:curve" {
                continue;
            }
            let plan: crate::rules::WavePlan = parse(&row.data, row)?;
            if crate::war::lord(plan.unit) || crate::model::is_hero(plan.unit) || plan.unit == UnitKind::GHOUL {
                return Err(format!("{} 波次只能使用独立作战的单位", row.file));
            }
            if !(1..=1000).contains(&plan.number)
                || !(1..=32000).contains(&plan.count)
                || !(0.05..=3000.).contains(&plan.spread)
                || schedules.insert(plan.number, row.data.clone()).is_some()
            {
                return Err(format!("{} 波次重复或数值越界", row.file));
            }
        }
        root["plans"] = json!(schedules);
        Ok(())
    }
    fn project(&self, root: &mut Value, r: &Rules) {
        // Draw-packet handles are private to this loaded catalog. Authored rows and saves always keep source keys.
        for (i, v) in root["units"].as_array_mut().unwrap().iter_mut().enumerate() {
            identity(v);
            v["needs"] = json!(r.units[UnitKind::at(i)].needs);
            for field in ["simultaneous", "hero", "lord", "drill"] {
                v.as_object_mut().unwrap().remove(field);
            }
        }
        for (i, v) in root["buildings"].as_array_mut().unwrap().iter_mut().enumerate() {
            let d = &r.buildings[Building::at(i)];
            identity(v);
            v["train"] = json!(d.train);
            v["needs"] = json!(d.needs);
        }
        for (i, levels) in root["designs"].as_array_mut().unwrap().iter_mut().enumerate() {
            for (j, v) in levels.as_array_mut().unwrap().iter_mut().enumerate() {
                let d = &r.designs[Building::at(i)][j];
                identity(v);
                v["train"] = json!(d.train);
                v["needs"] = json!(d.needs)
            }
        }
        for (i, d) in r.studies.subjects.iter().enumerate() {
            root["studies"]["subjects"][i]["place"] = json!(d.place)
        }
        root["legacy"]["grades"] = json!((0..=100).map(|n| r.legacy.score.grade(n)).collect::<Vec<_>>());
        for (i, level) in r.levels.iter().enumerate() {
            root["levels"][i]["hell"] = json!(level.v >= crate::waves::HELL);
        }
        root["unsealed"]["hell"]["father"] = json!(r.unsealed.hell.father.index());
        root["unsealed"]["hell"]["emperor"] = json!(r.unsealed.hell.emperor.index());
        for (i, lair) in r.unsealed.seal.sites.iter().enumerate() {
            root["unsealed"]["seal"]["sites"][i]["site"] = json!(lair.site.index());
            root["unsealed"]["seal"]["sites"][i]["unit"] = json!(UnitKind::LORDS[i].index());
        }
        root["war"].as_object_mut().unwrap().remove("lineup");
        root["sources"] = json!(r.keys.sources);
    }
    fn map_rows(&self) -> Result<Value, String> {
        let mut maps = vec![];
        for k in LANDS {
            let row = self.get("maps", k)?;
            let map: crate::world::defs::Entry = parse(&row.data, row)?;
            if !map.has_towns() {
                return Err(format!("{} 出生点数量、坐标或间距无效", row.file));
            }
            maps.push(row.data.clone())
        }
        maps.extend(self.land.iter().map(|l| l.row.clone()));
        Ok(Value::Array(maps))
    }
    fn modes(&self, root: &mut Value) -> Result<(), String> {
        self.get("modes", "core:defense")?;
        for (key, row) in self.listed("modes") {
            let mut mode: crate::seats::Mode = parse(&row.data, row)?;
            mode.validate().map_err(|e| format!("{} {e}", row.file))?;
            if key == "core:defense" {
                root["mode"] = json!(mode);
            }
        }
        Ok(())
    }
    fn compile(&self, keys: &Arc<Keys>) -> Result<(Rules, Value), String> {
        let mut root = json!({});
        for k in REQUIRED.split_whitespace() {
            let row = self.get("rules", &format!("core:{k}"))?;
            root[k] = row.data["value"].clone()
        }
        self.modes(&mut root)?;
        let profile = keys.profile.as_ref().expect("bound preset");
        root["preset"] = json!(profile);
        root["first"] = json!(profile.day_cycle.map_or(profile.first_wave, |c| c.day));
        root["gap"] = json!(profile.day_cycle.map_or(profile.wave_gap, |c| c.day + c.night));
        root["waves"] = json!(profile.waves);
        self.actors(&mut root, keys)?;
        self.matrix(&mut root)?;
        self.roles(&mut root, keys)?;
        self.waves(&mut root)?;
        let war = self.get("rules", "core:war")?;
        root.get_mut("war")
            .and_then(Value::as_object_mut)
            .ok_or_else(|| format!("{} 缺少五灾配置", war.file))?
            .insert("lineup".into(), self.formation()?);
        root["maps"] = self.map_rows()?;
        let mut r: Rules = serde_path_to_error::deserialize(&root).map_err(|e| {
            let path = e.path().to_string();
            let field = path.split(['.', '[']).next().unwrap_or("");
            let source = if field == "wave" {
                self.get("waves", "core:curve")
            } else {
                self.get("rules", &format!("core:{field}"))
            };
            format!("{} {e}", source.map_or("core/rules.jsonl:1", |v| &v.file))
        })?;
        r.keys = keys.clone();
        if let Some(land) = &self.land {
            r.maps.last_mut().unwrap().made = Some(land.clone())
        }
        r.configure_profile();
        r.measure_bodies();
        root["climate"]["night"]["len"] = json!(r.climate.night.len);
        r.verify().map_err(|e| format!("{} {e}", self.get("rules", "core:stores").unwrap().file))?;
        self.references(&r)?;
        Ok((r, root))
    }
    pub(super) fn resolve(&self, selected: Option<profile::Preset>) -> Result<Catalog, String> {
        let presets = self.profiles()?;
        let keys = self.keys(selected.unwrap_or_else(|| presets["core:standard"].clone()))?;
        let (rules, mut screen) = keys.using(|| self.compile(&keys))?;
        self.project(&mut screen, &rules);
        screen["presets"] = json!(presets.values().collect::<Vec<_>>());
        Ok(Catalog {
            presets,
            rules: Arc::new(rules),
            screen: screen.to_string(),
            notices: vec![],
            assets: self.assets.clone(),
            tables: Tables::default(),
        })
    }
}
