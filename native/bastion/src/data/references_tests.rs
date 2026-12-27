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
