//! Validate mod values at their authored location, before any match can use a bad reference.
use super::*;
#[test]
fn unit_and_rule_overlays_must_have_working_clocks_ranges_and_references() {
    let dir = Folder::new("relations");
    let entries = [
        ("units", json!({"key":"core:ranger-unit","hp":0.1})),
        ("units", json!({"key":"core:priest","rate":0.001})),
        ("units", json!({"key":"core:spitter","shot":0})),
        ("units", json!({"key":"core:runner","scale":[2,1]})),
        ("buildings", json!({"key":"core:tower","min":40,"range":14})),
        ("buildings", json!({"key":"core:house","hp":0.01})),
        ("buildings", json!({"key":"core:mercenaryCamp","train":["core:ranger-unit"]})),
        ("rules", json!({"key":"core:burn","value":{"tick":0.001}})),
        ("rules", json!({"key":"core:ministry","value":{"interval":0.001}})),
        ("rules", json!({"key":"core:distance","value":3000})),
        ("waves", json!({"key":"bad10:boss","number":1,"unit":"core:K24","count":1,"spread":1})),
    ];
    let sources: Vec<_> = (0..entries.len()).map(|i| format!("bad{i}")).collect();
    dir.mod_list(&sources.iter().map(String::as_str).collect::<Vec<_>>());
    for (id, (table, bad)) in sources.iter().zip(&entries) {
        dir.put(&format!("{id}/{table}.jsonl"), format!("\n{bad}\n"));
    }
    let game = dir.game();
    assert_eq!(game.notices.len(), entries.len(), "{:?}", game.notices);
    for (msg, (table, _)) in game.notices.iter().zip(entries) {
        assert!(msg.contains(&format!("{table}.jsonl:2")), "{msg}");
    }
    assert_eq!(game.rules.keys.sources.len(), 1);
}
#[test]
fn malformed_base_references_report_the_authored_row() {
    for (table, k, attr, bad) in [
        ("buildings", "core:cc", "upgrades", json!([])),
        ("buildings", "core:cc", "perches", json!([])),
        ("units", "core:visitor-wolf", "spoils", json!(999)),
        ("units", "core:hire-hammer-guard", "origin", json!("missing")),
        ("units", "core:hire-hammer-guard", "contract", Value::Null),
        ("units", "core:ranger-unit", "gear", json!("gear")),
        ("units", "core:hire-hammer-guard", "model", json!("missing")),
        ("units", "core:iron-guard", "warm", json!(2)),
    ] {
        let mut base = source::load(Path::new("data"), "core").unwrap();
        let row = base.rows.get_mut(&(table.into(), k.into())).unwrap();
        if bad.is_null() {
            row.data.as_object_mut().unwrap().remove(attr);
        } else {
            row.data[attr] = bad
        }
        let file = row.file.clone();
        let err = Tables::default().apply(base).err().unwrap_or_else(|| panic!("{k}.{attr}"));
        assert!(err.contains(&file), "{err}");
    }
}
type Spoil = fn(&mut Value);
fn at(v: &Value, site: &str) -> usize {
    v.as_array().unwrap().iter().position(|p| p["site"] == site).unwrap()
}
/// What the start says to a changed rule. It names the file.
fn spoil(key: &str, change: Spoil) -> String {
    let mut base = source::load(Path::new("data"), "core").unwrap();
    let row = base.rows.get_mut(&("rules".into(), key.into())).unwrap();
    change(&mut row.data["value"]);
    let file = row.file.clone();
    let err = Tables::default().apply(base).err().unwrap_or_else(|| panic!("{key}"));
    assert!(err.contains(&file), "{err}");
    err
}
#[test]
fn a_gap_in_the_horde_tables_names_its_row() {
    let faults: [(&str, &str, Spoil); 9] = [
        ("core:R01", "缺少尸潮建筑", |v| {
            let i = at(&v["plots"], "core:R01");
            v["plots"].as_array_mut().unwrap().remove(i);
        }),
        ("core:B01", "尸潮建筑重复", |v| {
            let twin = v["plots"][at(&v["plots"], "core:B01")].clone();
            v["plots"].as_array_mut().unwrap().push(twin)
        }),
        ("core:E01", "前置建筑无效 core:B01", |v| {
            let i = at(&v["plots"], "core:B01");
            v["plots"].as_array_mut().unwrap().remove(i);
        }),
        ("core:D01", "造价", |v| {
            let i = at(&v["plots"], "core:D01");
            v["plots"][i]["goods"] = json!([0, 3, 0])
        }),
        ("core:house", "不在尸潮名单", |v| v["factories"][2]["at"] = json!("core:house")),
        ("core:S01", "生产配方重复", |v| v["factories"][2]["at"] = json!("core:S01")),
        ("core:runner", "没有招式", |v| v["factories"][2]["product"] = json!("core:runner")),
        ("core:S05", "价格或时间无效", |v| v["factories"][2]["seconds"] = json!(0)),
        ("core:S02", "没有招式", |v| v["factories"][0]["attack"] = Value::Null),
    ];
    for (key, why, change) in faults {
        let err = spoil("core:colony", change);
        assert!(err.contains(why) && err.contains(key), "{err}");
    }
}
#[test]
fn a_fault_in_the_rites_the_musters_or_the_outworks_is_named() {
    let rites: [(&str, Spoil); 7] = [
        ("缺少研究 Blood", |v| v["disciplines"][0]["kind"] = json!("silk")),
        ("不在尸潮名单 core:house", |v| v["disciplines"][0]["lab"] = json!("core:house")),
        ("没有生产配方 core:T01", |v| v["branches"][0]["temple"] = json!("core:T01")),
        ("仪式不符 core:F03", |v| v["branches"][1]["rite"] = json!("chains")),
        ("路线或护卫的数值", |v| v["retry"] = json!(0)),
        ("路线或护卫的数值", |v| v["fear"]["memory"] = json!(1.5)),
        ("路线或护卫的数值", |v| v["guard"]["march"][2] = json!(0)),
    ];
    for (why, change) in rites {
        let err = spoil("core:rites", change);
        assert!(err.contains(why), "{err}");
    }
    assert!(spoil("core:muster", |v| v["party"] = json!(0)).contains("出兵的储备、时间或人数无效"));
    let outworks: [(&str, Spoil); 5] = [
        ("参数无效", |v| v["wall"]["wing"][0] = json!(0)),
        ("防御塔", |v| v["guns"]["max"][4] = json!(65)),
        ("扩建名单", |v| v["extras"][0] = json!("core:nest")),
        ("传送", |v| v["portal"] = json!(0)),
        ("督军", |v| v["marshal"]["seconds"] = json!(0)),
    ];
    for (why, change) in outworks {
        let err = spoil("core:outworks", change);
        assert!(err.contains(why), "{err}")
    }
}
#[test]
fn a_later_mod_can_choose_another_unit_for_an_already_registered_wave() {
    let dir = Folder::new("override-wave");
    dir.mod_list(&["arrivals", "runners", "invalid"]);
    dir.put("arrivals/waves.jsonl", r#"{"key":"arrivals:two","number":2,"count":8,"spread":1,"unit":"core:fatty"}"#);
    dir.put("runners/waves.jsonl", r#"{"key":"arrivals:two","unit":"core:runner"}"#);
    dir.put("invalid/waves.jsonl", r#"{"key":"arrivals:two","unit":"invalid:missing"}"#);
    let c = dir.game();
    assert_eq!(c.notices.len(), 1, "{:?}", c.notices);
    assert!(c.notices[0].contains("invalid:missing"));
    assert_eq!(c.rules.plans[&2].unit, UnitKind::RUNNER);
    assert_eq!(c.rules.plans[&2].count, 8);
}
#[test]
fn redundant_unit_numbers_are_absent_from_shared_rules() {
    let layer = source::load(Path::new("data"), "core").unwrap();
    for (row, keys) in [
        ("soldier", "rad stride shotY arrow rangerShot sniperShot"),
        ("build", "sawReach sawTrees treesPerWood sawWood"),
        ("champion", "slots bagSlots potSlots sell shopR"),
        ("burn", "atk"),
        ("storage", "hordeFighters hordeGuns"),
        ("frontier", "wildlife halls"),
    ] {
        let v = &layer.rows[&("rules".into(), format!("core:{row}"))].data["value"];
        for k in keys.split_whitespace() {
            assert!(v.get(k).is_none(), "{row}.{k}");
        }
    }
    let climate = &layer.rows[&("rules".into(), "core:climate".into())].data["value"];
    assert!(climate["spit"].get("flight").is_none());
    let shots = &layer.rows[&("rules".into(), "core:studies".into())].data["value"]["shots"];
    for k in ["frost", "arrow", "arrowY", "bolt", "boltY", "stone"] {
        assert!(shots.get(k).is_none());
    }
}
