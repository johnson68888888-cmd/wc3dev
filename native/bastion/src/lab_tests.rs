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
