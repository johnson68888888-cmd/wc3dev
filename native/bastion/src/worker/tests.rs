//! Same inputs, actual simulation thread, independent polling cadence.
use super::*;
use crate::{
    tests::setup,
    traces::{CASES, Scene},
};
use std::{
    thread,
    time::{Duration, Instant},
};
fn wait(s: &mut Stream, until: impl Fn(&Stream) -> bool) {
    let start = Instant::now();
    while !until(s) {
        assert!(start.elapsed() < Duration::from_secs(12), "stream timeout");
        thread::yield_now();
        s.poll();
    }
}
fn reply(s: &mut Stream, id: u64) -> Reply {
    assert_ne!(id, 0);
    wait(s, |c| c.failed || c.replies.iter().any(|v| v.id == id));
    assert!(!s.failed);
    let j = s.replies.iter().position(|v| v.id == id).unwrap();
    s.replies.remove(j)
}
fn session(scene: Scene) -> Session {
    let (r, _) = setup();
    Session { game: scene.start(&r), rules: Arc::new(r), view: Default::default(), stage: Default::default() }
}
fn begin(scene: Scene) -> Stream {
    let mut stream = Stream::start(session(scene)).unwrap();
    let id = stream.launch(Launch::Resume);
    assert!(reply(&mut stream, id).error.is_empty());
    stream
}
fn tick(s: &mut Stream, to: u32) {
    while s.frame.tick < to {
        assert_ne!(s.request(to - s.frame.tick), 0);
        wait(s, |c| c.failed || c.pending == 0);
        assert!(!s.failed && s.steps > 0);
    }
    assert_eq!(s.frame.tick, to)
}
fn hash(s: &mut Stream) -> u64 {
    let id = s.order(Task::Digest);
    u64::from_str_radix(&reply(s, id).value, 16).unwrap()
}
#[test]
fn thread_matches_all_twenty_boundaries() {
    for scene in CASES {
        let mut s = begin(scene);
        let mut orders = scene.orders().iter().peekable();
        for (target, expected) in scene.checkpoints().into_iter().zip(scene.expected()) {
            while let Some(&&(at, line)) = orders.peek() {
                if at > target {
                    break;
                }
                tick(&mut s, at);
                let id = s.command(line.to_owned());
                assert!(reply(&mut s, id).error.is_empty());
                orders.next();
            }
            tick(&mut s, target);
            assert_eq!(hash(&mut s), expected, "{scene:?} {target}")
        }
        s.stop();
        wait(&mut s, |v| v.stopped());
    }
}
#[test]
fn same_preview_same_rejection() {
    let scene = Scene::Campaign;
    let mut sync = session(scene);
    sync.advance(0);
    let mut s = begin(scene);
    let u = sync.game.s.units[0];
    let eye = [u.pos.0, 24., u.pos.1];
    let ray = [0., -1., 0.];
    let pick = sync.hit_actor(eye, ray, 0., false);
    assert!(pick > 0);
    assert_eq!(s.frame.hit_actor(eye, ray, 0., false), pick);
    for k in 0..sync.rules.buildings.len() {
        for p in [(-58.5, -70.5), (-61., -70.), (5., 8.)] {
            for upright in [true, false] {
                assert_eq!(sync.check_site(k, p.0, p.1, upright), s.check_site(k, p.0, p.1, upright))
            }
        }
    }
    let build = scene.orders()[0].1;
    let id = s.command(build.into());
    let rejected = s.command(build.into());
    assert!(reply(&mut s, id).error.is_empty());
    assert!(!reply(&mut s, rejected).error.is_empty());
    assert_eq!(s.frame.tick, 0);
    assert_eq!(s.check_site(crate::kinds::Building::HOUSE.index(), -58.5, -70.5, false), Err("被占用"));
}
#[test]
fn pause_save_switch_load_and_recover() {
    let mut s = begin(Scene::Campaign);
    tick(&mut s, 13);
    let expected = hash(&mut s);
    let path = PathBuf::from(format!("target/worker-{}.tmp-save", std::process::id()));
    let header = r#"{"camera":[1.2,2.1,28],"orbit":[0,0],"level":1}"#;
    let saved = s.save(path.clone(), header.into());
    assert!(reply(&mut s, saved).error.is_empty());
    let denied = s.save(path.clone(), "{}".into());
    assert!(!reply(&mut s, denied).error.is_empty());
    for i in 0..10 {
        s.request(5);
        let id = s.launch(Launch::Battle { seed: i + 1, level: 1., mass: false });
        assert!(reply(&mut s, id).error.is_empty());
        assert_eq!(s.frame.tick, 0);
        assert_eq!(s.pending, 0)
    }
    let load = s.launch(Launch::Load { path: path.clone() });
    assert_eq!(reply(&mut s, load).value, header);
    assert_eq!(hash(&mut s), expected);
    assert_eq!(s.frame.tick, 13);
    std::fs::remove_file(path).unwrap();
    s.send(Input::Fault);
    wait(&mut s, |v| v.failed && v.stopped());
    assert_eq!(s.request(1), 0);
}
#[test]
fn acknowledgements_survive_skipped_frames() {
    let mut s = begin(Scene::Hero);
    let ids: Vec<_> = (0..200).map(|_| s.command("{}".into())).collect();
    wait(&mut s, |v| v.replies.len() >= ids.len());
    assert!(s.replies.iter().map(|r| r.id).eq(ids));
    assert!(s.replies.iter().all(|r| !r.error.is_empty()));
}
#[test]
fn gestures_resolve_immediately_against_the_latest_read_only_frame() {
    let mut s = begin(Scene::Campaign);
    let actor = s.frame.view.survey.actors.iter().find(|a| a.ally).unwrap().id;
    let other = s.frame.view.survey.actors.iter().find(|a| a.ally && a.id != actor).unwrap().id;
    let mut input = vec![];
    for id in [actor, other, actor] {
        input.push(s.command(serde_json::json!({"op":"pick","id":id}).to_string()));
        assert_eq!(s.ui.picked.iter().copied().collect::<Vec<_>>(), [id]);
    }
    let hold = s.command(r#"{"op":"hold"}"#.into());
    for id in input {
        assert!(reply(&mut s, id).error.is_empty());
        assert_eq!(s.ui.picked.first(), Some(&actor));
    }
    assert!(reply(&mut s, hold).error.is_empty());
    let hud: serde_json::Value = serde_json::from_str(&s.frame.summary).unwrap();
    assert_eq!(hud["unit"]["hold"], true);
    let mut sync = session(Scene::Campaign);
    sync.command(&serde_json::json!({"op":"hold","units":[actor]}).to_string()).unwrap();
    assert_eq!(hash(&mut s), crate::digest::full(&sync.game.s));
}
#[test]
fn no_permits_advance_past_pause_even_in_one_burst() {
    let mut s = begin(Scene::Campaign);
    let pause = s.command(r#"{"op":"pause","paused":true}"#.into());
    let speed = s.command(r#"{"op":"speed","index":4}"#.into());
    assert_eq!(s.request(5), 5);
    assert!(reply(&mut s, pause).error.is_empty());
    assert!(reply(&mut s, speed).error.is_empty());
    wait(&mut s, |s| s.pending == 0);
    assert_eq!(s.frame.tick, 0);
    let hud: serde_json::Value = serde_json::from_str(&s.frame.summary).unwrap();
    assert_eq!(hud["clock"], serde_json::json!({"paused":true,"speed":4}));
    let resume = s.command(r#"{"op":"pause","paused":false}"#.into());
    assert_eq!(s.request(5), 5);
    assert!(reply(&mut s, resume).error.is_empty());
    wait(&mut s, |s| s.pending == 0);
    assert_eq!(s.frame.tick, 5);
}
#[test]
fn stalled_renderer_consumes_the_same_events_once_in_fifo_order() {
    let mut slow = begin(Scene::Five);
    let mut sync = session(Scene::Five);
    sync.advance(0);
    assert_eq!(slow.events(), sync.events());
    for stop in (5..=120).step_by(5) {
        for _ in 0..5 {
            assert_eq!(slow.request(1), 1);
            sync.advance(1);
        }
        // This test barrier lives outside Stream::poll. All packets are in transit before the next render.
        let (tx, rx) = mpsc::channel();
        slow.send(Input::Processed(tx));
        rx.recv_timeout(Duration::from_secs(10)).unwrap();
        wait(&mut slow, |s| s.pending == 0);
        assert_eq!(slow.frame.tick, stop);
        assert_eq!(slow.stage.received, sync.stage.received);
        assert!(slow.stage.audit == sync.stage.audit, "mismatch before {stop}");
        assert_eq!(slow.events(), sync.events());
        let sent = slow.stage.received;
        assert!(!slow.poll());
        assert_eq!(slow.stage.received, sent);
        let again = slow.events();
        if !again.is_empty() {
            let packet: serde_json::Value = serde_json::from_str(again).unwrap();
            assert_eq!(packet["voices"], serde_json::json!([]));
            assert_eq!(packet["sounds"], serde_json::json!([]));
            assert!(packet["wave"].is_null());
        }
    }
    println!("stalled renderer: {} events, {} hits in 24 bursts", slow.stage.received, slow.stage.hits);
    assert!(slow.stage.hits > 1000 && slow.stage.received > slow.stage.hits);
}
#[test]
fn loading_a_sustained_spell_is_silent_and_does_not_save_presentation() {
    let mut s = session(Scene::Hero);
    s.trial(crate::model::UnitKind::BLADEMASTER.index());
    s.command(r#"{"op":"cast","slot":4}"#).unwrap();
    let release = s.game.s.seats[s.game.s.acting].leader.cast.unwrap().release;
    s.advance(release + 4);
    assert!(s.events().contains("bladestorm"));
    let file = s.snapshot();
    let value: serde_json::Value = serde_json::from_str(&file).unwrap();
    for k in ["events", "cues", "cue_id", "flashes", "sound", "log", "selected"] {
        assert!(value["state"].get(k).is_none())
    }
    assert!(value["state"]["units"][0].get("selected").is_none());
    assert!(value["state"]["units"][0].get("platoon").is_none());
    assert!(value["local"]["picked"].as_array().is_some_and(|ids| ids.len() == 1));
    assert!(s.restore(&file));
    let batch: serde_json::Value = serde_json::from_str(s.events()).unwrap();
    assert_eq!(batch["voices"], serde_json::json!([]));
    assert_eq!(batch["sounds"], serde_json::json!([]));
    assert!(batch["active"].as_array().unwrap().iter().any(|v| v["key"] == "bladestorm" && v["start"] == release));
}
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

#[test]
fn repacking_an_unchanged_scene_retains_the_packet_buffers() {
    for scene in [Scene::Mass, Scene::Five, Scene::Plains] {
        let mut sim = session(scene);
        let mut packet = Frame::default();
        let mut cache = frame::Cache::new(&sim.game.terrain);
        let pointers = |frame: &Frame| {
            let mut data = vec![
                frame.summary.as_ptr() as usize,
                frame.radar.as_ptr() as usize,
                frame.fog.as_ptr() as usize,
                frame.view.survey.actors.as_ptr() as usize,
                frame.view.dots.as_ptr() as usize,
                frame.view.tracers.as_ptr() as usize,
            ];
            data.extend(frame.view.batches.iter().map(|b| b.as_ptr() as usize));
            data
        };
        packet.fill(&mut sim, &mut cache, true, false);
        let original = packet.summary.clone();
        let addresses = pointers(&packet);
        let mut moved = vec![];
        for _ in 0..12 {
            packet.summary.clear();
            packet.events.clear();
            packet.fill(&mut sim, &mut cache, true, false);
            assert_eq!(original, packet.summary);
            for (i, (old, now)) in addresses.iter().zip(pointers(&packet)).enumerate() {
                if *old != now {
                    moved.push(i);
                }
            }
        }
        println!(
            "{scene:?} stable packet check: {} bytes in HUD, {} moved buffers over 12 repeats",
            original.len(),
            moved.len()
        );
        assert!(moved.is_empty(), "{scene:?} moved {moved:?}");
    }
}
#[test]
fn new_rules_and_colours_reach_the_next_battle() {
    let options = crate::Options { waves: Some(5), ..Default::default() };
    let at = std::path::Path::new;
    let own = crate::Catalog::configure(at("data"), at("target/empty-mod-list"), "core:hardcore", options).unwrap();
    let mut s = begin(CASES[0]);
    let open = |s: &mut Stream| {
        let id = s.launch(Launch::Battle { seed: 1, level: 1., mass: false });
        assert!(reply(s, id).error.is_empty());
        let v: serde_json::Value = serde_json::from_str(&s.frame.summary).unwrap();
        (v["gold"].as_f64().unwrap(), s.frame.view.style.friend)
    };
    assert_eq!(open(&mut s), (300., [123, 230, 255]));
    s.adopt(&own);
    s.style(crate::view::Style { friend: [1, 2, 3], ..Default::default() });
    assert_eq!(open(&mut s), (150., [1, 2, 3]));
}
#[test]
fn a_fight_sends_numbers_over_struck_foes() {
    let mut s = begin(Scene::Campaign);
    let id = s.launch(Launch::Battle { seed: 3, level: 1., mass: true });
    assert!(reply(&mut s, id).error.is_empty());
    s.events();
    let mut seen = 0;
    for _ in 0..12 {
        let now = s.frame.tick;
        tick(&mut s, now + 10);
        let sent: serde_json::Value = serde_json::from_str(s.events()).unwrap_or_default();
        seen += sent["wounds"].as_array().map_or(0, Vec::len);
    }
    assert!(seen > 0);
}

#[test]
fn worker_replay_controls_cannot_change_the_battle_or_overwrite_a_save() {
    use serde_json::{Value, json};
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
    let mut s = Stream::start(game).unwrap();
    let id = s.launch(Launch::Replay { path: path.clone() });
    assert_eq!(reply(&mut s, id).error, "");
    assert_eq!(s.frame.tick, 0);
    let panel = |s: &Stream| serde_json::from_str::<Value>(&s.frame.summary).unwrap();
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
    let id = s.watch(r#"{"action":"eye","seat":2}"#);
    assert!(!reply(&mut s, id).error.is_empty());
    for id in [
        s.command(r#"{"op":"skip"}"#.into()),
        s.command(r#"{"op":"pause","paused":true}"#.into()),
        s.command(r#"{"op":"build","k":"core:house","p":[6,1]}"#.into()),
        s.record(path.clone()),
        s.save(path.clone(), r#"{"camera":[0,0,20],"orbit":[0,1],"level":1}"#.into()),
    ] {
        assert!(!reply(&mut s, id).error.is_empty());
    }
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
    let again = s.launch(Launch::Battle { seed: 3, level: 1., mass: false });
    assert!(reply(&mut s, again).error.is_empty());
    assert!(panel(&s).get("replay").is_none());
    let id = s.command(r#"{"op":"skip"}"#.into());
    assert_eq!(reply(&mut s, id).error, "");
    s.stop();
    std::fs::remove_file(path).unwrap();
}
