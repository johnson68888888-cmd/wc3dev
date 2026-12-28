//! A complete normal-difficulty campaign using only recorded legal human input.
use bastion_core::{Catalog, Session};
use serde_json::Value;
use std::path::Path;

fn finish(s: &mut Session, orders: &[(u32, Value)]) -> u32 {
    let mut orders = orders.iter().peekable();
    let mut at = 0;
    let mut wave = 0;
    loop {
        let v: Value = serde_json::from_str(&s.summary()).unwrap();
        let n = v["wave"].as_u64().unwrap();
        if wave != n || v["status"] != 0 || at >= 28000 {
            println!("step={at} wave={n} foes={} kills={} status={}", v["foes"], v["kills"], v["status"]);
        }
        if n != wave {
            assert_eq!(n, wave + 1);
            assert_eq!(at, 2400 + 2200 * (wave as u32));
            wave = n;
        }
        if v["status"] != 0 || at >= 28000 {
            assert!(orders.next().is_none());
            assert_eq!(wave, 9);
            assert_eq!(v["foes"], 0);
            assert_eq!(v["status"], 1);
            assert_eq!(v["difficulty"], 1.);
            assert_eq!(v["trip"]["seed"], 2026);
            assert_eq!(v["trip"]["fog"], true);
            return at;
        }
        while let Some((_, cmd)) = orders.next_if(|(step, _)| *step == at) {
            s.command(&cmd.to_string()).unwrap_or_else(|e| panic!("step {at} {cmd}: {e}"));
        }
        let advance = s.advance(100);
        assert!(advance > 0, "clock stopped at {at}");
        at += advance;
        s.events();
    }
}
#[test]
fn ring_fortress_resolves_after_nine_full_waves() {
    let data = Path::new("out/data");
    // The tape identifies its barracks by id. Use the original wave-only scenario.
    let fixed = serde_json::from_str(r#"{"horde":"off"}"#).unwrap();
    let c = Catalog::configure(data, Path::new("target/empty-mod-list"), "core:standard", fixed).unwrap();
    let mut s = Session::from_bake(&c, data).unwrap();
    s.explore(0, [-64.5, -70.5], 1., true, 0).unwrap();
    s.advance(0);
    let orders: Vec<(u32, Value)> = serde_json::from_str(include_str!("../client/qa/defense.json")).unwrap();
    assert_eq!(orders.len(), 72);
    let at = finish(&mut s, &orders);
    let replay = s.recording().unwrap();
    let proof = s.audit(&replay, None).unwrap();
    assert!(proof.mismatch.is_none(), "{:?}", proof.mismatch);
    assert_eq!(proof.orders, orders.len());
    assert_eq!(proof.end, 1);
    assert_eq!(proof.checks, at.div_ceil(100) as usize);
    proof.compare(include_str!("ring.csv")).unwrap();
}

/// Exercise the full director against a real human seat delegated through normal commands.
/// Keep a checkpoint in mid-production, then verify every subsequent boundary from both origins.
#[test]
fn delegated_defense_replays_a_full_colony_match_and_its_saved_suffix() {
    let data = Path::new("out/data");
    let catalog = Catalog::load(data, Path::new("target/empty-mod-list")).unwrap();
    let mut game = Session::from_bake(&catalog, data).unwrap();
    game.explore(0, [-64.5, -70.5], 1., true, 0).unwrap();
    game.advance(0);
    for domain in ["economy", "city", "recruit", "hero", "army"] {
        let cmd = serde_json::json!({"op":"delegate","module":domain,"enabled":true});
        game.command(&cmd.to_string()).unwrap();
    }
    assert_eq!(game.advance(5321), 5321);
    let checkpoint = game.snapshot();
    for _ in 0..6 {
        if game.advance(10000) < 10000 {
            break;
        }
    }
    let replay = game.recording().unwrap();
    let full = game.audit(&replay, None).unwrap();
    let resumed = game.audit_save(&replay, &checkpoint, None).unwrap();
    for report in [&full, &resumed] {
        assert!(report.mismatch.is_none(), "{:?}", report.mismatch);
        assert_eq!(report.orders, 5);
        assert_eq!(report.checks, report.step.div_ceil(100) as usize);
        assert_eq!(report.wave, 9);
        assert_eq!(report.end, 1);
    }
    resumed.compare(&full.csv).unwrap();
}
