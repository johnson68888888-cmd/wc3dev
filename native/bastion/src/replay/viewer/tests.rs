//! Check replay transport and divergence at exact input boundaries.
use super::*;
use crate::{digest::full, tests::setup};
#[test]
fn zero_length_and_last_paused_orders_are_exact() {
    let (r, mut g) = setup();
    g.command(&r, r#"{"op":"pause","paused":true}"#).unwrap();
    let text = g.recording().unwrap();
    let (p, v) = Viewer::start(&g, &r, &text).unwrap();
    assert!(p.paused && v.history.clock.paused);
    assert_eq!(full(&g.s), full(&v.s));
    g.command(&r, r#"{"op":"pause","paused":false}"#).unwrap();
    crate::tests::run(&mut g, &r, 137);
    g.command(&r, r#"{"op":"pause","paused":true}"#).unwrap();
    g.command(&r, r#"{"op":"build","k":"core:barracks","p":[6,1]}"#).unwrap();
    let (mut p, mut v) = Viewer::start(&g, &r, &g.recording().unwrap()).unwrap();
    p.advance(&mut v, &r, 500);
    assert!(p.error.is_none(), "{:?}", p.error);
    assert!(p.paused && v.history.clock.paused);
    assert_eq!(full(&g.s), full(&v.s));
    assert_eq!(g.recording().unwrap(), v.recording().unwrap());
}

#[test]
fn rewind_keys_resume_the_exact_open_input_boundary_and_end_restarts_at_normal_time() {
    use std::collections::BTreeMap;
    let (r, mut g) = setup();
    let mut hashes = BTreeMap::new();
    for i in 0..=2535 {
        if [0, 20, 100, 1199, 1200, 1201, 1342, 1610, 2511, 2535].contains(&i) {
            hashes.insert(i, full(&g.s));
        }
        if i == 1200 {
            g.command(&r, r#"{"op":"build","k":"core:barracks","p":[6,1]}"#).unwrap();
        }
        if i == 2535 {
            break;
        }
        g.step(&r);
        g.s.events.rows.clear();
    }
    let (mut p, mut v) = Viewer::start(&g, &r, &g.recording().unwrap()).unwrap();
    p.control(&mut v, &r, Control::Pause { paused: true }).unwrap();
    p.advance(&mut v, &r, 50);
    assert_eq!(v.s.step, 0);
    assert!(p.control(&mut v, &r, Control::Speed { index: PLAY.speeds.len() }).is_err());
    assert!(p.control(&mut v, &r, Control::Seek { step: 2536 }).is_err());
    for index in 0..PLAY.speeds.len() {
        p.control(&mut v, &r, Control::Speed { index }).unwrap();
        p.advance(&mut v, &r, 4);
        assert_eq!(p.speed, index);
    }
    assert_eq!(full(&v.s), hashes[&20]);
    p.control(&mut v, &r, Control::Pause { paused: true }).unwrap();
    for step in [2511, 1201, 1200, 1199, 1342, 100, 1610, 2535, 0, 2535] {
        p.control(&mut v, &r, Control::Seek { step }).unwrap();
        while p.seeking() {
            p.seek_slice(&mut v, &r)
        }
        assert!(p.error.is_none(), "{:?}", p.error);
        assert!(p.paused);
        assert_eq!(full(&v.s), hashes[&step], "jump to {step}");
    }
    p.control(&mut v, &r, Control::Pause { paused: false }).unwrap();
    assert_eq!(full(&v.s), hashes[&0]);
    p.advance(&mut v, &r, 20);
    assert_eq!(full(&v.s), hashes[&20]);
}
#[test]
fn the_first_divergence_freezes_the_viewer_and_an_invalid_header_cannot_replace_the_match() {
    let (r, mut g) = setup();
    crate::tests::run(&mut g, &r, 211);
    let before = full(&g.s);
    let mut doc: Value = serde_json::from_str(&g.recording().unwrap()).unwrap();
    let clean = doc.clone();
    doc["sources"][0]["version"] = json!("incompatible");
    assert!(Viewer::start(&g, &r, &doc.to_string()).is_err());
    assert_eq!(before, full(&g.s));
    for (key, at) in [("checks", 100), ("tail", 211)] {
        let mut doc = clean.clone();
        let row = if key == "checks" { &mut doc[key][0] } else { &mut doc[key] };
        row["hash"] = json!("0000000000000000");
        let (mut p, mut v) = Viewer::start(&g, &r, &doc.to_string()).unwrap();
        p.advance(&mut v, &r, 500);
        assert_eq!(v.s.step, at);
        assert!(p.paused && p.error.as_ref().unwrap().contains(&at.to_string()));
        p.control(&mut v, &r, Control::Seek { step: 50 }).unwrap();
        while p.seeking() {
            p.seek_slice(&mut v, &r)
        }
        assert!(p.error.is_none());
        assert_eq!(v.s.step, 50)
    }
}

#[test]
fn generated_land_and_preset_are_rebuilt_from_the_recording_alone() {
    use crate::{Catalog, Options, Spec};
    let spec: Spec = serde_json::from_value(json!({"seed":178661,"n":192,"spawn":"center","trees":"normal",
        "biome":"snow","water":"lakes","relief":"flat"}))
    .unwrap();
    let build = |options: Options, spec: &Spec| {
        let c = Catalog::configure(Path::new("data"), Path::new("target/no-packs"), "core:standard", options).unwrap();
        let land = Catalog::lay_out(&c.donors(), spec).unwrap();
        let made = c.settle(std::sync::Arc::new(land)).unwrap();
        Session::new(&made, &[], &[], "out/data".into())
    };
    let mut game =
        build(Options { waves: Some(5), allies: Some(true), income_mul: Some(1.25), ..Default::default() }, &spec);
    let field = game.rules.maps.len() - 1;
    game.game.expedition(&game.rules, field, game.rules.maps[field].home, 1., true, 2).unwrap();
    crate::tests::run(&mut game.game, &game.rules, 151);
    let path = std::env::temp_dir().join(format!("bastion-land-{}.b3r", std::process::id()));
    let data = game.recording().unwrap();
    std::fs::write(&path, &data).unwrap();
    let mut info: Value = serde_json::from_str(&crate::replay_info(&path)).unwrap();
    let options = info["rules"]["options"].as_object_mut().unwrap();
    assert_eq!(options["allies"], true);
    assert_eq!(options["waves"], 5);
    let land: Spec = serde_json::from_value(options.remove("land").unwrap()).unwrap();
    assert_eq!(spec, land);
    let mut copy = build(serde_json::from_value(Value::Object(options.clone())).unwrap(), &land);
    let mut viewer = Viewer::read(&mut copy, &path).unwrap();
    viewer.advance(&mut copy.game, &copy.rules, 200);
    assert!(viewer.error.is_none(), "{:?}", viewer.error);
    assert_eq!(full(&copy.game.s), full(&game.game.s));
    assert_eq!(copy.recording().unwrap(), data);
    let cat = Catalog::for_recording(Path::new("data"), Path::new("target/no-packs"), &data).unwrap();
    let mut offline = Session::new(&cat, &[], &[], "out/data".into());
    offline.replay(&data).unwrap();
    assert_eq!(full(&offline.game.s), full(&game.game.s));
    let mut broken: Value = serde_json::from_str(&data).unwrap();
    broken["land"]["seed"] = json!(481);
    assert!(Viewer::start(&copy.game, &copy.rules, &broken.to_string()).is_err());
    broken.as_object_mut().unwrap().remove("land");
    std::fs::write(&path, broken.to_string()).unwrap();
    assert!(crate::replay_info(&path).contains("未记录自定义地图"));
    std::fs::write(&path, "{}").unwrap();
    let bad: Value = serde_json::from_str(&crate::replay_info(&path)).unwrap();
    assert!(bad["error"].is_string());
    std::fs::remove_file(path).unwrap();
}
