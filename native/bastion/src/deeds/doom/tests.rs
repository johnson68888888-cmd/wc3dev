use super::*;
use crate::{tests::setup, worker::Launch};
use std::collections::BTreeSet;

/// Plays one move in the laboratory and tells which signs it left and how often it struck.
fn plays(k: UnitKind, act: Stunt, seconds: f32) -> (BTreeSet<Sign>, u32) {
    let (r, mut g) = setup();
    let form = UnitKind::LORDS.iter().position(|l| *l == k).unwrap();
    let slot = match r.war.forms[form].clips.iter().position(|c| c.key == act).unwrap() {
        war::BASIC => 0,
        war::ULT => 1,
        n => n + 1 - war::BASIC,
    };
    let text = format!(r#"{{"mode":"lab","unit":{},"play":"cast","slot":{slot}}}"#, k.index());
    let Launch::Lab(show) = serde_json::from_str(&text).unwrap() else { panic!() };
    g.exhibit(&r, show).unwrap();
    let mut seen = BTreeSet::new();
    for _ in 0..ticks(seconds) {
        g.step(&r);
        seen.extend(g.s.doom.omens.iter().map(|o| o.kind))
    }
    (seen, g.s.war.strikes.iter().sum())
}
#[test]
fn every_move_of_the_matriarch_shows_and_strikes() {
    for (act, signs, strikes) in [
        (Stunt::Sweep, vec![Sign::Lash], false),
        (Stunt::Spit, vec![Sign::Glob, Sign::Pool], true),
        (Stunt::Siphon, vec![Sign::Draught, Sign::Chomp], true),
        (Stunt::Dive, vec![Sign::Plunge, Sign::Ridge, Sign::Breach, Sign::Fall], true),
        (Stunt::Frenzy, vec![Sign::Rage], false),
    ] {
        let (seen, struck) = plays(UnitKind::JAWS, act, 9.);
        for s in signs {
            assert!(seen.contains(&s), "{act:?} without {s:?}: {seen:?}")
        }
        assert!(!strikes || struck > 0, "{act:?} struck nobody")
    }
}
#[test]
fn every_move_of_the_bone_emperor_shows_and_strikes() {
    for (act, signs) in [
        (Stunt::Decree, vec![Sign::Prick]),
        (Stunt::Rake, vec![Sign::Rake]),
        (Stunt::Cage, vec![Sign::Cage]),
        (Stunt::Knell, vec![Sign::Knell]),
    ] {
        let (seen, struck) = plays(UnitKind::LORDS[war::SLAB], act, 9.);
        for s in signs {
            assert!(seen.contains(&s), "{act:?} without {s:?}: {seen:?}")
        }
        assert!(struck > 0, "{act:?} struck nobody")
    }
}
#[test]
fn every_move_of_the_runaway_god_shows_and_strikes() {
    for (act, signs) in [
        (Stunt::Fury, vec![Sign::Jab, Sign::Upheave, Sign::Hammer]),
        (Stunt::Spikes, vec![Sign::Spikes, Sign::Noose]),
        (Stunt::Ram, vec![Sign::Dash, Sign::Dig]),
        (Stunt::Overload, vec![Sign::Blowoff, Sign::Homing]),
    ] {
        let (seen, struck) = plays(UnitKind::LORDS[war::CANNON], act, 9.);
        for s in signs {
            assert!(seen.contains(&s), "{act:?} without {s:?}: {seen:?}")
        }
        assert!(struck > 0, "{act:?} struck nobody")
    }
}
#[test]
fn a_full_grip_draws_both_waves_together() {
    let mut m = Mind { count: engine::grip::FULL, ..Mind::default() };
    engine::started(Stunt::Overload, &mut m);
    assert!(m.both && m.count == 0);
    let hits = [0.6, 1.3];
    assert_eq!(engine::rate(Stunt::Overload, true, &hits, 1.), engine::grip::QUICK);
    assert_eq!(engine::rate(Stunt::Overload, true, &hits, 1.5), 1.);
    assert_eq!(engine::rate(Stunt::Overload, false, &hits, 1.), 1.);
}
