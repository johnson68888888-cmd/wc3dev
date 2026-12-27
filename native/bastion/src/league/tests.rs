//! Fail the league if its detectors can no longer see the faults they report.
use super::*;
use crate::tests::setup;

#[test]
fn trapped_detachment_and_inactive_commander_are_detected() {
    let (r, mut g) = setup();
    let id = g.s.acting;
    let home = g.s.mode.slot(id).spawn;
    let mut w = Watch::new(&g);
    w.observe(&mut g, &r);
    assert!(w.faults().is_empty());
    for u in g.s.units.iter_mut().filter(|u| u.seat == id) {
        u.goal = Some(home.offset(38., 0.));
    }
    g.field.cells.fill(u32::MAX);
    g.field.revision += 1;
    for i in 1..=123 {
        g.s.step = i * HZ;
        w.observe(&mut g, &r);
    }
    let faults = w.faults();
    for kind in ["scheduling", "idle", "stuck", "group", "exit"] {
        assert!(faults.iter().any(|s| s.ends_with(kind)), "{faults:?} missing {kind}");
    }
}

#[test]
fn detect_replacement_loops_and_track_damage_between_repairsteps() {
    let (r, mut g) = setup();
    let mut w = Watch::new(&g);
    let id = g.s.acting;
    let hp = g.s.base(id).unwrap().hp;
    for i in 1..=4 {
        g.s.step = i;
        let b = g.s.sites.iter_mut().find(|b| b.k == CC).unwrap();
        b.id += 1;
        b.hp = if i == 2 { hp - 13. } else { hp };
        g.field.revision += 1;
        w.observe(&mut g, &r);
    }
    assert!(w.faults().iter().any(|k| k.ends_with("rebuild")));
    assert_eq!(w.seats[id.index()].lost, 13.);
}

// The automated deputy buys basic towers. Check the other extreme with the real nine-wave
// construction orders and research, omitting the only recruit (the hero). No free sites or funds.
#[test]
fn normal_defense_with_only_the_starting_guards_and_player_built_towers() {
    let (r, _) = setup();
    let mut input: Vec<(u32, Value)> = serde_json::from_str(include_str!("../../client/qa/defense.json")).unwrap();
    input.retain(|(_, v)| v["op"] != "train");
    assert_eq!(input.len(), 71);
    assert!(input.iter().all(|(_, v)| matches!(v["op"].as_str(), Some("hold" | "study" | "build"))));
    let mut unfinished = Vec::new();
    for rotation in 0..12 {
        let seed = 20261227 + rotation * 104729;
        let mut g = Sim { data: "out/data".into(), ..Default::default() };
        let f = Fixture { group: "towers", seed, rotation: rotation as usize, key: 0 };
        let mode = f.layout(&r).unwrap().assemble(&r).unwrap();
        g.begin_trip(&r, mode, r.maps[0].trip(0, true, 0), 1., seed).unwrap();
        let id = g.s.acting;
        let opening = g.s.units.iter().filter(|u| u.seat == id).count();
        let mut watch = Watch::new(&g);
        let mut seq = input.iter().peekable();
        let mut rejected = 0;
        while g.s.step < LIMIT && g.s.end == 0 {
            while let Some((_, v)) = seq.next_if(|row| row.0 == g.s.step) {
                if let Err(why) = g.command(&r, &v.to_string()) {
                    eprintln!("battery seed={seed} step={} {v} {why}", g.s.step);
                    rejected += 1;
                }
            }
            g.step(&r);
            watch.observe(&mut g, &r);
            g.s.events.rows.clear();
        }
        let city = &watch.seats[id.index()];
        let deaths = g.s.result(g.s.mode.slot(id))["deaths"].as_u64().unwrap();
        assert!(city.troops <= opening && deaths <= opening as u64);
        assert_eq!(opening, r.preset.start_rangers);
        assert!(g.history.orders.iter().any(|o| matches!(o.input, Order::Build { k: Building::BALLISTA, .. })));
        if g.s.end == 0 {
            eprintln!("battery timeout seed={seed} {}", watch.trace(&g, &r));
            unfinished.push(seed);
        }
        let summary = json!({"seed":seed,"won":g.s.end==1,"step":g.s.step,"wave":g.s.phase().number,
            "initial":opening,"deaths":deaths,"damage":city.damage,"maxHpLoss":city.lost,
            "accepted":g.history.orders.len(),"rejected":rejected});
        println!("BATTERY {summary}");
    }
    assert!(unfinished.is_empty(), "tower timeouts {unfinished:?}");
}
