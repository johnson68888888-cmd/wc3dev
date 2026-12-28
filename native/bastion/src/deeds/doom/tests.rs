use super::*;
use crate::{
    tests::{run, setup},
    worker::Launch,
};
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
fn every_move_of_the_fallen_emperor_and_the_eclipsed_god_shows_and_strikes() {
    for (kind, act, signs, strikes) in [
        (UnitKind::SUNDER, Stunt::Cleave, vec![Sign::Cleft, Sign::Sliver], true),
        (UnitKind::SUNDER, Stunt::Rift, vec![Sign::Rift], true),
        (UnitKind::SUNDER, Stunt::Quills, vec![Sign::Quills], true),
        (UnitKind::SUNDER, Stunt::Starfall, vec![Sign::Leap, Sign::Crater], true),
        (UnitKind::SUNDER, Stunt::Shroud, vec![Sign::Shroud, Sign::Arise], false),
        (UnitKind::GOD, Stunt::Reap, vec![Sign::Reap], true),
        (UnitKind::GOD, Stunt::Pyre, vec![Sign::Pyre], true),
        (UnitKind::GOD, Stunt::Blades, vec![Sign::Blades, Sign::Burst], true),
        (UnitKind::GOD, Stunt::Flash, vec![Sign::Flash, Sign::Burst], true),
        (UnitKind::GOD, Stunt::Seven, vec![Sign::Seven, Sign::Sever], true),
        (UnitKind::GOD, Stunt::Arise, vec![Sign::Arise], false),
    ] {
        let (seen, struck) = plays(kind, act, 9.);
        println!("{act:?}: {seen:?}, {struck} strikes");
        for s in signs {
            assert!(seen.contains(&s), "{act:?} without {s:?}: {seen:?}")
        }
        assert!(!strikes || struck > 0, "{act:?} struck nobody")
    }
}
/// The fallen emperor alone with his targets, outside the laboratory's rules.
fn emperor() -> (Rules, Sim) {
    let (r, mut g) = setup();
    let show = format!(r#"{{"mode":"lab","unit":{},"play":"attack"}}"#, UnitKind::SUNDER.index());
    let Launch::Lab(show) = serde_json::from_str(&show).unwrap() else { panic!() };
    g.exhibit(&r, show).unwrap();
    g.lab = None;
    (r, g)
}
fn wound(g: &mut Sim, share: f32) {
    let id = g.s.war.actors[0].id;
    let t = g.s.step;
    let u = g.s.units.iter_mut().find(|u| u.id == id).unwrap();
    u.hit = t;
    u.hp -= u.max * share
}
#[test]
fn the_fallen_emperor_wakes_once_as_the_eclipsed_god() {
    let (r, mut g) = emperor();
    run(&mut g, &r, 5);
    wound(&mut g, 0.5);
    let id = g.s.war.actors[0].id;
    let clip = |g: &Sim| {
        let a = &g.s.war.actors[0];
        (a.form, r.war.forms[a.form].clips[a.clip].key)
    };
    let mut acts = vec![];
    for step in 0..600 {
        g.step(&r);
        let now = clip(&g);
        if acts.last() != Some(&now) {
            acts.push(now)
        }
        if step % 40 == 0 {
            let save = g.save();
            assert!(g.restore(&r, &save), "saved while {now:?}");
        }
    }
    println!("{acts:?}");
    let at = acts.iter().position(|a| *a == (war::SUNDER, Stunt::Shroud)).expect("he goes");
    assert_eq!(acts[at + 1], (war::GOD, Stunt::Arise));
    assert!(acts[at + 2..].iter().all(|a| a.0 == war::GOD && a.1 != Stunt::Arise));
    let a = &g.s.war.actors[0];
    let u = g.s.units.iter().find(|u| u.id == id).unwrap();
    assert_eq!((a.id, a.form, u.k), (id, war::GOD, UnitKind::GOD));
    assert!(u.alive() && u.hp < u.max * 0.56 + 1.);
}
#[test]
fn a_light_wound_wakes_nobody() {
    let (r, mut g) = emperor();
    wound(&mut g, 0.4);
    run(&mut g, &r, 200);
    assert_eq!(g.s.war.actors[0].form, war::SUNDER);
}
#[test]
fn a_leap_ends_on_open_ground() {
    let (r, mut g) = emperor();
    let mut a = g.s.war.actors[0];
    let clip = r.war.forms[a.form].clips.iter().position(|c| c.key == Stunt::Starfall).unwrap();
    g.begin_doom(&r, &mut a, clip);
    g.s.war.actors[0] = a;
    for _ in 0..60 {
        g.step(&r);
        assert!(g.field.free(g.s.war.actors[0].last))
    }
}
