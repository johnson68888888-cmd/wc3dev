//! Check data packs, inherited rows and rejection of invalid changes.
use super::*;
use crate::game::Sim;
use serde_json::json;
use std::{fs, path::PathBuf};
struct Folder(PathBuf);
impl Folder {
    fn new(case: &str) -> Self {
        let path = PathBuf::from(format!("target/catalog-{case}-{}", std::process::id()));
        fs::create_dir(&path).unwrap();
        Self(path)
    }
    fn put(&self, file: &str, bytes: impl AsRef<[u8]>) {
        let p = self.0.join(file);
        fs::create_dir_all(p.parent().unwrap()).unwrap();
        fs::write(p, bytes).unwrap()
    }
    fn game(&self) -> Catalog {
        Catalog::load(Path::new("data"), &self.0).unwrap()
    }
    fn mod_list(&self, ids: &[&str]) {
        self.put("active.json", json!(ids).to_string());
        for id in ids {
            self.put(&format!("{id}/manifest.json"), json!({"key":id,"version":"1"}).to_string())
        }
    }
}
impl Drop for Folder {
    fn drop(&mut self) {
        let _ = fs::remove_dir_all(&self.0);
    }
}
fn unit(r: &Rules, key: &str) -> UnitKind {
    r.keys.using(|| serde_json::from_value(json!(key))).unwrap()
}
fn advance(g: &mut Sim, r: &Rules, n: u32) {
    for _ in 0..n {
        g.step(r)
    }
}
#[test]
fn example_adds_a_trainable_unit_and_rolls_back_the_whole_bad_source() {
    let c = Catalog::load(Path::new("data"), Path::new("examples/mods")).unwrap();
    assert_eq!(c.notices.len(), 1, "{:?}", c.notices);
    assert!(c.notices[0].contains("units.jsonl:2") && c.notices[0].contains("wrong:missing"));
    let r = &c.rules;
    assert_eq!(r.keys.sources.len(), 2);
    assert_eq!(r.keys.sources[1].key, "watch");
    assert_eq!(r.units[UnitKind::RANGER].hp, 135.);
    let k = unit(r, "watch:guard");
    assert_eq!(r.units[k].hp, 155.);
    assert!(r.buildings[Building::BARRACKS].train.contains(&k));
    let mut g = Sim::default();
    g.start(r, 3, 1., false);
    g.command(r, r#"{"op":"build","k":"core:barracks","p":[6,1]}"#).unwrap();
    advance(&mut g, r, 240);
    g.command(r, r#"{"op":"train","k":"watch:guard"}"#).unwrap();
    advance(&mut g, r, 140);
    assert!(g.s.units.iter().any(|u| u.k == k && u.max == 155.));
    let saved = g.save();
    assert!(saved.contains("watch:guard") && saved.contains("core:cc"));
    let mut other = Sim::default();
    other.load(r, &saved).unwrap();
    assert_eq!(other.save(), saved);
    let empty = Folder::new("empty");
    let base = empty.game();
    assert!(other.load(&base.rules, &saved).unwrap_err().contains("模组"));
    let recording = g.recording().unwrap();
    assert!(recording.contains("watch:guard"));
    assert!(other.replay(&base.rules, &recording, |_| {}).unwrap_err().contains("模组"));
    let mut replay = Sim::default();
    replay.replay(r, &recording, |_| {}).unwrap();
    assert_eq!(crate::digest::full(&replay.s), crate::digest::full(&g.s));
    for field in ["key", "hash", "version"] {
        let mut bad: Value = serde_json::from_str(&saved).unwrap();
        bad["sources"][1][field] = json!("changed");
        assert!(other.load(r, &bad.to_string()).unwrap_err().contains("模组"));
        let mut changed: Value = serde_json::from_str(&recording).unwrap();
        changed["sources"][1][field] = json!("changed");
        assert!(other.replay(r, &changed.to_string(), |_| {}).unwrap_err().contains("模组"));
    }
    assert_eq!(other.save(), saved);
}
#[test]
fn reordered_base_rows_preserve_ids_source_digest_and_campaign() {
    let dir = Folder::new("reverse");
    for entry in fs::read_dir("data/core").unwrap() {
        let f = entry.unwrap();
        let data = fs::read_to_string(f.path()).unwrap();
        dir.put(
            &format!("core/{}", f.file_name().to_str().unwrap()),
            data.lines().rev().collect::<Vec<_>>().join("\n"),
        );
    }
    let base = dir.game();
    let reversed = Catalog::load(&dir.0, &dir.0.join("mods")).unwrap();
    assert_eq!(base.rules.keys.sources, reversed.rules.keys.sources);
    assert_eq!(base.screen, reversed.screen);
    let init = |r: &Rules| {
        let mut g = Sim::default();
        g.start(r, 7, 1., false);
        g.command(r, r#"{"op":"skip"}"#).unwrap();
        advance(&mut g, r, 200);
        g.save()
    };
    assert_eq!(init(&base.rules), init(&reversed.rules));
}
#[test]
fn required_base_rows_fields_and_references_are_checked() {
    for case in ["missing", "field", "link", "miscast", "health", "spell", "duplicate"] {
        let mut base = source::load(Path::new("data"), "core").unwrap();
        let id = ("units".into(), "core:ranger-unit".into());
        match case {
            "missing" => {
                base.rows.remove(&id);
            }
            "field" => {
                base.rows.get_mut(&id).unwrap().data.as_object_mut().unwrap().remove("mana");
            }
            "link" => base.rows.get_mut(&id).unwrap().data["needs"] = json!(["core:absent"]),
            "miscast" => base.rows.get_mut(&id).unwrap().data["attack"] = json!("core:light"),
            "health" => base.rows.get_mut(&id).unwrap().data["hp"] = json!(-2),
            "spell" => {
                base.rows.get_mut(&("units".into(), "core:ranger".into())).unwrap().data["hero"]["skills"] = json!([])
            }
            _ => {
                let matrix = &mut base.rows.get_mut(&("rules".into(), "core:matrix".into())).unwrap().data;
                matrix["value"]["core:normal"]["core:hero"] = Value::Null
            }
        }
        let msg = Tables::default().apply(base).err().expect(case);
        assert!(msg.contains(".jsonl:"), "{msg}");
    }
}
#[test]
fn later_layers_override_in_list_order_including_buildings_waves_and_rules() {
    let dir = Folder::new("ordered");
    dir.mod_list(&["x", "a"]);
    dir.put("x/units.jsonl", r#"{"key":"core:ranger-unit","hp":210}"#);
    dir.put("x/buildings.jsonl", r#"{"key":"x:home","extends":"core:house","name":"宅邸","pop":15}"#);
    dir.put("x/waves.jsonl", r#"{"key":"x:first","unit":"core:runner","count":21,"number":1,"spread":8}"#);
    dir.put("a/units.jsonl", r#"{"key":"core:ranger-unit","hp":220}"#);
    dir.put("a/buildings.jsonl", r#"{"key":"x:home","pop":22}"#);
    dir.put("a/rules.jsonl", r#"{"key":"core:income","value":6}"#);
    dir.put("a/waves.jsonl", r#"{"key":"x:first","count":30}"#);
    let c = dir.game();
    assert!(c.notices.is_empty(), "{:?}", c.notices);
    let r = &c.rules;
    let home: Building = r.keys.using(|| serde_json::from_value(json!("x:home"))).unwrap();
    assert_eq!(r.buildings[home].pop, 22);
    assert_eq!(r.units[UnitKind::RANGER].hp, 220.);
    assert_eq!(r.income, 6);
    assert_eq!(r.plans[&1].count, 30);
    let mut g = Sim::default();
    g.start(r, 7, 1., false);
    g.command(r, r#"{"op":"skip"}"#).unwrap();
    g.step(r);
    assert_eq!(g.s.waves[0].count, 30);
    assert_eq!(g.s.units.last().unwrap().k, UnitKind::RUNNER);
}
#[test]
fn unsafe_files_bad_values_and_unknown_effects_are_skipped() {
    let dir = Folder::new("reject");
    let cases = [
        ("units.jsonl", r#"{"key":"core:priest","skill":"z:arbitrary"}"#),
        ("units.jsonl", r#"{"key":"core:priest","hp":1,"hp":2}"#),
        ("units.jsonl", "{\"key\":\"core:priest\"}\n{\"key\":\"core:priest\"}"),
        ("units.jsonl", r#"{"key":"core:priest","texture":"../other"}"#),
        ("units.jsonl", r#"{"key":"core:priest","model":"bad.gd"}"#),
        ("units.jsonl", r#"{"key":"core:priest","mana":-10}"#),
        ("units.jsonl", r#"{"key":"wrong:source","extends":"core:priest"}"#),
        ("buildings.jsonl", r#"{"key":"core:cc","saw":[0,0,0,1]}"#),
        ("waves.jsonl", r#"{"key":"core:curve","spread":{"base":0.00001}}"#),
        ("rules.jsonl", r#"{"key":"core:income","value":0}"#),
        ("rules.jsonl", r#"{"key":"core:champion","value":{"spells":[]}}"#),
        ("assets/patch.png", "not a png"),
        ("mod.gd", ""),
        ("mod.tscn", ""),
        ("mod.dll", ""),
        ("mod.pck", ""),
        ("units.jsonl", "{"),
    ];
    let ids: Vec<_> = (0..cases.len()).map(|i| format!("bad{i}")).collect();
    dir.mod_list(&ids.iter().map(String::as_str).collect::<Vec<_>>());
    for (id, (file, body)) in ids.iter().zip(cases) {
        dir.put(&format!("{id}/{file}"), body)
    }
    let c = dir.game();
    assert_eq!(c.notices.len(), cases.len(), "{:?}", c.notices);
    for (msg, (file, _)) in c.notices.iter().zip(cases) {
        assert!(msg.contains(&format!("{}:", file.rsplit('/').next().unwrap())), "{msg}");
    }
    assert_eq!(c.rules.keys.sources.len(), 1);
    dir.put("active.json", r#"["../core","a/b","a\\b","C:root",".."]"#);
    assert_eq!(dir.game().notices.len(), 5);
}
#[test]
fn texture_bytes_are_checked_before_becoming_visible() {
    let dir = Folder::new("png");
    dir.mod_list(&["colors"]);
    let mut buf = vec![];
    {
        let mut png = png::Encoder::new(&mut buf, 1, 1);
        png.set_color(png::ColorType::Rgb);
        png.write_header().unwrap().write_image_data(&[2, 5, 90]).unwrap();
    }
    dir.put("colors/assets/blue.png", &buf);
    dir.put("colors/units.jsonl", r#"{"key":"core:ranger-unit","texture":"colors:blue"}"#);
    let c = dir.game();
    assert!(c.notices.is_empty(), "{:?}", c.notices);
    assert_eq!(c.image("colors:blue"), buf);
    assert_eq!(c.image("../other.png"), &[] as &[u8]);
}

#[test]
fn four_presets_are_complete_and_seven_rules_and_endless_have_player_overrides() {
    let dir = Folder::new("profiles");
    let c = dir.game();
    assert_eq!(c.presets.len(), 4);
    for (name, expected) in [
        ("standard", [9., 120., 110., 300., 180., 4., 1., 1., 1., 1., 1., 1., 1., 0.]),
        ("builder", [9., 300., 210., 500., 300., 6., 1.5, 2., 1.5, 1., 1., 1., 1., 0.]),
        ("arcade", [9., 180., 110., 1000., 600., 8., 2., 0., 2., 2., 2., 0.75, 2., 0.]),
        ("hardcore", [12., 90., 90., 150., 100., 2., 0.75, 1., 1., 1.5, 1., 1.5, 1., 30.]),
    ] {
        let p = &c.presets[&format!("core:{name}")];
        assert_eq!(
            [
                p.waves as f32,
                p.first_wave as f32,
                p.wave_gap as f32,
                p.start_gold as f32,
                p.start_wood as f32,
                p.start_rangers as f32,
                p.income_mul,
                p.terr_mul,
                p.build_speed,
                p.camp_mul,
                p.hero_xp_mul,
                p.zombie_hp,
                p.loot_rate,
                p.wood_per_tree as f32
            ],
            expected
        );
        assert!(!p.allies && !p.endless && p.day_cycle.is_none());
        assert_eq!(p.horde, profile::Horde::Auto);
        assert_eq!(p.night_len, 1.);
    }
    let keys = serde_json::to_value(profile::Options::default()).unwrap();
    assert_eq!(keys.as_object().unwrap().len(), 8);
    for key in ["waves", "firstWave", "incomeMul", "zombieHp", "lootRate", "horde", "allies", "endless"] {
        assert!(keys.get(key).is_some())
    }
    assert!(serde_json::from_value::<profile::Options>(json!({"startGold":0})).is_err());
    dir.mod_list(&["broken"]);
    dir.put("broken/presets.jsonl", r#"{"key":"core:builder","buildSpeed":0}"#);
    let c = dir.game();
    assert!(c.notices[0].contains("presets.jsonl:1"));
    assert_eq!(c.presets["core:builder"].build_speed, 1.5);
}
#[path = "references_tests.rs"]
mod references;
