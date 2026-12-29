//! The worker preserves replay boundaries, observer masks and the original recording.
use super::*;
#[test]
fn export_after_pause_preserves_command_boundaries() {
    let mut s = begin(Scene::Campaign);
    tick(&mut s, 104);
    let id = s.command(r#"{"op":"pause","paused":true}"#.into());
    let path = PathBuf::from(format!("target/record-{}.json", std::process::id()));
    let write = s.record(path.clone());
    assert!(reply(&mut s, id).error.is_empty());
    assert!(reply(&mut s, write).error.is_empty());
    let text = std::fs::read_to_string(&path).unwrap();
    std::fs::remove_file(path).unwrap();
    let mut other = session(Scene::Campaign);
    other.replay(&text).unwrap();
    assert!(other.game.history.clock.paused);
    assert_eq!(other.game.history.checks.len(), 1);
    assert_eq!(hash(&mut s), crate::digest::full(&other.game.s))
}

use serde_json::{Value, json};
fn open_replay(game: Session, path: &std::path::Path) -> Stream {
    let mut s = Stream::start(game).unwrap();
    let id = s.launch(Launch::Replay { path: path.to_owned() });
    assert_eq!(reply(&mut s, id).error, "");
    assert_eq!(s.frame.tick, 0);
    s
}
fn reject_live_input(s: &mut Stream, path: &std::path::Path) {
    let id = s.watch(r#"{"action":"eye","seat":2}"#);
    assert!(!reply(s, id).error.is_empty());
    for id in [
        s.command(r#"{"op":"skip"}"#.into()),
        s.command(r#"{"op":"pause","paused":true}"#.into()),
        s.command(r#"{"op":"build","k":"core:house","p":[6,1]}"#.into()),
        s.record(path.to_owned()),
        s.save(path.to_owned(), r#"{"camera":[0,0,20],"orbit":[0,1],"level":1}"#.into()),
    ] {
        assert!(!reply(s, id).error.is_empty());
    }
}
fn panel(s: &Stream) -> Value {
    serde_json::from_str::<Value>(&s.frame.summary).unwrap()
}
#[test]
fn worker_replay_controls_cannot_change_the_battle_or_overwrite_a_save() {
    let mut game = session(Scene::Campaign);
    let (r, g) = (&game.rules, &mut game.game);
    let lobby: crate::seats::Lobby = serde_json::from_value(json!({
        "key":0,"p":r.maps[0].home,"level":1.0,"sky":0,"fog":true,"waves":true,"split":true,"rivals":false,
        "towns":[{"human":true,"level":3,"team":1,"start":0,"color":[255,80,0]},
         {"human":false,"level":3,"team":2,"start":1,"color":[20,120,255]}]
    }))
    .unwrap();
    lobby.open(g, r).unwrap();
    let opening = crate::digest::full(&g.s);
    let masks =
        [g.s.seats[crate::model::SeatId(0)].eyes.mask.clone(), g.s.seats[crate::model::SeatId(1)].eyes.mask.clone()];
    assert_ne!(masks[0], masks[1]);
    crate::tests::run(g, r, 210);
    let end = crate::digest::full(&g.s);
    let data = game.recording().unwrap();
    let path = std::env::temp_dir().join(format!("bastion-viewer-{}.b3r", std::process::id()));
    std::fs::write(&path, &data).unwrap();
    let meta: Value = serde_json::from_str(&crate::replay_info(&path)).unwrap();
    assert_eq!(meta["until"], 210);
    let mut s = open_replay(game, &path);
    assert_eq!(panel(&s)["replay"]["cities"].as_array().unwrap().len(), 2);
    for seat in [Some(1), None, Some(0)] {
        let id = s.watch(&json!({"action":"eye","seat":seat}).to_string());
        assert_eq!(reply(&mut s, id).error, "");
        assert_eq!(panel(&s)["replay"]["eye"], json!(seat));
        if let Some(n) = seat {
            assert_eq!(s.fog, masks[n])
        } else {
            assert!(!s.fog.is_empty() && s.fog.iter().all(|&v| v == 255))
        }
        assert_eq!(hash(&mut s), opening);
    }
    reject_live_input(&mut s, &path);
    assert_eq!(std::fs::read_to_string(&path).unwrap(), data);
    let id = s.watch(r#"{"action":"pause","paused":true}"#);
    assert!(reply(&mut s, id).error.is_empty());
    assert_eq!(s.request(4), 4);
    wait(&mut s, |s| s.pending == 0);
    assert_eq!(s.frame.tick, 0);
    for to in [210, 0, 210] {
        let id = s.watch(&json!({"action":"seek","step":to}).to_string());
        assert!(reply(&mut s, id).error.is_empty());
        wait(&mut s, |s| s.frame.tick == to && panel(s)["replay"]["goal"].is_null());
        assert_eq!(hash(&mut s), if to == 0 { opening } else { end });
    }
    resume_battle(s);
    std::fs::remove_file(path).unwrap();
}
fn resume_battle(mut s: Stream) {
    let again = s.launch(Launch::Battle { seed: 3, level: 1., mass: false });
    assert!(reply(&mut s, again).error.is_empty());
    assert!(panel(&s).get("replay").is_none());
    let id = s.command(r#"{"op":"skip"}"#.into());
    assert_eq!(reply(&mut s, id).error, "");
    s.stop();
}
