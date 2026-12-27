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
