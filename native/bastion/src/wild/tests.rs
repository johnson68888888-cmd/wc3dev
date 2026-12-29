use super::*;
use crate::math;
use crate::tests::setup;
const CALDERA: UnitKind = UnitKind::named("core:visitor-caldera");
const CROWN_STAG: UnitKind = UnitKind::named("core:visitor-crown-stag");
const HIRED_CALDERA: UnitKind = UnitKind::named("core:hire-caldera");
const HIRED_STAG: UnitKind = UnitKind::named("core:hire-crown-stag");
const HOME: P = P(-12., 8.);
fn arena(k: UnitKind, ally: bool, dist: f32, n: i32) -> (crate::tests::Book, Sim) {
    let (r, mut g) = setup();
    g.s.units.clear();
    g.focus(0);
    g.s.spawn(&r, if ally { g.s.acting } else { g.s.guards() }, k, HOME, false);
    for j in 0..n {
        let p = HOME.offset(0., dist + j as f32 * 0.12);
        g.s.spawn(
            &r,
            if ally { g.s.raider() } else { g.s.acting },
            if ally { UnitKind::WALKER } else { UnitKind::GUARD },
            p,
            false,
        );
        let u = g.s.units.last_mut().unwrap();
        u.hp = 1200.;
        u.max = 1200.;
        u.hold = true;
        u.stun = 400;
    }
    g.near.rebuild(&g.s.units);
    g.field.rebuild(&g.s, &r);
    (r, g)
}
fn advance(r: &Rules, g: &mut Sim, n: u32) {
    for _ in 0..n {
        g.s.step += 1;
        g.near.rebuild(&g.s.units);
        g.wild_step(r)
    }
}
#[test]
fn heat_icons_follow_the_lord_and_only_current_targets() {
    let (r, mut g) = arena(CALDERA, false, 1., 2);
    let states = |g: &Sim, i: usize| g.dossier(&r, &g.s.units[i])["states"].to_string();
    g.s.units[2].pos = HOME.offset(0., r.wild.heat.radius + 2.);
    advance(&r, &mut g, 1);
    assert!(states(&g, 0).contains("furnace"));
    assert!(states(&g, 1).contains("scorched"));
    assert!(!states(&g, 2).contains("scorched"));
    g.s.units[0].asleep = true;
    advance(&r, &mut g, 1);
    assert!(!states(&g, 0).contains("furnace"));
    assert!(!states(&g, 1).contains("scorched"));
    g.s.units[0].asleep = false;
    g.s.units[1].pos = g.s.units[2].pos;
    advance(&r, &mut g, 1);
    assert!(!states(&g, 1).contains("scorched"));
}
#[test]
fn furnace_three_masks_and_stag_lanes() {
    let (r, _) = setup();
    let w = &r.wild;
    for (kind, j, p, off) in [
        (FIRE, 0, P(-1.4, 12.), P(0.6, 10.)),
        (FIRE, 1, P(0., 8.5), P(4., 4.)),
        (FIRE, 2, P(0., 12.), P(0., 12.1)),
        (STAG, 0, P(1.89, 17.), P(1.91, 8.)),
        (STAG, 1, P(-8., 0.), P(0., 8.01)),
        (STAG, 2, P(0.99, 12.59), P(0., 12.61)),
    ] {
        let at = w.arrival(kind, j, p.0, p.1, 10.).unwrap();
        let d = w.spell(kind, j);
        assert!(at >= d.contact && at < d.duration);
        assert!(w.arrival(kind, j, off.0, off.1, 10.).is_none());
    }
}
#[test]
fn furnace_turns_and_interruption_never_land_twice() {
    for (k, ally) in [(CALDERA, false), (HIRED_CALDERA, true)] {
        let (r, mut g) = arena(k, ally, 8.5, 1);
        advance(&r, &mut g, 1);
        let a = &g.s.wilderness[0];
        let c = a.cast.as_ref().unwrap();
        let (x, z) = local(HOME, c.yaw, g.s.units[1].pos);
        let contact = math::ceil(r.wild.arrival(FIRE, 0, x, z, 0.).unwrap() * 20.) as u32;
        advance(&r, &mut g, contact - 1);
        assert_eq!(g.s.units[1].hp, 1200.);
        let saved = g.save();
        advance(&r, &mut g, 1);
        let hurt = g.s.units[1].hp;
        assert!(hurt < 1200.);
        advance(&r, &mut g, 70);
        assert_eq!(g.s.units[1].hp, hurt);
        assert!(g.restore(&r, &saved));
        advance(&r, &mut g, 1);
        assert_eq!(g.s.units[1].hp, hurt);
        advance(&r, &mut g, 105);
        assert!(g.marks(&r).iter().any(|e| e.key == "bolides"));
        g.s.units[0].stun = g.s.step + 60;
        advance(&r, &mut g, 52);
        assert_eq!(g.s.units[1].hp, hurt);
        assert!(!g.marks(&r).iter().any(|e| e.key == "bolides"));
        let mut stage = crate::effects::Stage::default();
        stage.receive(&r, &g.s.events.rows, g.s.step, crate::effects::Lens::from(&g), &mut vec![]);
        stage.take();
        let flushed = g.s.events.rows.len();
        advance(&r, &mut g, 130);
        let new = &g.s.events.rows[flushed..];
        let casts = new
            .iter()
            .filter(|m| matches!(m.event, Event::Cast(crate::events::Cast { skill: Act::Wild { slot: 2, .. }, .. })));
        assert_eq!(casts.count(), 1);
        assert!(g.marks(&r).iter().any(|e| e.key == "volcano"));
        stage.receive(&r, new, g.s.step, crate::effects::Lens::from(&g), &mut vec![]);
        let batch: serde_json::Value = serde_json::from_str(stage.take()).unwrap();
        assert!(batch["active"].as_array().unwrap().iter().any(|m| m["key"] == "volcano"));
        stage.receive(&r, &[], g.s.step + 1, crate::effects::Lens::from(&g), &mut vec![]);
        assert!(!stage.take().contains("volcano"));
        assert!(g.s.units[1].pos.dist2(HOME) > 11. * 11.);
    }
}
#[test]
fn heat_requires_continuous_contact_and_thirst_follows_the_stag() {
    let (r, mut g) = arena(CALDERA, false, 4., 1);
    advance(&r, &mut g, 19);
    assert_eq!(g.s.units[1].hp, 1200.);
    g.s.units[1].pos = HOME.offset(4., 8.);
    advance(&r, &mut g, 1);
    g.s.units[1].pos = HOME.offset(4., 0.);
    advance(&r, &mut g, 19);
    assert_eq!(g.s.units[1].hp, 1200.);
    advance(&r, &mut g, 1);
    assert!((g.s.units[1].hp - 1186.4).abs() < 0.001);
    let (r, mut g) = arena(HIRED_STAG, true, 5., 1);
    advance(&r, &mut g, 1);
    g.s.units[1].hp = 100.;
    g.s.units[1].heal(50.);
    assert_eq!(g.s.units[1].hp, 125.);
    g.s.units[0].hp = 0.;
    advance(&r, &mut g, 1);
    g.s.units[1].heal(50.);
    assert_eq!(g.s.units[1].hp, 175.);
}
#[test]
fn stag_decides_by_crowd_and_displaces_both_teams() {
    for (k, ally) in [(CROWN_STAG, false), (HIRED_STAG, true)] {
        for (slot, gap, n) in [(1, 5., 6), (0, 14., 4), (2, 9., 3)] {
            let (r, mut g) = arena(k, ally, gap, n);
            for u in &mut g.s.units[1..] {
                u.stun = 0
            }
            advance(&r, &mut g, 5);
            let c = g.s.wilderness[0].cast.as_ref().unwrap();
            assert_eq!(c.slot, slot);
            advance(&r, &mut g, 40);
            let u = g.s.units[1];
            assert!(u.hp < 1200.);
            match slot {
                1 => assert!(u.pos.dist2(HOME) > 8. * 8.),
                0 => assert!(u.stun >= g.s.step + 26),
                _ => {
                    assert!(u.condition.sunder > g.s.step + 90);
                    assert!((u.pos.0 - HOME.0).abs() > 2.9);
                    assert!((g.s.units[0].pos.1 - HOME.1 - 10.).abs() < 0.001)
                }
            }
        }
    }
}
#[test]
fn path_probe_and_slide_cannot_cross_a_wall() {
    let (r, mut g) = arena(CROWN_STAG, false, 9., 3);
    for dx in -2..=2 {
        let p = HOME.offset(dx as f32, 7.);
        g.field.cells[p.cell()] = 1;
    }
    advance(&r, &mut g, 5);
    let c = g.s.wilderness[0].cast.as_ref().unwrap();
    assert!(c.run <= 6.);
    let mut pushed = g.s.units[0];
    g.slide_foe(&mut pushed, 0., 10.);
    assert!(pushed.pos.1 < HOME.1 + 7.);
}
#[test]
fn every_hero_can_confront_both_world_bosses_and_resume_the_real_encounter() {
    let (r, mut g) = setup();
    for k in UnitKind::HEROES {
        for kind in [FIRE, STAG] {
            g.encounter(&r, k, kind);
            assert_eq!(g.s.units.len(), 14);
            assert_eq!(g.s.matchup, kind);
            for _ in 0..18 {
                g.step(&r)
            }
            assert!(g.s.wilderness[0].cast.is_some());
            let save = g.save();
            for _ in 0..160 {
                g.step(&r)
            }
            let after = g.save();
            assert!(g.restore(&r, &save));
            for _ in 0..160 {
                g.step(&r)
            }
            assert!(after == g.save(), "encounter {k:?}, chief {kind:?}");
            for _ in 0..3600 {
                if g.s.end != 0 {
                    break;
                }
                g.step(&r)
            }
            assert_ne!(g.s.end, 0, "encounter {k:?} chief {kind:?} step {}", g.s.step);
        }
    }
}
