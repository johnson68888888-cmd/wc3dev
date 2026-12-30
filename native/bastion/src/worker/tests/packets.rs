//! Frame reuse and restored presentation state.
use super::*;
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
fn repacking_an_unchanged_scene_retains_the_packet_buffers() {
    for scene in [Scene::Mass, Scene::Five, Scene::Plains] {
        let mut sim = session(scene);
        let mut packet = Frame::default();
        let mut cache = frame::Cache::new(&sim.game.terrain);
        let pointers = |frame: &Frame| {
            let mut data = vec![
                frame.news.as_ptr() as usize,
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
        let original = packet.panel.clone();
        let addresses = pointers(&packet);
        let mut moved = vec![];
        for _ in 0..12 {
            packet.events.clear();
            packet.fill(&mut sim, &mut cache, true, false);
            assert_eq!((&original, packet.news.as_str()), (&packet.panel, "{}"));
            for (i, (old, now)) in addresses.iter().zip(pointers(&packet)).enumerate() {
                if *old != now {
                    moved.push(i);
                }
            }
        }
        println!(
            "{scene:?} stable packet check: {} bytes in HUD, {} moved buffers over 12 repeats",
            original.to_string().len(),
            moved.len()
        );
        assert!(moved.is_empty(), "{scene:?} moved {moved:?}");
    }
}
