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
        (Stunt::Sweep, vec![Sign::Lash], true),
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
#[test]
fn every_move_of_the_widow_shows_and_strikes() {
    use crate::war::{ANCESTOR, VIGIL};
    for (form, act, signs, strikes) in [
        (VIGIL, Stunt::Talons, vec![Sign::Claw, Sign::Clench], true),
        (VIGIL, Stunt::Shower, vec![Sign::Shower], true),
        (VIGIL, Stunt::Summon, vec![Sign::Coffin], false),
        (VIGIL, Stunt::Swap, vec![Sign::Bats], true),
        (VIGIL, Stunt::Redden, vec![Sign::Bud, Sign::Unfurl], false),
        (ANCESTOR, Stunt::Rip, vec![Sign::Claw, Sign::Cross], true),
        (ANCESTOR, Stunt::Lance, vec![Sign::Lance], true),
        (ANCESTOR, Stunt::Swarm, vec![Sign::River, Sign::Alight], true),
        (ANCESTOR, Stunt::Puppets, vec![Sign::Strings, Sign::Crush], true),
        (ANCESTOR, Stunt::Banquet, vec![Sign::Waltz, Sign::Encore], true),
    ] {
        let (seen, struck) = plays(UnitKind::LORDS[form], act, 9.);
        println!("{act:?}: {seen:?}, {struck} strikes");
        for s in signs {
            assert!(seen.contains(&s), "{act:?} without {s:?}: {seen:?}")
        }
        assert!(!strikes || struck > 0, "{act:?} struck nobody")
    }
}
fn enter(k: &str, play: &str) -> (Rules, Sim, u32) {
    let (r, mut g) = setup();
    let k = UnitKind::named(k);
    let text = format!(r#"{{"mode":"lab","unit":{},"play":"{play}","slot":0}}"#, k.index());
    let Launch::Lab(show) = serde_json::from_str(&text).unwrap() else { panic!() };
    g.exhibit(&r, show).unwrap();
    let id = g.s.units.iter().find(|u| u.k == k).unwrap().id;
    (r, g, id)
}
#[test]
fn every_servant_strikes_with_his_blow_and_his_skill() {
    for (k, play, sign) in [
        ("core:blood-guard", "attack", Sign::Lunge),
        ("core:blood-guard", "cast", Sign::Moon),
        ("core:blood-warlock", "attack", Sign::Bolt),
        ("core:blood-warlock", "cast", Sign::Starfall),
        ("core:blood-headsman", "attack", Sign::Mow),
        ("core:blood-headsman", "cast", Sign::Harvest),
    ] {
        let (r, mut g, id) = enter(k, play);
        let mut seen = BTreeSet::new();
        let mut high = 0f32;
        for _ in 0..ticks(7.) {
            g.step(&r);
            seen.extend(g.s.doom.omens.iter().map(|o| o.kind));
            let u = g.s.units.iter().find(|u| u.id == id).unwrap();
            high = high.max(g.s.servant_lift(&r, u).map_or(0., |l| l.0))
        }
        assert_eq!(seen, BTreeSet::from([sign]), "{k} {play}");
        assert!(g.s.war.strikes[war::VIGIL] > 0, "{k} {play} struck nobody");
        assert_eq!(high > 2., sign == Sign::Harvest, "{k} {play} leapt {high}")
    }
}
/// The widow in the laboratory with her three coffins just called.
fn called() -> (Rules, Sim) {
    let (r, mut g) = setup();
    let form = &r.war.forms[war::VIGIL];
    let slot = form.clips.iter().position(|c| c.key == Stunt::Summon).unwrap() + 1 - war::BASIC;
    let text = format!(r#"{{"mode":"lab","unit":{},"play":"cast","slot":{slot}}}"#, UnitKind::WHITE_NIGHT.index());
    let Launch::Lab(show) = serde_json::from_str(&text).unwrap() else { panic!() };
    g.exhibit(&r, show).unwrap();
    for _ in 0..ticks(9.) {
        if !g.s.doom.coffins.is_empty() {
            return (r, g);
        }
        g.step(&r)
    }
    panic!("no coffins")
}
fn living(g: &Sim, r: &Rules) -> Vec<usize> {
    let of = |u: &&Body| u.alive();
    let mut all: Vec<_> = g.s.units.iter().filter(of).filter_map(|u| Some(r.doom.servitor(u.k)?.0)).collect();
    all.sort_unstable();
    all
}
#[test]
fn three_step_out_of_the_coffins_and_go_when_their_time_is_up() {
    let (r, mut g) = called();
    assert_eq!(g.s.doom.coffins.len(), 3);
    assert!(living(&g, &r).is_empty());
    // She does not call again while this is watched.
    let lady = g.s.war.actors[0].id;
    let last = g.s.doom.coffins[0].at + ticks(summon::LASTS);
    for _ in 0..ticks(1.5) {
        g.step(&r)
    }
    assert_eq!(living(&g, &r), [retinue::WARLOCK, retinue::HEADSMAN, retinue::GUARD]);
    let text = serde_json::to_string(&g.s.doom).unwrap();
    let back: Doom = serde_json::from_str(&text).unwrap();
    assert_eq!(back.servants.len(), 3);
    assert!(g.s.doom.servants.iter().all(|s| s.by == lady));
    g.lab = None;
    g.s.war.actors[0].ready = u32::MAX;
    while g.s.step <= last + 1 {
        g.step(&r)
    }
    assert!(living(&g, &r).is_empty());
    assert!(g.s.doom.coffins.is_empty())
}
#[test]
fn a_broken_coffin_lets_nobody_out() {
    let (r, mut g) = called();
    let stood = g.s.doom.coffins[0].at + ticks(summon::STAND) + 1;
    while g.s.step < stood {
        g.step(&r)
    }
    let id = g.s.doom.coffins[retinue::HEADSMAN].id;
    let u = g.s.units.iter_mut().find(|u| u.id == id).unwrap();
    u.hp = 0.;
    for _ in 0..ticks(1.) {
        g.step(&r)
    }
    assert_eq!(living(&g, &r), [retinue::WARLOCK, retinue::GUARD]);
    assert_eq!(g.s.doom.coffins.len(), 2);
    assert!(g.s.doom.omens.iter().any(|o| o.kind == Sign::Splinters))
}
#[test]
fn servants_fall_with_their_lady_and_stay_with_what_she_becomes() {
    let (r, mut g) = called();
    for _ in 0..ticks(1.5) {
        g.step(&r)
    }
    g.lab = None;
    let mut a = g.s.war.actors[0];
    g.waken(&r, &mut a);
    g.s.war.actors[0] = a;
    for _ in 0..3 {
        g.step(&r)
    }
    assert!(g.s.doom.coffins.is_empty(), "her coffins break as she wakes");
    assert_eq!(living(&g, &r).len(), 3);
    let id = a.id;
    g.s.units.iter_mut().find(|u| u.id == id).unwrap().hp = 0.;
    for _ in 0..3 {
        g.step(&r)
    }
    assert!(living(&g, &r).is_empty())
}
#[test]
fn the_dance_begins_where_she_stood_and_passes_through() {
    let f = waltz::Floor { x: 3., z: 20., fx: 3., fz: 0. };
    let (x, z, yaw) = f.dance(waltz::DANCES);
    assert!((x - 3.).abs() < 0.01 && z.abs() < 0.01 && yaw.abs() < 0.01);
    let (x, z, _) = f.dance(waltz::ENDS);
    assert!((x - 3.).abs() < 0.01 && (z - 50.).abs() < 0.01)
}
#[test]
fn a_full_pact_is_called_in_once() {
    let mut book = Tally::new();
    for t in 0..pact::FULL {
        assert!(!spend(&mut book, 7, t, pact::FULL, pact::LASTS));
        count(&mut book, 7, t, pact::FULL, pact::LASTS)
    }
    assert!(spend(&mut book, 7, 4, pact::FULL, pact::LASTS));
    assert!(!spend(&mut book, 7, 5, pact::FULL, pact::LASTS))
}
#[test]
fn the_five_come_out_of_their_lairs() {
    let (r, _) = setup();
    for (form, signs) in [
        (war::SLAB, vec![Sign::Tread]),
        (war::SUNDER, vec![Sign::Crater]),
        (war::VIGIL, vec![]),
        (war::JAWS, vec![Sign::Breach, Sign::Tread, Sign::Rage]),
        (war::CANNON, vec![Sign::Rearmed, Sign::Hammer, Sign::Uproar]),
    ] {
        let (seen, struck) = plays(UnitKind::LORDS[form], Stunt::Birth, 9.);
        assert!(seen.contains(&Sign::Birth) && signs.iter().all(|s| seen.contains(s)), "{form}: {seen:?}");
        assert_eq!(struck, 0, "a birth hurts nobody");
        // Its way ends clear of the walls.
        let q = &r.unsealed.seal.sites[form];
        let (_, out) = birth::ground(&r, form, P(0., 0.), 0.);
        assert!(out.1 > r.buildings[q.site].depth as f32 * 0.5, "{form} stays in its walls");
    }
}
