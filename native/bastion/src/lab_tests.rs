//! Check the moves and duels staged by the laboratory.
use crate::{game::Sim, model::*, tests::*, worker::Launch};

fn staged(text: &str, steps: u32) -> Sim {
    let (r, mut g) = setup();
    let Launch::Lab(show) = serde_json::from_str(text).unwrap() else { panic!() };
    g.exhibit(&r, show).unwrap();
    for _ in 0..steps {
        g.step(&r)
    }
    g
}
#[test]
fn every_exhibit_stages_every_move() {
    let (r, _) = setup();
    for k in 0..r.units.len() {
        for play in ["idle", "walk", "attack", "cast", "die"] {
            let g = staged(&format!(r#"{{"mode":"lab","unit":{k},"play":"{play}","slot":0}}"#), 40);
            assert_eq!(g.s.end, 0);
            if play == "idle" {
                let u = &g.s.units[0];
                assert!(u.alive() && u.pos.dist2(P(0., 0.)) < 0.1, "unit {k} does not stand still");
            }
        }
    }
    for k in 0..r.buildings.len() {
        for play in ["idle", "build"] {
            let g = staged(&format!(r#"{{"mode":"lab","site":{k},"play":"{play}","level":2}}"#), 40);
            assert!(g.s.sites.len() > 1);
        }
    }
}
/// Attackers reach their foe and take damage or win. The coffin and witch do not strike.
#[test]
fn every_kind_fights_its_match() {
    let (r, _) = setup();
    let hero = crate::kinds::UnitKind::SCOUT.index();
    let names = &r.keys.units;
    let fights = |k: usize| {
        let mut idle = vec![];
        if k == crate::kinds::UnitKind::COFFIN.index() || names[k].ends_with("witch") {
            return idle;
        }
        for (unit, foe) in [(hero, k), (k, crate::kinds::UnitKind::FATTY.index())] {
            let text = format!(
                r#"{{"mode":"lab","unit":{unit},"foe":{foe},"foes":1,"friends":1,"gap":6.0,"play":"duel" ,
                "sturdy":true}}"#
            );
            let g = staged(&text, 300);
            let note = g.lab_note(&r);
            let dealt = &note["dealt"];
            if unit == k && dealt[0].as_f64().unwrap_or(0.) <= 0. {
                idle.push(format!("{} deals nothing {}", names[k], note["mark"]))
            }
            if foe == k && dealt[1].as_f64().unwrap_or(0.) <= 0. {
                idle.push(format!("{} as a foe deals nothing {}", names[k], note["mark"]))
            }
        }
        idle
    };
    let idle: Vec<String> = std::thread::scope(|s| {
        let fights = &fights;
        let n = r.units.len();
        let crew: Vec<_> =
            (0..6).map(|j| s.spawn(move || (j..n).step_by(6).flat_map(fights).collect::<Vec<_>>())).collect();
        crew.into_iter().flat_map(|c| c.join().unwrap()).collect()
    });
    assert!(idle.is_empty(), "{idle:#?}");
}
#[test]
fn a_fight_ends_and_begins_again() {
    let (r, _) = setup();
    let hero = crate::kinds::UnitKind::SCOUT.index();
    let text = format!(r#"{{"mode":"lab","unit":{hero},"foes":10,"friends":1,"play":"duel","skills":true}}"#);
    let g = staged(&text, 20 * 60);
    let wins = g.lab_note(&r)["wins"].clone();
    assert!(wins[0].as_u64().unwrap() >= 2, "{wins}");
}
